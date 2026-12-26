"use strict";
const $=s=>document.querySelector(s);
const content=$("#content"), nav=$("#nav");
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const enc=encodeURIComponent;
const labels={all:"الكل",official:"الإعلانات",general:"المنشورات",clinical:"العيادات",event:"الفعاليات",proposal:"صوت الطالب"};
const roles={student:"طالب",member:"عضو",admin:"الإدارة"};
const statuses={open:"مفتوحة",answered:"تم الرد",closed:"مغلقة",available:"متاحة",taken:"تم الاستلام",voting:"قيد التصويت",submitted:"رُفع للعمادة",implemented:"تم التنفيذ"};
let user=null,depts=[],view="home",category="all",search="",offset=0,chatTarget=null,chatTimer=null,toastTimer,revision=0,busy=false;
const formatDate=x=>{try{return new Intl.DateTimeFormat("ar-LY",{dateStyle:"medium",timeStyle:"short"}).format(new Date(x));}catch{return ""}};
function toast(message,error=false){const el=$("#toast");el.textContent=message;el.classList.toggle("error",error);el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,4200);}
async function api(path,method="GET",data){
  const headers={Accept:"application/json"};
  if(user&&method!=="GET")headers["X-CSRF-Token"]=user.csrf;
  let body;
  if(data instanceof FormData)body=data;else if(data!==undefined){headers["Content-Type"]="application/json";body=JSON.stringify(data);}
  const response=await fetch("/api"+path,{method,headers,body,credentials:"same-origin"});
  let result={}; try{result=await response.json();}catch{}
  if(!response.ok){if(response.status===401&&user){user=null;renderNav();}throw Error(typeof result.detail==="string"?result.detail:"تعذر إكمال الطلب");}
  return result;
}
function readForm(form){return Object.fromEntries(new FormData(form));}
function title(t,extra=""){return '<div class="page-title"><h1>'+esc(t)+'</h1>'+extra+'</div>';}
function button(action,label,attrs="",style="subtle small"){return '<button type="button" class="'+style+'" data-action="'+action+'" '+attrs+'>'+esc(label)+'</button>';}
function empty(t){return '<div class="panel empty">'+esc(t)+'</div>';}
function form(name,inner,label){return '<form class="fields" data-form="'+name+'">'+inner+'<button class="primary" type="submit">'+esc(label)+'</button></form>';}
function field(label,name,{type="text",required=true,max=160,value="",placeholder="",minlength=""}={}){return '<label>'+esc(label)+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" placeholder="'+esc(placeholder)+'" maxlength="'+max+'" '+(minlength?'minlength="'+minlength+'" ':'')+(required?"required":"")+'></label>';}
function area(label,name,required=true,value=""){return '<label>'+esc(label)+'<textarea name="'+name+'" maxlength="4000" '+(required?"required":"")+'>'+esc(value)+'</textarea></label>';}
function select(label,name,values,selected=""){return '<label>'+esc(label)+'<select name="'+name+'">'+values.map(([v,t])=>'<option value="'+esc(v)+'" '+(v===selected?"selected":"")+'>'+esc(t)+'</option>').join("")+'</select></label>';}
function renderNav(){
 const tabs=[["home","الرئيسية","⌂"],["tickets","البريد","✉"],...(user?[["chat","الدردشة","◇"]]:[]),["account",user?"حسابي":"دخول","◎"]];
 nav.innerHTML=tabs.map(([id,label,icon])=>'<button type="button" data-view="'+id+'" aria-current="'+(view===id?"page":"false")+'"><span aria-hidden="true">'+icon+'</span>'+label+'</button>').join("");
 $("#notificationsBtn").hidden=!user;
}
function markLoading(){content.innerHTML='<p class="muted">جاري التحميل…</p>';}
function setView(next){
 if(chatTimer)clearInterval(chatTimer);chatTimer=null;
 view=next;renderNav();window.scrollTo({top:0,behavior:"instant"});return refresh();
}
async function refresh(){
 if(chatTimer){clearInterval(chatTimer);chatTimer=null;}
 const instance=++revision;
 try{
   let markup="";
   if(view==="home") markup=await home();
   else if(view==="account") markup=await account();
   else if(view==="tickets") markup=await tickets();
   else if(view==="chat") markup=await chat();
   else if(view==="notifications") markup=await notifications();
   else if(view==="admin") markup=await admin();
   else if(view==="card") markup=await memberCard();
   else if(view==="members") markup=await directory();
   if(instance!==revision)return;
   content.innerHTML=markup;
   if(view==="chat"&&chatTarget){await loadMessages();if(instance===revision){chatTimer=setInterval(loadMessages,6000);}}
   updateUnread();
 }catch(e){if(instance===revision)content.innerHTML=empty(e.message)+button("reload","إعادة المحاولة");}
}
async function updateUnread(){if(!user)return;try{const items=await api("/notifications");$("#notificationCount").textContent=items.filter(n=>!n.read_at).length||"";}catch{}}
function authorMeta(post){return '<div class="meta"><span class="avatar">'+esc(post.author.slice(0,2))+'</span><div><strong>'+esc(post.author)+'</strong><div>'+esc(formatDate(post.created))+'</div></div><span class="badge">'+esc(labels[post.category])+'</span>'+(post.status?'<span class="badge">'+esc(statuses[post.status]||post.status)+'</span>':"")+'</div>';}
let displayedPosts=[];
async function home(){
 const rows=await api("/posts?category="+enc(category)+"&q="+enc(search)+"&offset="+offset);displayedPosts=rows;
 const allowed=[...(user?.role==="admin"?["official","event"]:[]),...(user&&user.role!=="student"?["general"]:[]),...(user?["clinical","proposal"]:[])];
 const compose=allowed.length?'<details class="panel"><summary>إنشاء منشور</summary>'+form("post",select("التصنيف","category",allowed.map(c=>[c,labels[c]]))+field("العنوان","title")+area("المحتوى","body")+'<p class="muted">لا تنشر أي معلومات شخصية أو بيانات مرضى.</p>'+field("خيار استطلاع 1 (اختياري)","option1",{required:false,max:100})+field("خيار 2 (اختياري)","option2",{required:false,max:100})+field("خيار 3 (اختياري)","option3",{required:false,max:100}),"نشر")+'</details>':"";
 const tabs=Object.entries(labels).filter(([id])=>user||!["clinical","proposal"].includes(id)).map(([id,label])=>'<button type="button" data-action="category" data-id="'+id+'" class="'+(category===id?"active":"")+'">'+label+'</button>').join("");
 return title("الرئيسية")+ (category==="all"&&!search&&offset===0?'<div class="campus"><img src="/assets/campus_hero.jpg" alt="جامعة طرابلس"></div>':"")+ '<form data-form="search" class="search-row"><input aria-label="بحث" name="search" maxlength="160" placeholder="ابحث في منشورات الاتحاد" value="'+esc(search)+'"><button class="subtle" type="submit">بحث</button></form><div class="tabs">'+tabs+'</div>'+compose+
 (rows.length?rows.map(postCard).join(""):empty("لا توجد منشورات مطابقة"))+
 '<div class="row spread">'+(offset>0?button("prev","السابق"):"")+(rows.length===20?button("next","التالي"):"")+'</div>';
}
function postCard(p){
 const own=user&&(user.role==="admin"||user.id===p.author_id), attrs='data-id="'+esc(p.id)+'"';
 const poll=p.options.length?'<div class="poll">'+p.options.map(o=>'<button type="button" class="subtle" data-action="vote" data-id="'+esc(p.id)+'" data-option="'+esc(o.id)+'" aria-pressed="'+(p.my_vote===o.id)+'" '+(!user?"disabled":"")+'>'+esc(o.label)+' · '+o.votes+'</button>').join("")+'</div>':"";
 const comments=p.comments.map(c=>'<div class="comment"><div class="row spread"><strong>'+esc(c.name)+'</strong>'+(user&&(user.role==="admin"||user.id===c.author_id)?button("delete-comment","حذف",'data-id="'+esc(c.id)+'"',"danger small"):"")+'</div><p class="post-body">'+esc(c.body)+'</p></div>').join("");
 const statusActions=p.category==="clinical"&&own?button("post-status",p.status==="taken"?"إعادة الإتاحة":"تحديد كمستلمة",attrs+' data-status="'+(p.status==="taken"?"available":"taken")+'"'):p.category==="proposal"&&user?.role==="admin"?button("post-status","رُفع للعمادة",attrs+' data-status="submitted"')+button("post-status","تم التنفيذ",attrs+' data-status="implemented"'):"";
 return '<article class="panel">'+authorMeta(p)+'<h2>'+esc(p.title)+'</h2><p class="post-body">'+esc(p.body)+'</p>'+poll+'<div class="divider"></div><div class="post-actions">'+button("like",(p.liked?"♥":"♡")+" "+p.likes,attrs)+(own?button("edit-post","تعديل",attrs)+button("delete-post","حذف",attrs,"danger small"):"")+(user?.role==="admin"?button("pin",p.pinned?"إلغاء التثبيت":"تثبيت",attrs):"")+statusActions+'</div>'+
 '<details class="comments"><summary>التعليقات ('+p.comments.length+')</summary>'+comments+(user?form("comment",'<input type="hidden" name="post_id" value="'+esc(p.id)+'">'+field("التعليق","body",{max:4000}),"إرسال"):'<p class="muted">سجّل الدخول للمشاركة.</p>')+'</details></article>';
}
function auth(register=false){
 return '<section class="panel auth"><h1>'+(register?"إنشاء حساب":"تسجيل الدخول")+'</h1><p class="muted">'+(register?"استخدم دعوة صادرة من الاتحاد ومربوطة برقم قيدك.":"أدخل بيانات حسابك للوصول إلى خدمات الاتحاد.")+'</p>'+
 form(register?"register":"login",(register?field("الاسم الكامل","name",{max:100})+field("رقم القيد","student_id",{max:20})+field("كود الدعوة","invite",{max:100}):"")+field("اسم المستخدم","login",{max:64})+field("كلمة المرور","password",{type:"password",max:128,minlength:register?12:""}),register?"إنشاء حساب":"دخول")+
 '<div class="divider"></div>'+button(register?"login-screen":"register-screen",register?"لدي حساب":"إنشاء حساب بدعوة")+'</section>';
}
async function account(){
 if(!user)return auth();
 const info=await api("/activities");
 return title("حسابي",button("logout","خروج","","danger small"))+'<div class="panel"><div class="row"><span class="avatar">'+esc(user.name.slice(0,2))+'</span><div><h2>'+esc(user.name)+'</h2><span class="badge">'+esc(roles[user.role])+'</span> '+esc(user.department)+'</div></div><p class="muted">'+esc(user.student_id||user.login)+'</p>'+
 form("profile",area("نبذة شخصية","bio",false,user.bio).replace('maxlength="4000"','maxlength="500"'),"حفظ")+'</div>'+
 (user.role!=="student"?'<div class="panel card-membership"><h2>بطاقة العضوية</h2><p>'+esc(user.name)+' — '+esc(user.department)+'</p>'+button("verify-card","عرض بطاقة العضوية",'data-id="'+esc(user.id)+'"')+'</div>':"")+
 '<div class="panel"><h2>سجل الأنشطة والتطوع</h2><p><strong>'+info.total+'</strong> ساعة</p>'+info.items.map(a=>'<div class="comment">'+esc(a.title)+' — '+a.hours+' ساعة <span class="muted">'+esc(formatDate(a.created))+'</span></div>').join("")+'</div>'+
 '<div class="panel"><h2>دليل الاتحاد</h2>'+button("members","أعضاء الاتحاد")+'</div>'+(user.role==="admin"?'<div class="panel"><h2>الإدارة</h2>'+button("admin","لوحة التحكم")+'</div>':"");
}
async function tickets(){
 if(!user)return title("البريد")+empty("سجّل الدخول لفتح تذكرة أو متابعة رد الاتحاد")+button("account","تسجيل الدخول");
 const rows=await api("/tickets"),canReply=user.role==="admin"||user.can_reply;
 return title("البريد")+'<details class="panel"><summary>فتح تذكرة جديدة</summary>'+form("ticket",field("الموضوع","subject")+area("التفاصيل","body")+'<label>مرفق PDF أو PNG أو JPEG (5 MB)<input type="file" name="attachment" accept="application/pdf,image/png,image/jpeg"></label>',"إرسال التذكرة")+'</details>'+
 (rows.length?rows.map(t=>'<article class="panel"><div class="row spread"><h2>'+esc(t.subject)+'</h2><span class="badge">'+esc(statuses[t.status])+'</span></div><p class="muted">'+esc(t.owner)+' · '+esc(formatDate(t.created))+'</p><p class="post-body">'+esc(t.body)+'</p>'+(t.attachment_name?'<a href="/api/tickets/'+enc(t.id)+'/attachment">تنزيل '+esc(t.attachment_name)+'</a>':"")+t.replies.map(r=>'<div class="comment"><strong>'+esc(r.name)+'</strong><p class="post-body">'+esc(r.body)+'</p></div>').join("")+'<div class="row">'+button("ticket-status",t.status==="closed"?"إعادة فتح":"إغلاق",'data-id="'+esc(t.id)+'" data-status="'+(t.status==="closed"?"open":"closed")+'"')+'</div>'+
 (canReply&&t.status!=="closed"?form("reply",'<input type="hidden" name="ticket_id" value="'+esc(t.id)+'">'+area("رد الاتحاد","body"),"إرسال الرد"):"")+'</article>').join(""):empty("لا توجد تذاكر حتى الآن"));
}
async function chat(){
 if(!user)return empty("سجّل الدخول للمراسلة");
 const info=await api("/chat");const options=[["","اختر محادثة"],...info.rooms.map(r=>["room:"+r,r]),...info.peers.map(p=>["user:"+p.id,p.name+" — "+roles[p.role]])];
 return title("الدردشة")+'<section class="panel"><label class="fields">المحادثة<select id="chatSelect">'+options.map(([id,name])=>'<option value="'+esc(id)+'" '+(chatTarget===id?"selected":"")+'>'+esc(name)+'</option>').join("")+'</select></label>'+
 (chatTarget?'<div id="messages" class="chat-box"></div>'+form("message",field("الرسالة","body",{max:4000}),"إرسال"):'<p class="muted">اختر أحد أعضاء الاتحاد أو مجموعة متاحة لك.</p>')+'</section>';
}
async function loadMessages(){
 if(view!=="chat"||!chatTarget||!$("#messages"))return;
 const target=chatTarget;try{const rows=await api("/messages?"+(target.startsWith("room:")?"room="+enc(target.slice(5)):"recipient_id="+enc(target.slice(5))));const el=$("#messages");if(view!=="chat"||target!==chatTarget||!el)return;
 const atBottom=el.scrollHeight-el.scrollTop-el.clientHeight<50;
 const markup=rows.map(m=>'<div class="bubble '+(m.sender_id===user.id?"mine":"")+'"><small>'+esc(m.name)+' · '+esc(formatDate(m.created))+'</small><p class="message-body">'+esc(m.body)+'</p></div>').join("")||'<p class="muted">لا توجد رسائل.</p>';
 if(el.innerHTML!==markup){el.innerHTML=markup;if(atBottom)el.scrollTop=el.scrollHeight;}
 }catch(e){toast(e.message,true);}
}
async function notifications(){
 if(!user)return empty("سجّل الدخول");
 const rows=await api("/notifications");
 return title("الإشعارات",button("read-notifications","تحديد الكل كمقروء"))+(rows.length?rows.map(n=>'<div class="panel '+(!n.read_at?"notice-unread":"")+'"><strong>'+esc(n.title)+'</strong><p class="muted">'+esc(formatDate(n.created))+'</p></div>').join(""):empty("لا توجد إشعارات"));
}
async function admin(){
 if(user?.role!=="admin")return empty("ليس لديك الصلاحية");
 const users=await api("/admin/users"), dept=[["","بدون قسم"],...depts.map(d=>[d,d])];
 return title("لوحة الإدارة")+'<section class="panel"><h2>إنشاء دعوة</h2>'+form("invite",field("رقم القيد المؤكد","student_id",{max:20})+select("الدور","role",[["student","طالب"],["member","عضو"]])+select("القسم (للأعضاء)","department",dept),"إنشاء دعوة لمدة 7 أيام")+'<div id="inviteResult"></div></section>'+
 '<section class="panel"><h2>الحسابات ('+users.length+')</h2><div class="admin-list">'+users.map(u=>'<div class="admin-user"><div class="row spread"><strong>'+esc(u.name)+'</strong><span class="badge">'+esc(roles[u.role])+'</span></div><p class="muted">'+esc(u.student_id||u.login)+'</p>'+
 (u.role!=="admin"?'<details><summary>الدور والصلاحيات</summary>'+form("role",'<input type="hidden" name="user_id" value="'+esc(u.id)+'">'+select("الدور","role",[["student","طالب"],["member","عضو"]],u.role)+select("القسم","department",dept,u.department)+'<label class="check"><input type="checkbox" name="can_reply" '+(u.can_reply?"checked":"")+'> صلاحية الرد على التذاكر</label><label class="check"><input type="checkbox" name="active" '+(u.active?"checked":"")+'> حساب فعال</label>',"حفظ الصلاحيات")+'</details>':"")+
 '<details><summary>تسجيل نشاط</summary>'+form("activity",'<input type="hidden" name="user_id" value="'+esc(u.id)+'">'+field("النشاط","title")+'<label>الساعات<input type="number" name="hours" min="1" max="1000" required></label>',"تسجيل")+'</details></div>').join("")+'</div></section>';
}
async function directory(){
 if(!user)return empty("سجّل الدخول");
 const rows=await api("/members");
 return title("أعضاء الاتحاد")+(rows.length?rows.map(m=>'<div class="panel"><div class="row"><span class="avatar">'+esc(m.name.slice(0,2))+'</span><div><h2>'+esc(m.name)+'</h2><p class="muted">'+esc(m.department)+'</p></div></div><p>'+esc(m.bio)+'</p><div class="row">'+button("verify-card","بطاقة العضوية",'data-id="'+esc(m.id)+'"')+(m.id!==user.id?button("message-member","مراسلة",'data-id="'+esc(m.id)+'"'):"")+'</div></div>').join(""):empty("لا يوجد أعضاء"));
}
let cardId;
async function memberCard(){
 const card=await api("/card/"+enc(cardId||user.id));
 return title("بطاقة العضوية")+'<section class="panel card-membership"><p>جامعة طرابلس — اتحاد طب الأسنان</p><h2>'+esc(card.name)+'</h2><p>'+esc(roles[card.role])+' · '+esc(card.department)+'</p><p>العضوية فعّالة</p><p class="muted">معرّف العضوية</p><strong>'+esc(card.id)+'</strong></section>';
}
async function actionHandler(el){
 const a=el.dataset.action,id=el.dataset.id;let reload=true;
 switch(a){
 case "category":category=id;offset=0;break;
 case "prev":offset=Math.max(0,offset-20);break;
 case "next":offset+=20;break;
 case "reload":if(!user){const result=await api("/me");user=result.user;depts=result.departments;renderNav();}break;
 case "account":return setView("account");
 case "admin":return setView("admin");
 case "members":return setView("members");
 case "message-member":chatTarget="user:"+id;return setView("chat");
 case "verify-card":cardId=id;return setView("card");
 case "register-screen":content.innerHTML=auth(true);return;
 case "login-screen":content.innerHTML=auth(false);return;
 case "logout":await api("/logout","POST");user=null;category="all";chatTarget=null;toast("تم تسجيل الخروج");return setView("home");
 case "like":if(!user)return setView("account");await api("/posts/"+enc(id)+"/like","POST");break;
 case "vote":await api("/posts/"+enc(id)+"/vote","POST",{option_id:el.dataset.option});break;
 case "edit-post":{const p=displayedPosts.find(x=>x.id===id);if(!p)return;content.innerHTML=title("تعديل المنشور")+ '<section class="panel">'+form("edit-post",'<input type="hidden" name="post_id" value="'+esc(id)+'">'+field("العنوان","title",{value:p.title})+area("المحتوى","body",true,p.body),"حفظ التعديل")+button("reload","إلغاء")+'</section>';return;}
 case "pin":await api("/posts/"+enc(id)+"/pin","POST");break;
 case "delete-post":if(!confirm("حذف المنشور نهائياً؟"))return;await api("/posts/"+enc(id),"DELETE");break;
 case "delete-comment":if(!confirm("حذف التعليق؟"))return;await api("/comments/"+enc(id),"DELETE");break;
 case "post-status":await api("/posts/"+enc(id)+"/status","PATCH",{status:el.dataset.status});break;
 case "ticket-status":await api("/tickets/"+enc(id)+"/status","PATCH",{status:el.dataset.status});break;
 case "read-notifications":await api("/notifications/read","POST");break;
 default:reload=false;
 }
 if(reload)await refresh();
}
document.addEventListener("click",async e=>{
 const target=e.target.closest("[data-view],[data-action]");
 if(!target||busy)return;
 if(target.dataset.view)return setView(target.dataset.view);
 busy=true;target.disabled=true;
 try{await actionHandler(target);}catch(error){toast(error.message,true);}finally{busy=false;if(target.isConnected)target.disabled=false;}
});
content.addEventListener("change",e=>{
 if(e.target.id==="chatSelect"){chatTarget=e.target.value||null;if(chatTimer)clearInterval(chatTimer);chatTimer=null;refresh();}
});
content.addEventListener("submit",async e=>{
 const f=e.target.closest("[data-form]");if(!f)return;e.preventDefault();if(busy)return;
 busy=true;const submit=f.querySelector("button[type=submit]");if(submit)submit.disabled=true;
 const d=readForm(f),type=f.dataset.form;
 try{
   switch(type){
    case "search":search=d.search.trim();offset=0;break;
    case "login":case "register":{const result=await api("/"+type,"POST",d);user=result.user;category="all";toast("مرحباً "+user.name);return await setView("home");}
    case "post":{const options=[d.option1,d.option2,d.option3].map(x=>x.trim()).filter(Boolean);await api("/posts","POST",{category:d.category,title:d.title,body:d.body,options});category=d.category;offset=0;toast("تم النشر");break;}
    case "edit-post":await api("/posts/"+enc(d.post_id),"PATCH",{title:d.title,body:d.body});toast("تم حفظ التعديل");break;
    case "comment":await api("/posts/"+enc(d.post_id)+"/comments","POST",{body:d.body});toast("تم نشر التعليق");break;
    case "profile":await api("/profile","PATCH",{bio:d.bio});user.bio=d.bio;toast("تم حفظ الملف");break;
    case "ticket":await api("/tickets","POST",new FormData(f));toast("تم إرسال التذكرة");break;
    case "reply":await api("/tickets/"+enc(d.ticket_id)+"/reply","POST",{body:d.body});toast("تم الرد");break;
    case "message":await api("/messages","POST",{body:d.body,...(chatTarget.startsWith("room:")?{room:chatTarget.slice(5)}:{recipient_id:chatTarget.slice(5)})});f.reset();await loadMessages();return;
    case "invite":{const result=await api("/admin/invites","POST",d);const box=$("#inviteResult");box.replaceChildren();const label=document.createElement("p");label.textContent="كود الدعوة (انسخه الآن، لن يُعرض مجدداً):";const code=document.createElement("input");code.value=result.invite;code.readOnly=true;code.setAttribute("aria-label","كود الدعوة");const copy=document.createElement("button");copy.type="button";copy.className="subtle";copy.textContent="نسخ";copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(result.invite);toast("تم النسخ");}catch{code.select();}});box.append(label,code,copy);f.reset();return;}
    case "role":await api("/admin/users/"+enc(d.user_id),"PATCH",{role:d.role,department:d.department,can_reply:d.can_reply==="on",active:d.active==="on"});toast("تم تحديث الصلاحيات");break;
    case "activity":await api("/admin/users/"+enc(d.user_id)+"/activities","POST",{title:d.title,hours:Number(d.hours)});toast("تم توثيق النشاط");break;
   }
   await refresh();
 }catch(error){toast(error.message,true);}finally{busy=false;if(submit?.isConnected)submit.disabled=false;}
});
$("#homeBrand").addEventListener("click",()=>setView("home"));
$("#notificationsBtn").addEventListener("click",()=>setView("notifications"));
function theme(value){document.documentElement.dataset.theme=value;try{localStorage.setItem("union-theme",value);}catch{}}
$("#themeBtn").addEventListener("click",()=>theme(document.documentElement.dataset.theme==="dark"?"light":"dark"));
try{theme(localStorage.getItem("union-theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"));}catch{theme("light");}
(async()=>{
 try{const result=await api("/me");user=result.user;depts=result.departments;renderNav();await refresh();}
 catch(error){content.innerHTML=empty(error.message)+button("reload","إعادة المحاولة");}
})();
