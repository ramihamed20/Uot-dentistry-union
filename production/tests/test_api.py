import os
import tempfile
import unittest
from pathlib import Path
# Tests always use isolated SQLite, never the production DB.
TMP=tempfile.TemporaryDirectory()
os.environ["APP_ENV"]="test"
os.environ["SQLITE_PATH"]=str(Path(TMP.name)/"test.sqlite3")
test_db=os.getenv("TEST_DATABASE_URL","")
if test_db and not test_db.endswith("/union_test"): raise RuntimeError("TEST_DATABASE_URL must target an isolated union_test database")
os.environ["DATABASE_URL"]=test_db
os.environ["APP_ORIGIN"]="http://testserver"
from fastapi.testclient import TestClient
from production.app import app
from production.db import init_db,db
from production.security import hash_password,uid,now

ORIGIN={"Origin":"http://testserver"}
PASS="a-strong-test-password"
def headers(u): return {**ORIGIN,"X-CSRF-Token":u["csrf"]}

class PortalTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_db()
        cls.admin_id=uid()
        with db(True) as conn:
            conn.execute("INSERT INTO users(id,login,name,password_hash,role,created) VALUES(?,?,?,?,?,?)",(cls.admin_id,"admin","Administrator",hash_password(PASS),"admin",now()))
        cls.root=TestClient(app)
        r=cls.root.post("/api/login",json={"login":"admin","password":PASS},headers=ORIGIN)
        assert r.status_code==200,r.text
        cls.admin=r.json()["user"]
        cls.student_c,cls.student=cls.register("student-a","20260101","student")
        cls.student2_c,cls.student2=cls.register("student-b","20260102","student")
        cls.member_c,cls.member=cls.register("member","20260103","member")

    @classmethod
    def register(cls,name,number,role):
        data={"role":role,"student_id":number,"department":"قسم التصوير" if role=="member" else ""}
        invite=cls.root.post("/api/admin/invites",json=data,headers=headers(cls.admin))
        assert invite.status_code==201,invite.text
        c=TestClient(app)
        r=c.post("/api/register",headers=ORIGIN,json={"login":name,"name":name,"student_id":number,"password":PASS,"invite":invite.json()["invite"]})
        assert r.status_code==201,r.text
        return c,r.json()["user"]

    def test_01_health_guest(self):
        c=TestClient(app)
        self.assertEqual(c.get("/healthz").status_code,200)
        self.assertEqual(c.get("/").status_code,200)
        self.assertIsNone(c.get("/api/me").json()["user"])
        self.assertEqual(c.get("/api/tickets").status_code,401)

    def test_02_origin_csrf(self):
        c=self.student_c
        data={"category":"proposal","title":"Test","body":"Proposal"}
        self.assertEqual(c.post("/api/posts",json=data).status_code,403)
        self.assertEqual(c.post("/api/posts",json=data,headers=ORIGIN).status_code,403)

    def test_03_post_roles_and_visibility(self):
        c=self.student_c
        self.assertEqual(c.post("/api/posts",json={"category":"official","title":"Fake","body":"Forbidden"},headers=headers(self.student)).status_code,403)
        r=c.post("/api/posts",json={"category":"clinical","title":"Clinical","body":"No patient details"},headers=headers(self.student))
        self.assertEqual(r.status_code,201,r.text)
        self.assertFalse(any(p["id"]==r.json()["id"] for p in TestClient(app).get("/api/posts").json()))
        pid=r.json()["id"]
        self.assertEqual(self.student2_c.delete("/api/posts/"+pid,headers=headers(self.student2)).status_code,403)
        self.assertEqual(self.student2_c.patch("/api/posts/"+pid,json={"title":"Edit","body":"No"},headers=headers(self.student2)).status_code,403)
        self.assertEqual(c.patch("/api/posts/"+pid,json={"title":"Edit","body":"No patient details"},headers=headers(self.student)).status_code,200)
        self.assertEqual(c.post("/api/posts/"+pid+"/pin",headers=headers(self.student)).status_code,403)
        self.assertEqual(self.root.post("/api/posts/"+pid+"/pin",headers=headers(self.admin)).status_code,200)

    def test_04_poll_comment_like(self):
        r=self.root.post("/api/posts",json={"category":"official","title":"Poll","body":"Choose","options":["Yes","No"]},headers=headers(self.admin))
        self.assertEqual(r.status_code,201,r.text)
        pid=r.json()["id"];p=next(p for p in self.student_c.get("/api/posts").json() if p["id"]==pid)
        for o in p["options"]:
            self.assertEqual(self.student_c.post(f"/api/posts/{pid}/vote",json={"option_id":o["id"]},headers=headers(self.student)).status_code,200)
        self.assertEqual(self.student_c.post(f"/api/posts/{pid}/like",headers=headers(self.student)).status_code,200)
        self.assertEqual(self.student_c.post(f"/api/posts/{pid}/comments",json={"body":"Test comment"},headers=headers(self.student)).status_code,201)
        p=next(p for p in self.student_c.get("/api/posts").json() if p["id"]==pid)
        self.assertEqual(sum(o["votes"] for o in p["options"]),1)
        self.assertEqual(p["likes"],1)
        cid=p["comments"][0]["id"]
        self.assertEqual(self.student2_c.delete("/api/comments/"+cid,headers=headers(self.student2)).status_code,403)

    def test_05_ticket_attachment_isolation(self):
        c=self.student_c
        r=c.post("/api/tickets",data={"subject":"Private","body":"Only for union"},files={"attachment":("test.pdf",b"%PDF-1.7\n","application/pdf")},headers=headers(self.student))
        self.assertEqual(r.status_code,201,r.text);tid=r.json()["id"]
        self.assertTrue(any(t["id"]==tid for t in c.get("/api/tickets").json()))
        self.assertFalse(any(t["id"]==tid for t in self.student2_c.get("/api/tickets").json()))
        self.assertFalse(any(t["id"]==tid for t in self.member_c.get("/api/tickets").json()))
        self.assertEqual(self.student2_c.get(f"/api/tickets/{tid}/attachment").status_code,404)
        self.assertEqual(self.root.get(f"/api/tickets/{tid}/attachment").content,b"%PDF-1.7\n")
        self.assertEqual(self.member_c.post(f"/api/tickets/{tid}/reply",json={"body":"No permission"},headers=headers(self.member)).status_code,403)
        self.assertEqual(self.root.post(f"/api/tickets/{tid}/reply",json={"body":"Reply"},headers=headers(self.admin)).status_code,201)
        self.assertTrue(any(n["title"]=="تم الرد على تذكرتك" for n in c.get("/api/notifications").json()))
        self.assertFalse(any(n["title"]=="تم الرد على تذكرتك" for n in self.student2_c.get("/api/notifications").json()))

    def test_06_private_message(self):
        self.assertEqual(self.student_c.post("/api/messages",json={"body":"Private","recipient_id":self.member["id"]},headers=headers(self.student)).status_code,201)
        self.assertEqual(self.member_c.get("/api/messages",params={"recipient_id":self.student["id"]}).json()[0]["body"],"Private")
        self.assertEqual(self.student2_c.get("/api/messages",params={"recipient_id":self.member["id"]}).json(),[])
        self.assertEqual(self.student_c.get("/api/messages",params={"room":"شات الاتحاد"}).status_code,403)
        self.assertEqual(self.member_c.get("/api/messages",params={"room":"اللجنة الأكاديمية"}).status_code,403)

    def test_07_invite_once_and_bound(self):
        r=self.root.post("/api/admin/invites",json={"role":"student","student_id":"20260999"},headers=headers(self.admin))
        self.assertEqual(r.status_code,201,r.text);invite=r.json()["invite"]
        data={"login":"test-bound","name":"Bound","student_id":"20260998","password":PASS,"invite":invite}
        c=TestClient(app);self.assertEqual(c.post("/api/register",headers=ORIGIN,json=data).status_code,400)
        data["student_id"]="20260999"
        self.assertEqual(c.post("/api/register",headers=ORIGIN,json=data).status_code,201)
        data["login"]="other-bound"
        self.assertEqual(c.post("/api/register",headers=ORIGIN,json=data).status_code,400)

    def test_08_activity_card(self):
        self.assertEqual(self.root.post(f"/api/admin/users/{self.student['id']}/activities",json={"title":"Volunteer","hours":3},headers=headers(self.admin)).status_code,201)
        self.assertEqual(self.student_c.get("/api/activities").json()["total"],3)
        self.assertEqual(self.student2_c.get("/api/activities").json()["total"],0)
        self.assertEqual(self.student_c.get("/api/card/"+self.member["id"]).status_code,200)
        self.assertEqual(TestClient(app).get("/api/card/"+self.member["id"]).status_code,401)

    def test_09_role_and_session_revocation(self):
        self.assertEqual(self.student_c.get("/api/admin/users").status_code,403)
        self.assertEqual(self.root.patch("/api/admin/users/"+self.admin_id,json={"role":"student"},headers=headers(self.admin)).status_code,403)
        self.assertEqual(self.root.patch("/api/admin/users/"+self.member["id"],json={"role":"member","department":"قسم التصوير","active":False},headers=headers(self.admin)).status_code,200)
        self.assertIsNone(self.member_c.get("/api/me").json()["user"])

    def test_10_logout(self):
        self.assertEqual(self.student2_c.post("/api/logout",headers=headers(self.student2)).status_code,200)
        self.assertIsNone(self.student2_c.get("/api/me").json()["user"])

if __name__=="__main__": unittest.main()
