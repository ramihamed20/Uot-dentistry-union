import os
import re
import hmac
import logging
from pathlib import Path
from contextlib import asynccontextmanager
from urllib.parse import quote
from fastapi import FastAPI, Request, HTTPException, Response, UploadFile, File, Form
from fastapi.responses import FileResponse, JSONResponse
from fastapi.exceptions import RequestValidationError
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from typing import Literal
from .db import db, init_db, is_conflict, PRODUCTION
from .security import now, expires, token, digest, uid, hash_password, verify_password, DUMMY_HASH

ROOT = Path(__file__).resolve().parent
COOKIE = "__Host-union_session" if PRODUCTION else "union_session"
ORIGIN = os.getenv("APP_ORIGIN", "http://localhost:8000").rstrip("/")
if PRODUCTION and not re.fullmatch(r"https://[a-zA-Z0-9.-]+(?::[0-9]+)?", ORIGIN):
    raise RuntimeError("Production APP_ORIGIN must be an HTTPS origin.")
DEPTS = ("المكتب التنفيذي", "اللجنة الأكاديمية", "قسم التصوير", "اللجنة الإعلامية", "اللجنة الثقافية", "اللجنة الاجتماعية", "اللجنة الرياضية")
log = logging.getLogger("union")

@asynccontextmanager
async def lifespan(app):
    init_db()
    yield

app = FastAPI(title="Student Union", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.mount("/static", StaticFiles(directory=ROOT/"web"), name="static")
if (ROOT.parent/"assets").is_dir():
    app.mount("/assets", StaticFiles(directory=ROOT.parent/"assets"), name="assets")

def bad(status, message): raise HTTPException(status, message)
def clean(value, label, maxlen):
    value = value.strip()
    if not value or len(value) > maxlen: bad(422, f"{label}: قيمة غير صالحة")
    return value
def login_normalize(value):
    value = value.strip().lower()
    if not re.fullmatch(r"[a-z0-9_.-]{3,64}", value): bad(422,"اسم المستخدم يجب أن يكون 3–64 حرفاً لاتينياً أو رقماً")
    return value
def student_number(value):
    value = value.strip()
    if not re.fullmatch(r"[0-9]{4,20}",value): bad(422,"رقم القيد غير صالح")
    return value

@app.middleware("http")
async def protections(request: Request, call_next):
    if request.url.path.startswith("/api/") and request.method not in ("GET","HEAD","OPTIONS"):
        if request.headers.get("origin") != ORIGIN:
            return JSONResponse({"detail":"مصدر الطلب غير مسموح"},status_code=403)
        try:
            length=int(request.headers.get("content-length","0"))
        except ValueError: return JSONResponse({"detail":"طلب غير صالح"},status_code=400)
        if length > 6*1024*1024:
            return JSONResponse({"detail":"حجم الطلب أكبر من الحد المسموح"},status_code=413)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"]="nosniff"
    response.headers["X-Frame-Options"]="DENY"
    response.headers["Referrer-Policy"]="no-referrer"
    response.headers["Content-Security-Policy"]="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'"
    if request.url.path.startswith("/api/"): response.headers["Cache-Control"]="no-store"
    if PRODUCTION: response.headers["Strict-Transport-Security"]="max-age=31536000"
    return response

@app.exception_handler(RequestValidationError)
def validation(request, exc):
    return JSONResponse({"detail":"تحقق من الحقول المطلوبة وأطوالها."},status_code=422)

def session(request, conn, required=True):
    raw=request.cookies.get(COOKIE,"")
    row=None
    if len(raw)==43:
        row=conn.one("""SELECT u.id,u.login,u.name,u.student_id,u.role,u.department,u.can_reply,u.bio,s.csrf
                         FROM sessions s JOIN users u ON s.user_id=u.id
                         WHERE s.token_hash=? AND s.expires>? AND u.active=1""",(digest(raw),now()))
    if not row and required: bad(401,"سجّل الدخول أولاً")
    return row
def actor(request,conn,roles=None,write=False):
    user=session(request,conn)
    if write and not hmac.compare_digest(request.headers.get("x-csrf-token",""),user["csrf"]): bad(403,"تعذر التحقق من الطلب")
    if roles and user["role"] not in roles: bad(403,"ليس لديك الصلاحية")
    return user
def public_user(user):
    return {key:user[key] for key in ("id","login","name","student_id","role","department","can_reply","bio","csrf")}
def staff(user): return user["role"]=="admin" or (user["role"]=="member" and user["can_reply"]==1)
def audit(conn,user,action,target): conn.execute("INSERT INTO audit VALUES(?,?,?,?,?)",(uid(),user["id"],action,target,now()))
def notice(conn, user_id, title): conn.execute("INSERT INTO notifications(id,user_id,title,created) VALUES(?,?,?,?)",(uid(),user_id,title,now()))
def new_session(conn,user_id,response,request=None):
    if request and request.cookies.get(COOKIE): conn.execute("DELETE FROM sessions WHERE token_hash=?",(digest(request.cookies[COOKIE]),))
    conn.execute("DELETE FROM sessions WHERE expires<=?",(now(),))
    raw=token();csrf=token()
    conn.execute("INSERT INTO sessions VALUES(?,?,?,?)",(digest(raw),user_id,csrf,expires(days=14)))
    response.set_cookie(COOKIE,raw,httponly=True,secure=PRODUCTION,samesite="lax",max_age=14*86400,path="/")
    return csrf
def rate_limit(request, label, key, limit=12):
    # Persistent fixed window. Proxy forwarded addresses trusted only from configured Nginx.
    client=request.client.host if request.client else "unknown"
    keys=[digest(label+":identity:"+key)]
    # The host Nginx limits real client IPs in production. Docker bridge addresses
    # are not unique clients and must not share one global 12-attempt bucket.
    if not PRODUCTION: keys.append(digest(label+":ip:"+client))
    blocked=False
    with db(True) as conn:
        for k in keys:
            row=conn.one("""INSERT INTO rate_limits(key,attempts,expires) VALUES(?,1,?)
                ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN rate_limits.expires<=? THEN 1 ELSE rate_limits.attempts+1 END,
                expires=CASE WHEN rate_limits.expires<=? THEN excluded.expires ELSE rate_limits.expires END RETURNING attempts""",(k,expires(minutes=15),now(),now()))
            blocked=blocked or row["attempts"]>limit
        conn.execute("DELETE FROM rate_limits WHERE expires<=?",(now(),))
    if blocked: bad(429,"محاولات كثيرة. حاول بعد 15 دقيقة.")

class Credentials(BaseModel):
    login:str=Field(max_length=64); password:str=Field(min_length=1,max_length=128)
class Register(Credentials):
    name:str=Field(min_length=2,max_length=100); invite:str=Field(min_length=20,max_length=100)
    student_id:str=Field(default="",max_length=20)
class InviteInput(BaseModel):
    role:Literal["student","member"]; student_id:str=Field(default="",max_length=20); department:str=Field(default="",max_length=100)
class PostInput(BaseModel):
    category:Literal["official","general","clinical","event","proposal"]
    title:str=Field(min_length=1,max_length=160); body:str=Field(min_length=1,max_length=4000)
    options:list[str]=Field(default_factory=list,max_length=5)
class TextInput(BaseModel): body:str=Field(min_length=1,max_length=4000)
class PostEdit(TextInput): title:str=Field(min_length=1,max_length=160)
class RoleInput(BaseModel):
    role:Literal["student","member","admin"]; department:str=Field(default="",max_length=100); can_reply:bool=False; active:bool=True
class ActivityInput(BaseModel):
    title:str=Field(min_length=1,max_length=160); hours:int=Field(ge=1,le=1000)
class ProfileInput(BaseModel): bio:str=Field(max_length=500)
class VoteInput(BaseModel): option_id:str=Field(max_length=64)
class StatusInput(BaseModel): status:str=Field(max_length=30)
class MessageInput(TextInput): recipient_id:str|None=Field(default=None,max_length=64); room:str|None=Field(default=None,max_length=100)

@app.get("/")
def home(): return FileResponse(ROOT/"web"/"index.html",headers={"Cache-Control":"no-cache"})
@app.get("/healthz")
def health():
    with db() as conn: conn.one("SELECT 1 AS healthy")
    return {"ok":True}
@app.get("/api/me")
def me(request:Request):
    with db() as conn:
        user=session(request,conn,False)
        return {"user":public_user(user) if user else None,"departments":DEPTS}

@app.post("/api/login")
def login(data:Credentials,request:Request,response:Response):
    key=login_normalize(data.login);rate_limit(request,"login",key)
    with db(True) as conn:
        user=conn.one("SELECT * FROM users WHERE login=?",(key,))
        if not verify_password(data.password,user["password_hash"] if user else DUMMY_HASH) or not user or not user["active"]:
            bad(401,"بيانات تسجيل الدخول غير صحيحة")
        csrf=new_session(conn,user["id"],response,request)
        audit(conn,user,"login",user["id"])
        return {"user":public_user({**user,"csrf":csrf})}

@app.post("/api/register",status_code=201)
def register(data:Register,request:Request,response:Response):
    key=login_normalize(data.login);rate_limit(request,"register",key,8)
    if len(data.password)<12: bad(422,"كلمة المرور يجب أن تحتوي على 12 حرفاً على الأقل")
    name=clean(data.name,"الاسم",100)
    with db(True) as conn:
        inv=conn.one(conn.locking("SELECT * FROM invites WHERE token_hash=?"),(digest(data.invite.strip()),))
        if not inv or inv["used_by"] or inv["expires"]<=now(): bad(400,"الدعوة غير صالحة أو منتهية")
        number=student_number(data.student_id) if data.student_id else None
        if inv["student_id"] and inv["student_id"]!=number: bad(400,"رقم القيد لا يطابق الدعوة")
        if inv["role"]=="student" and not number: bad(422,"رقم القيد مطلوب")
        user_id=uid()
        try:
            conn.execute("INSERT INTO users(id,login,name,student_id,password_hash,role,department,created) VALUES(?,?,?,?,?,?,?,?)",
                         (user_id,key,name,number,hash_password(data.password),inv["role"],inv["department"],now()))
        except Exception as exc:
            if is_conflict(exc): bad(409,"اسم المستخدم أو رقم القيد مستخدم بالفعل")
            raise
        conn.execute("UPDATE invites SET used_by=? WHERE token_hash=?",(user_id,inv["token_hash"]))
        csrf=new_session(conn,user_id,response,request)
        user=conn.one("SELECT * FROM users WHERE id=?",(user_id,))
        audit(conn,user,"register",user_id)
        return {"user":public_user({**user,"csrf":csrf})}

@app.post("/api/logout")
def logout(request:Request,response:Response):
    with db(True) as conn:
        actor(request,conn,write=True)
        conn.execute("DELETE FROM sessions WHERE token_hash=?",(digest(request.cookies[COOKIE]),))
    response.delete_cookie(COOKIE,secure=PRODUCTION,httponly=True,samesite="lax",path="/")
    return {"ok":True}

@app.patch("/api/profile")
def profile(data:ProfileInput,request:Request):
    with db(True) as conn:
        user=actor(request,conn,write=True)
        conn.execute("UPDATE users SET bio=? WHERE id=?",(data.bio.strip(),user["id"]))
    return {"ok":True}

@app.get("/api/members")
def members(request:Request):
    with db() as conn:
        session(request,conn)
        return conn.all("SELECT id,name,role,department,bio FROM users WHERE active=1 AND role IN ('member','admin') ORDER BY name")

@app.get("/api/admin/users")
def admin_users(request:Request):
    with db() as conn:
        actor(request,conn,("admin",))
        return conn.all("SELECT id,login,name,student_id,role,department,can_reply,active FROM users ORDER BY created DESC LIMIT 500")

@app.post("/api/admin/invites",status_code=201)
def invite(data:InviteInput,request:Request):
    with db(True) as conn:
        user=actor(request,conn,("admin",),True)
        number=student_number(data.student_id) if data.student_id else None
        if not number: bad(422,"اربط الدعوة برقم قيد مؤكد")
        if data.role=="member" and data.department not in DEPTS: bad(422,"القسم غير صالح")
        if conn.one("SELECT id FROM users WHERE student_id=?",(number,)): bad(409,"رقم القيد مسجل")
        raw=token()
        conn.execute("INSERT INTO invites(token_hash,role,student_id,department,expires,issued_by,created) VALUES(?,?,?,?,?,?,?)",
                     (digest(raw),data.role,number,data.department if data.role=="member" else "",expires(days=7),user["id"],now()))
        audit(conn,user,"issue_invite",number)
        return {"invite":raw,"expires":expires(days=7)}

@app.patch("/api/admin/users/{user_id}")
def change_role(user_id:str,data:RoleInput,request:Request):
    with db(True) as conn:
        user=actor(request,conn,("admin",),True)
        if user_id==user["id"]: bad(403,"لا يمكنك تعديل دورك أو تعطيل حسابك")
        target=conn.one(conn.locking("SELECT * FROM users WHERE id=?"),(user_id,))
        if not target: bad(404,"الحساب غير موجود")
        # Other administrators cannot be disabled/demoted through the UI.
        if target["role"]=="admin" or data.role=="admin": bad(403,"إدارة حسابات المدير تتم من الخادم فقط")
        if data.role=="member" and data.department not in DEPTS: bad(422,"القسم غير صالح")
        conn.execute("UPDATE users SET role=?,department=?,can_reply=?,active=? WHERE id=?",
                     (data.role,data.department if data.role=="member" else "",int(data.can_reply and data.role=="member"),int(data.active),user_id))
        conn.execute("DELETE FROM sessions WHERE user_id=?",(user_id,))
        audit(conn,user,"change_role",user_id)
    return {"ok":True}

def post_view(conn,post,user):
    post["comments"]=conn.all("""SELECT c.id,c.author_id,u.name,c.body,c.created FROM comments c JOIN users u ON u.id=c.author_id
                                 WHERE c.post_id=? ORDER BY c.created DESC LIMIT 30""",(post["id"],))[::-1] if user else []
    post["likes"]=conn.one("SELECT COUNT(*) AS n FROM likes WHERE post_id=?",(post["id"],))["n"]
    post["liked"]=bool(user and conn.one("SELECT 1 AS n FROM likes WHERE post_id=? AND user_id=?",(post["id"],user["id"])))
    post["options"]=conn.all("""SELECT o.id,o.label,COUNT(v.user_id) AS votes FROM poll_options o LEFT JOIN poll_votes v ON v.option_id=o.id
                                WHERE o.post_id=? GROUP BY o.id,o.label ORDER BY o.id""",(post["id"],))
    row=conn.one("SELECT option_id FROM poll_votes WHERE post_id=? AND user_id=?",(post["id"],user["id"])) if user else None
    post["my_vote"]=row["option_id"] if row else None
    return post

@app.get("/api/posts")
def posts(request:Request,category:str="all",q:str="",offset:int=0):
    if category not in ("all","official","general","clinical","event","proposal") or not 0<=offset<=10000 or len(q)>160: bad(422,"بحث غير صالح")
    with db() as conn:
        user=session(request,conn,False)
        rows=conn.all("""SELECT p.*,u.name AS author FROM posts p JOIN users u ON u.id=p.author_id
                        WHERE (?=1 OR p.category IN ('official','general','event')) AND (?='all' OR category=?) AND (LOWER(p.title) LIKE LOWER(?) OR LOWER(p.body) LIKE LOWER(?))
                        ORDER BY pinned DESC, p.created DESC LIMIT 20 OFFSET ?""",(int(bool(user)),category,category,"%"+q+"%","%"+q+"%",offset))
        return [post_view(conn,p,user) for p in rows]

@app.post("/api/posts",status_code=201)
def create_post(data:PostInput,request:Request):
    with db(True) as conn:
        user=actor(request,conn,write=True)
        if data.category in ("official","event") and user["role"]!="admin": bad(403,"الإعلانات الرسمية والفعاليات للإدارة")
        if data.category=="general" and user["role"] not in ("admin","member"): bad(403,"المنشورات العامة للأعضاء")
        opts=[clean(o,"الخيار",100) for o in data.options]
        if opts and (len(opts)<2 or len(set(opts))!=len(opts)): bad(422,"أدخل خيارين مختلفين على الأقل")
        post_id=uid();status={"clinical":"available","proposal":"voting"}.get(data.category,"")
        conn.execute("INSERT INTO posts(id,author_id,category,title,body,created,status) VALUES(?,?,?,?,?,?,?)",
                     (post_id,user["id"],data.category,clean(data.title,"العنوان",160),clean(data.body,"النص",4000),now(),status))
        for i,option in enumerate(opts): conn.execute("INSERT INTO poll_options VALUES(?,?,?)",(post_id+str(i),post_id,option))
    return {"id":post_id}

@app.patch("/api/posts/{post_id}")
def edit_post(post_id:str,data:PostEdit,request:Request):
    with db(True) as conn:
        user=actor(request,conn,write=True)
        post=conn.one(conn.locking("SELECT * FROM posts WHERE id=?"),(post_id,))
        if not post: bad(404,"المنشور غير موجود")
        if user["role"]!="admin" and post["author_id"]!=user["id"]: bad(403,"ليس لديك الصلاحية")
        conn.execute("UPDATE posts SET title=?,body=? WHERE id=?",(clean(data.title,"العنوان",160),clean(data.body,"النص",4000),post_id))
        audit(conn,user,"edit_post",post_id)
    return {"ok":True}

@app.post("/api/posts/{post_id}/pin")
def pin_post(post_id:str,request:Request):
    with db(True) as conn:
        user=actor(request,conn,("admin",),True)
        post=conn.one(conn.locking("SELECT pinned FROM posts WHERE id=?"),(post_id,))
        if not post: bad(404,"المنشور غير موجود")
        pinned=int(not post["pinned"])
        conn.execute("UPDATE posts SET pinned=? WHERE id=?",(pinned,post_id))
        audit(conn,user,"pin_post",post_id)
    return {"pinned":bool(pinned)}

@app.delete("/api/posts/{post_id}")
def delete_post(post_id:str,request:Request):
    with db(True) as conn:
        user=actor(request,conn,write=True)
        post=conn.one(conn.locking("SELECT * FROM posts WHERE id=?"),(post_id,))
        if not post: bad(404,"المنشور غير موجود")
        if user["role"]!="admin" and post["author_id"]!=user["id"]: bad(403,"ليس لديك الصلاحية")
        conn.execute("DELETE FROM posts WHERE id=?",(post_id,))
        audit(conn,user,"delete_post",post_id)
    return {"ok":True}

@app.patch("/api/posts/{post_id}/status")
def post_status(post_id:str,data:StatusInput,request:Request):
    with db(True) as conn:
        user=actor(request,conn,write=True)
        post=conn.one("SELECT * FROM posts WHERE id=?",(post_id,))
        if not post: bad(404,"المنشور غير موجود")
        if post["category"]=="clinical" and (user["id"]==post["author_id"] or user["role"]=="admin") and data.status in ("available","taken"): pass
        elif post["category"]=="proposal" and user["role"]=="admin" and data.status in ("voting","submitted","implemented"): pass
        else: bad(403,"لا يمكن تعديل هذه الحالة")
        conn.execute("UPDATE posts SET status=? WHERE id=?",(data.status,post_id));audit(conn,user,"post_status",post_id)
    return {"ok":True}

@app.post("/api/posts/{post_id}/like")
def like(post_id:str,request:Request):
    with db(True) as conn:
        user=actor(request,conn,write=True)
        if not conn.one(conn.locking("SELECT id FROM posts WHERE id=?"),(post_id,)): bad(404,"المنشور غير موجود")
        row=conn.one("SELECT 1 AS n FROM likes WHERE post_id=? AND user_id=?",(post_id,user["id"]))
        if row: conn.execute("DELETE FROM likes WHERE post_id=? AND user_id=?",(post_id,user["id"]))
        else: conn.execute("INSERT INTO likes VALUES(?,?)",(post_id,user["id"]))
    return {"liked":not bool(row)}

@app.post("/api/posts/{post_id}/vote")
def vote(post_id:str,data:VoteInput,request:Request):
    with db(True) as conn:
        user=actor(request,conn,write=True)
        if not conn.one("SELECT id FROM poll_options WHERE id=? AND post_id=?",(data.option_id,post_id)): bad(404,"الخيار غير موجود")
        conn.execute("INSERT INTO poll_votes VALUES(?,?,?) ON CONFLICT(post_id,user_id) DO UPDATE SET option_id=excluded.option_id",(post_id,user["id"],data.option_id))
    return {"ok":True}

@app.post("/api/posts/{post_id}/comments",status_code=201)
def comment(post_id:str,data:TextInput,request:Request):
    with db(True) as conn:
        user=actor(request,conn,write=True)
        if not conn.one("SELECT id FROM posts WHERE id=?",(post_id,)): bad(404,"المنشور غير موجود")
        conn.execute("INSERT INTO comments VALUES(?,?,?,?,?)",(uid(),post_id,user["id"],clean(data.body,"التعليق",4000),now()))
    return {"ok":True}

@app.delete("/api/comments/{comment_id}")
def delete_comment(comment_id:str,request:Request):
    with db(True) as conn:
        user=actor(request,conn,write=True)
        cm=conn.one("SELECT author_id FROM comments WHERE id=?",(comment_id,))
        if not cm: bad(404,"التعليق غير موجود")
        if user["role"]!="admin" and cm["author_id"]!=user["id"]: bad(403,"ليس لديك الصلاحية")
        conn.execute("DELETE FROM comments WHERE id=?",(comment_id,))
    return {"ok":True}

def ticket_allowed(user,ticket): return staff(user) or ticket["owner_id"]==user["id"]
@app.get("/api/tickets")
def tickets(request:Request):
    with db() as conn:
        user=actor(request,conn)
        rows=conn.all("""SELECT t.id,t.owner_id,t.subject,t.body,t.status,t.created,t.attachment_name,u.name AS owner
                         FROM tickets t JOIN users u ON u.id=t.owner_id
                         WHERE (?=1 OR t.owner_id=?) ORDER BY t.created DESC LIMIT 100""",(int(staff(user)),user["id"]))
        for row in rows:
            row["replies"]=conn.all("""SELECT r.id,r.body,r.created,u.name FROM ticket_replies r JOIN users u ON u.id=r.author_id
                                      WHERE r.ticket_id=? ORDER BY r.created LIMIT 100""",(row["id"],))
        return rows

@app.post("/api/tickets",status_code=201)
async def new_ticket(request:Request,subject:str=Form(...,max_length=160),body:str=Form(...,max_length=4000),
                     attachment:UploadFile|None=File(None)):
    # Authenticate before reading bytes; Nginx also enforces a total request-body limit.
    with db() as conn: actor(request,conn,write=True)
    name=mime=content=None
    if attachment and attachment.filename:
        content=await attachment.read(5*1024*1024+1)
        if not content or len(content)>5*1024*1024: bad(413,"المرفق يجب ألا يتجاوز 5 MB")
        types={"application/pdf":b"%PDF-","image/png":b"\x89PNG\r\n\x1a\n","image/jpeg":b"\xff\xd8\xff"}
        mime=attachment.content_type
        if mime not in types or not content.startswith(types[mime]): bad(415,"المرفقات المقبولة: PDF أو PNG أو JPEG")
        name=re.sub(r"[\x00-\x1f/\\]", "_", attachment.filename)[:120]
    with db(True) as conn:
        user=actor(request,conn,write=True);ticket_id=uid()
        conn.execute("INSERT INTO tickets(id,owner_id,subject,body,created,attachment_name,attachment_type,attachment_data) VALUES(?,?,?,?,?,?,?,?)",
                     (ticket_id,user["id"],clean(subject,"الموضوع",160),clean(body,"التفاصيل",4000),now(),name,mime,content))
        for member in conn.all("SELECT id FROM users WHERE active=1 AND (role='admin' OR (role='member' AND can_reply=1))"):
            notice(conn,member["id"],"تذكرة جديدة")
    return {"id":ticket_id}

@app.get("/api/tickets/{ticket_id}/attachment")
def ticket_attachment(ticket_id:str,request:Request):
    with db() as conn:
        user=actor(request,conn)
        ticket=conn.one("SELECT owner_id,attachment_name,attachment_type,attachment_data FROM tickets WHERE id=?",(ticket_id,))
        if not ticket or not ticket_allowed(user,ticket) or not ticket["attachment_data"]: bad(404,"المرفق غير متاح")
        return Response(bytes(ticket["attachment_data"]),media_type="application/octet-stream",headers={
            "Content-Disposition":"attachment; filename*=UTF-8''"+quote(ticket["attachment_name"],safe=""),
            "Cache-Control":"no-store","Content-Security-Policy":"sandbox"
        })

@app.post("/api/tickets/{ticket_id}/reply",status_code=201)
def reply_ticket(ticket_id:str,data:TextInput,request:Request):
    with db(True) as conn:
        user=actor(request,conn,write=True)
        if not staff(user): bad(403,"صلاحية الرد مطلوبة")
        ticket=conn.one(conn.locking("SELECT * FROM tickets WHERE id=?"),(ticket_id,))
        if not ticket: bad(404,"التذكرة غير موجودة")
        if ticket["status"]=="closed": bad(409,"التذكرة مغلقة")
        conn.execute("INSERT INTO ticket_replies VALUES(?,?,?,?,?)",(uid(),ticket_id,user["id"],clean(data.body,"الرد",4000),now()))
        conn.execute("UPDATE tickets SET status='answered' WHERE id=?",(ticket_id,))
        notice(conn,ticket["owner_id"],"تم الرد على تذكرتك");audit(conn,user,"ticket_reply",ticket_id)
    return {"ok":True}

@app.patch("/api/tickets/{ticket_id}/status")
def ticket_status(ticket_id:str,data:StatusInput,request:Request):
    with db(True) as conn:
        user=actor(request,conn,write=True)
        ticket=conn.one(conn.locking("SELECT * FROM tickets WHERE id=?"),(ticket_id,))
        if not ticket or not ticket_allowed(user,ticket): bad(404,"التذكرة غير موجودة")
        if data.status not in ("open","closed"): bad(422,"الحالة غير صالحة")
        conn.execute("UPDATE tickets SET status=? WHERE id=?",(data.status,ticket_id));audit(conn,user,"ticket_status",ticket_id)
    return {"ok":True}

def rooms(user):
    if user["role"]=="admin": return ["شات الاتحاد",*DEPTS]
    if user["role"]=="member": return ["شات الاتحاد",user["department"]] if user["department"] in DEPTS else ["شات الاتحاد"]
    return []

@app.get("/api/chat")
def chat_info(request:Request):
    with db() as conn:
        user=actor(request,conn)
        peers=conn.all("""SELECT id,name,role,department FROM users WHERE active=1 AND id<>? AND
                          (role IN ('member','admin') OR id IN (SELECT sender_id FROM messages WHERE recipient_id=?) OR id IN
                          (SELECT recipient_id FROM messages WHERE sender_id=?)) ORDER BY name LIMIT 500""",(user["id"],user["id"],user["id"]))
        return {"rooms":rooms(user),"peers":peers}

@app.get("/api/messages")
def messages(request:Request,recipient_id:str|None=None,room:str|None=None):
    with db() as conn:
        user=actor(request,conn)
        if bool(recipient_id)==bool(room): bad(422,"حدد محادثة أو مجموعة")
        if room:
            if room not in rooms(user): bad(403,"هذه المجموعة غير متاحة لك")
            return conn.all("""SELECT m.id,m.sender_id,m.body,m.created,u.name FROM messages m JOIN users u ON u.id=m.sender_id
                               WHERE room=? ORDER BY m.created DESC LIMIT 100""",(room,))[::-1]
        return conn.all("""SELECT m.id,m.sender_id,m.body,m.created,u.name FROM messages m JOIN users u ON u.id=m.sender_id
                           WHERE (sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?)
                           ORDER BY m.created DESC LIMIT 100""",(user["id"],recipient_id,recipient_id,user["id"]))[::-1]

@app.post("/api/messages",status_code=201)
def send_message(data:MessageInput,request:Request):
    with db(True) as conn:
        user=actor(request,conn,write=True)
        if bool(data.recipient_id)==bool(data.room): bad(422,"حدد محادثة أو مجموعة")
        if data.room and data.room not in rooms(user): bad(403,"المجموعة غير متاحة")
        if data.recipient_id:
            peer=conn.one("SELECT id,role,active FROM users WHERE id=?",(data.recipient_id,))
            if not peer or not peer["active"] or peer["id"]==user["id"]: bad(404,"الحساب غير متاح")
            if user["role"]=="student" and peer["role"]=="student": bad(403,"يمكن للطالب مراسلة أعضاء الاتحاد فقط")
        msg_id=uid()
        conn.execute("INSERT INTO messages(id,sender_id,recipient_id,room,body,created) VALUES(?,?,?,?,?,?)",
                     (msg_id,user["id"],data.recipient_id,data.room,clean(data.body,"الرسالة",4000),now()))
        if data.recipient_id: notice(conn,data.recipient_id,"رسالة جديدة")
    return {"id":msg_id}

@app.get("/api/notifications")
def notifications(request:Request):
    with db() as conn:
        user=actor(request,conn)
        return conn.all("SELECT id,title,created,read_at FROM notifications WHERE user_id=? ORDER BY created DESC LIMIT 50",(user["id"],))
@app.post("/api/notifications/read")
def read_notifications(request:Request):
    with db(True) as conn:
        user=actor(request,conn,write=True)
        conn.execute("UPDATE notifications SET read_at=? WHERE user_id=? AND read_at IS NULL",(now(),user["id"]))
    return {"ok":True}

@app.get("/api/activities")
def activities(request:Request):
    with db() as conn:
        user=actor(request,conn)
        rows=conn.all("SELECT id,title,hours,created FROM activities WHERE user_id=? ORDER BY created DESC LIMIT 200",(user["id"],))
        return {"items":rows,"total":conn.one("SELECT COALESCE(SUM(hours),0) AS total FROM activities WHERE user_id=?",(user["id"],))["total"]}

@app.post("/api/admin/users/{user_id}/activities",status_code=201)
def add_activity(user_id:str,data:ActivityInput,request:Request):
    with db(True) as conn:
        user=actor(request,conn,("admin",),True)
        if not conn.one("SELECT id FROM users WHERE id=? AND active=1",(user_id,)): bad(404,"الحساب غير موجود")
        activity_id=uid()
        conn.execute("INSERT INTO activities VALUES(?,?,?,?,?,?)",(activity_id,user_id,user["id"],clean(data.title,"النشاط",160),data.hours,now()))
        notice(conn,user_id,"تم تسجيل نشاط في سجلك");audit(conn,user,"add_activity",activity_id)
    return {"id":activity_id}

@app.get("/api/card/{member_id}")
def verify_card(member_id:str,request:Request):
    with db() as conn:
        actor(request,conn)
        member=conn.one("SELECT id,name,role,department,active FROM users WHERE id=? AND role IN ('member','admin')",(member_id,))
        if not member or not member["active"]: bad(404,"العضوية غير فعالة")
        return member
