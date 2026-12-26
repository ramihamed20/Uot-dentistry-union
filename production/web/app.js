"use strict";
const $=s=>document.querySelector(s);
const content=$("#content"), nav=$("#nav");
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const enc=encodeURIComponent;
const icons={
 home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
 mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 7 9 6 9-6"/>',
 chat:'<path d="M21 11.5a8.4 8.4 0 0 1-9 8.5 9 9 0 0 1-4-.9L3 21l1.8-5A8 8 0 0 1 3 11.5 8.5 8.5 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5Z"/><path d="M8 11.5h.01m4 0h.01m4 0h.01" stroke-width="3"/>',
 user:'<circle cx="12" cy="8" r="3.5"/><path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2"/>',
 login:'<path d="M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5M3 12h11m-4-4 4 4-4 4"/>',
 bell:'<path d="M18 8a6 6 0 0 0-12 0c0 8-3 8-3 10h18c0-2-3-2-3-10M10 21h4"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>',
 moon:'<path d="M20.8 13.1A9 9 0 0 1 10.9 3.2 9 9 0 1 0 20.8 13.1Z"/>',
 search:'<circle cx="11" cy="11" r="6.5"/><path d="m16 16 5 5"/>',
 arrow:'<path d="M20 12H4m7-7-7 7 7 7"/>',
 back:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-12 5h2m4 0h2"/>',
 megaphone:'<path d="m3 10 14-5v14L3 14zm5 5 2 5h4l-2-5M20 9l2-1m-2 7 2 1"/>',
 clinical:'<path d="M7 3v6a5 5 0 0 0 10 0V3M5 3h4m6 0h4M12 14v2a4 4 0 0 0 8 0v-1"/><circle cx="20" cy="12" r="2"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 heart:'<path d="M20.8 8.5c0 4.1-8.8 9.5-8.8 9.5s-8.8-5.4-8.8-9.5a4.6 4.6 0 0 1 8.8-2 4.6 4.6 0 0 1 8.8 2Z"/>',
 pin:'<path d="m15 3 6 6-4 2-2 5-2 2-7-7 2-2 5-2zM3 21l6-6"/>',
 empty:'<path d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM8 8h8m-8 4h8m-8 4h5"/>',
 check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
 alert:'<path d="M12 3 2 20h20L12 3zm0 6v4m0 3h.01"/>',
 send:'<path d="m22 2-7 20-4-9-9-4 20-7ZM11 13l5-5"/>',
 users:'<circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3m1-16a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v3"/>',
 shield:'<path d="M12 2 4 5v7c0 4 4 8 8 10 4-2 8-6 8-10V5zM9 12l2 2 4-5"/>'
};
function icon(name){return '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+(icons[name]||icons.empty)+'</svg>';}

const labels={all:"الكل",official:"الإعلانات",general:"المنشورات",clinical:"العيادات",event:"الفعاليات",proposal:"صوت الطالب"};
const roles={student:"طالب",member:"عضو",admin:"الإدارة"};
const statuses={open:"مفتوحة",answered:"تم الرد",closed:"مغلقة",available:"متاحة",taken:"تم الاستلام",voting:"قيد التصويت",submitted:"رُفع للعمادة",implemented:"تم التنفيذ"};
let user=null,depts=[],view="home",category="all",search="",offset=0,chatTarget=null,chatTimer=null,toastTimer,toastHideTimer,revision=0,busy=false,renderedPage="",likePulseId=null;
let pageLoadingTimer;
let backTrail=[];
const formatDate=x=>{try{return new Intl.DateTimeFormat("ar-LY",{dateStyle:"medium",timeStyle:"short"}).format(new Date(x));}catch{return ""}};
function toast(message,error=false){
 const el=$("#toast");clearTimeout(toastTimer);clearTimeout(toastHideTimer);
 el.classList.remove("leaving");$("#toastText").textContent=message;$("#toastIcon").innerHTML=icon(error?"alert":"check");
 el.classList.toggle("error",error);el.hidden=false;toastTimer=setTimeout(()=>{el.classList.add("leaving");toastHideTimer=setTimeout(()=>el.hidden=true,240)},4200);
}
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
function title(t,extra=""){const back=["admin","card","members","notifications"].includes(view)?'<button type="button" class="back-button" data-action="back" aria-label="رجوع">'+icon("back")+'</button>':"";return '<div class="page-title"><div class="title-group">'+back+'<h1>'+esc(t)+'</h1></div>'+extra+'</div>';}
function button(action,label,attrs="",style="subtle small"){return '<button type="button" class="'+style+'" data-action="'+action+'" '+attrs+'>'+esc(label)+'</button>';}
function empty(t,kind="empty"){return '<div class="panel empty"><span class="empty-icon">'+icon(kind)+'</span><p>'+esc(t)+'</p></div>';}
function form(name,inner,label){return '<form class="fields '+(name==="message"?"message-composer":"")+'" data-form="'+name+'">'+inner+'<button class="primary" type="submit">'+(name==="message"?icon("send"):"")+esc(label)+'</button></form>';}
function field(label,name,{type="text",required=true,max=160,value="",placeholder="",minlength="",autocomplete=""}={}){
 return '<label>'+esc(label)+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" placeholder="'+esc(placeholder)+'" maxlength="'+max+'" '+(minlength?'minlength="'+minlength+'" ':'')+(autocomplete?'autocomplete="'+autocomplete+'" ':'')+(name==="student_id"?'inputmode="numeric" ':'')+(required?"required":"")+'></label>';
}
function area(label,name,required=true,value=""){return '<label>'+esc(label)+'<textarea name="'+name+'" maxlength="4000" '+(required?"required":"")+'>'+esc(value)+'</textarea></label>';}
function select(label,name,values,selected=""){return '<label>'+esc(label)+'<select name="'+name+'">'+values.map(([v,t])=>'<option value="'+esc(v)+'" '+(v===selected?"selected":"")+'>'+esc(t)+'</option>').join("")+'</select></label>';}
function renderNav(){
 const tabs=[["home","الرئيسية","home"],["tickets","البريد","mail"],...(user?[["chat","الدردشة","chat"]]:[]),["account",user?"حسابي":"دخول",user?"user":"login"]];
 const parent=["admin","members","card"].includes(view)?"account":view;
 nav.innerHTML=tabs.map(([id,label,glyph])=>'<button type="button" data-view="'+id+'" aria-current="'+(parent===id?"page":"false")+'"><span class="nav-icon">'+icon(glyph)+'</span><span class="nav-label">'+label+'</span></button>').join("");
 $("#notificationsBtn").hidden=!user;
 $("#bellIcon").innerHTML=icon("bell");
 $("#headerAccount").innerHTML=user?'<span>'+esc(user.name.slice(0,2))+'</span>':icon("login");
 $("#headerAccount").setAttribute("aria-label",user?"حسابي":"تسجيل الدخول");
}
function pageKey(){return view+(view==="home"?":"+category+":"+search+":"+offset:"");}
function beginLoading(){
 clearTimeout(pageLoadingTimer);content.setAttribute("aria-busy","true");content.inert=true;
 pageLoadingTimer=setTimeout(()=>$("#loadingBar").hidden=false,140);
}
function endLoading(){clearTimeout(pageLoadingTimer);$("#loadingBar").hidden=true;content.setAttribute("aria-busy","false");content.inert=false;}
function renderContent(markup,animate=false,keepDetails=false){
 const openKeys=keepDetails?new Set([...content.querySelectorAll("details[open][data-key]")].map(el=>el.dataset.key)):new Set();
 const drafts=keepDetails?[...content.querySelectorAll("details[data-key]")].filter(el=>["composer","ticket-composer"].includes(el.dataset.key)).map(el=>({key:el.dataset.key,values:[...el.querySelectorAll("input,textarea,select")].filter(input=>input.name).map(input=>({name:input.name,value:input.value,files:input.type==="file"?input.files:null}))})):[]; 
 const tabs=content.querySelector(".tabs"),scroll=keepDetails&&tabs?tabs.scrollLeft:0;
 content.classList.remove("page-enter");content.innerHTML=markup;
 if(keepDetails){content.querySelectorAll("details[data-key]").forEach(el=>{
    if(openKeys.has(el.dataset.key))el.open=true;
    const draft=drafts.find(d=>d.key===el.dataset.key);
    if(draft)for(const field of draft.values){const input=[...el.querySelectorAll("input,textarea,select")].find(item=>item.name===field.name);if(input){if(input.type==="file"){try{if(field.files)input.files=field.files;}catch{}}else input.value=field.value;}}
  });const newTabs=content.querySelector(".tabs");if(newTabs)newTabs.scrollLeft=scroll;}
 if(animate){void content.offsetWidth;content.classList.add("page-enter");}
 if(likePulseId){const btn=[...content.querySelectorAll('[data-action="like"]')].find(el=>el.dataset.id===likePulseId);if(btn&&btn.getAttribute("aria-pressed")==="true")btn.classList.add("pop");likePulseId=null;}
}
function setView(next,remember=true){
 if(chatTimer)clearInterval(chatTimer);chatTimer=null;
 if(remember&&["admin","card","members","notifications"].includes(next)&&next!==view)backTrail.push(view);
 else if(remember&&["home","tickets","chat","account"].includes(next))backTrail=[];
 view=next;renderNav();window.scrollTo({top:0,behavior:"instant"});return refresh();
}
async function refresh(){
 if(chatTimer){clearInterval(chatTimer);chatTimer=null;}
 const instance=++revision,key=pageKey(),changed=key!==renderedPage;
 if(changed)beginLoading();else if(content.inert)endLoading();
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
   renderContent(markup,changed,!changed);renderedPage=key;endLoading();
   if(view==="chat"&&chatTarget){await loadMessages();if(instance===revision){chatTimer=setInterval(loadMessages,6000);}}
   updateUnread();
 }catch(e){if(instance===revision){renderContent(empty(e.message,"alert")+button("reload","إعادة المحاولة"),true);endLoading();}}
}
async function updateUnread(){if(!user)return;try{const items=await api("/notifications");if(!user)return;const count=items.filter(n=>!n.read_at).length, badge=$("#notificationCount");badge.textContent=count>99?"99+":count;badge.hidden=!count;$("#notificationsBtn").setAttribute("aria-label",count?"الإشعارات: "+count+" غير مقروءة":"الإشعارات");}catch{}}
function authorMeta(post){return '<div class="meta"><span class="avatar">'+esc(post.author.slice(0,2))+'</span><div class="author-info"><strong>'+esc(post.author)+'</strong><div>'+esc(formatDate(post.created))+'</div></div><span class="badge '+esc(post.category)+'">'+esc(labels[post.category])+'</span>'+(post.status?'<span class="badge '+esc(post.status)+'">'+esc(statuses[post.status]||post.status)+'</span>':"")+'</div>';}
let displayedPosts=[];
function quickTile(label,glyph,attrs){return '<button type="button" class="quick-tile" '+attrs+'><span class="quick-icon">'+icon(glyph)+'</span><span>'+esc(label)+'</span></button>';}
function welcome(){
 const heading=user?'مرحباً، '+user.name.split(/\s+/)[0]:'بوابتك إلى الاتحاد';
 const lead=user?'تابع الإعلانات وخدمات الاتحاد في مكان واحد.':'تابع أخبار الكلية، الفعاليات، وخدمات اتحاد الطلبة.';
 const cta=user?'<button class="hero-button" type="button" data-view="tickets">'+icon("mail")+' تواصل مع الاتحاد '+icon("arrow")+'</button>':'<button class="hero-button" type="button" data-view="account">تسجيل الدخول '+icon("arrow")+'</button>';
 return '<section class="hero"><img class="hero-photo" src="/assets/campus_hero.jpg" alt="" fetchpriority="high"><div class="hero-content"><h1>'+esc(heading)+'</h1><p>'+lead+'</p>'+cta+'</div></section>'+
 '<div class="quick-actions">'+quickTile("البريد","mail",'data-view="tickets"')+quickTile("الفعاليات","calendar",'data-action="category" data-id="event"')+(user?quickTile("صوت الطالب","megaphone",'data-action="category" data-id="proposal"'):quickTile("الإعلانات","megaphone",'data-action="category" data-id="official"'))+'</div>';
}

async function home(){
 const rows=await api("/posts?category="+enc(category)+"&q="+enc(search)+"&offset="+offset);displayedPosts=rows;
 const allowed=[...(user?.role==="admin"?["official","event"]:[]),...(user&&user.role!=="student"?["general"]:[]),...(user?["clinical","proposal"]:[])];
 const compose=allowed.length?'<details class="panel composer" data-key="composer"><summary><span class="summary-icon">'+icon("plus")+'</span>إنشاء منشور</summary>'+form("post",select("التصنيف","category",allowed.map(c=>[c,labels[c]]))+field("العنوان","title")+area("المحتوى","body")+'<p class="muted">لا تنشر أي معلومات شخصية أو بيانات مرضى.</p>'+field("خيار استطلاع 1 (اختياري)","option1",{required:false,max:100})+field("خيار 2 (اختياري)","option2",{required:false,max:100})+field("خيار 3 (اختياري)","option3",{required:false,max:100}),"نشر")+'</details>':"";
 const tabs=Object.entries(labels).filter(([id])=>user||!["clinical","proposal"].includes(id)).map(([id,label])=>'<button type="button" data-action="category" data-id="'+id+'" class="'+(category===id?"active":"")+'">'+label+'</button>').join("");
 return (category==="all"&&!search&&offset===0?welcome()+'<div class="feed-heading"><h2>أحدث المنشورات</h2></div>':title(labels[category]||"الرئيسية"))+ '<form data-form="search" class="search-row"><span class="search-icon">'+icon("search")+'</span><input type="search" aria-label="بحث" name="search" maxlength="160" placeholder="ابحث في منشورات الاتحاد" value="'+esc(search)+'"><button class="subtle" type="submit">بحث</button></form><div class="tabs">'+tabs+'</div>'+compose+
 (rows.length?rows.map(postCard).join(""):empty("لا توجد منشورات مطابقة"))+
 '<div class="row spread">'+(offset>0?button("prev","السابق"):"")+(rows.length===20?button("next","التالي"):"")+'</div>';
}
function postCard(p){
 const own=user&&(user.role==="admin"||user.id===p.author_id), attrs='data-id="'+esc(p.id)+'"';
 const total=p.options.reduce((sum,o)=>sum+Number(o.votes||0),0);
 const poll=p.options.length?'<div class="poll">'+p.options.map(o=>{const pct=total?Math.round(Number(o.votes||0)/total*100):0;return '<button type="button" class="poll-option" data-action="vote" data-id="'+esc(p.id)+'" data-option="'+esc(o.id)+'" aria-pressed="'+(p.my_vote===o.id)+'" '+(!user?"disabled":"")+'><span class="row spread"><span>'+esc(o.label)+'</span><span class="poll-percent">'+pct+'%</span></span><progress max="100" value="'+pct+'" aria-label="نسبة التصويت"></progress></button>';}).join("")+'<span class="muted">'+total+' صوت</span></div>':"";
 const comments=p.comments.map(c=>'<div class="comment"><div class="row spread"><strong>'+esc(c.name)+'</strong>'+(user&&(user.role==="admin"||user.id===c.author_id)?button("delete-comment","حذف",'data-id="'+esc(c.id)+'"',"danger small"):"")+'</div><p class="post-body">'+esc(c.body)+'</p></div>').join("");
 const statusActions=p.category==="clinical"&&own?button("post-status",p.status==="taken"?"إعادة الإتاحة":"تحديد كمستلمة",attrs+' data-status="'+(p.status==="taken"?"available":"taken")+'"'):p.category==="proposal"&&user?.role==="admin"?button("post-status","رُفع للعمادة",attrs+' data-status="submitted"')+button("post-status","تم التنفيذ",attrs+' data-status="implemented"'):"";
 return '<article class="panel post-card '+(p.pinned?"pinned":"")+'">'+(p.pinned?'<div class="pin-label">'+icon("pin")+' منشور مثبت</div>':"")+authorMeta(p)+'<h2 class="post-title">'+esc(p.title)+'</h2><p class="post-body">'+esc(p.body)+'</p>'+poll+'<div class="divider"></div><div class="post-actions"><button type="button" class="reaction small" data-action="like" '+attrs+' aria-pressed="'+Boolean(p.liked)+'" aria-label="الإعجاب، '+Number(p.likes||0)+'">'+icon("heart")+'<span>'+Number(p.likes||0)+'</span></button>' +(own?button("edit-post","تعديل",attrs)+button("delete-post","حذف",attrs,"danger small"):"")+(user?.role==="admin"?button("pin",p.pinned?"إلغاء التثبيت":"تثبيت",attrs):"")+statusActions+'</div>'+
 '<details class="comments" data-key="comments-'+esc(p.id)+'"><summary class="comment-toggle">'+icon("chat")+' التعليقات ('+p.comments.length+')</summary>'+comments+(user?form("comment",'<input type="hidden" name="post_id" value="'+esc(p.id)+'">'+field("التعليق","body",{max:4000}),"إرسال"):'<p class="muted">سجّل الدخول للمشاركة.</p>')+'</details></article>';
}
function auth(register=false){
 return '<section class="panel auth"><div class="auth-heading"><img class="auth-logo" src="/assets/uot_logo.png" alt="شعار الجامعة"><h1>'+(register?"إنشاء حساب":"تسجيل الدخول")+'</h1><p class="muted">'+(register?"استخدم الدعوة المرتبطة برقم قيدك.":"مرحباً بك في بوابة اتحاد طلبة طب الأسنان.")+'</p></div>'+
 form(register?"register":"login",(register?field("الاسم الكامل","name",{max:100,autocomplete:"name"})+field("رقم القيد","student_id",{max:20})+field("كود الدعوة","invite",{max:100}):"")+field("اسم المستخدم","login",{max:64,autocomplete:"username"})+field("كلمة المرور","password",{type:"password",max:128,minlength:register?12:"",autocomplete:register?"new-password":"current-password"}),register?"إنشاء حساب":"دخول")+
 '<div class="divider"></div>'+button(register?"login-screen":"register-screen",register?"لدي حساب":"إنشاء حساب بدعوة","","subtle auth-switch")+'</section>';
}
async function account(){
 if(!user)return auth();
 const info=await api("/activities");
 return title("حسابي",button("logout","خروج","","danger small"))+'<div class="panel"><div class="row"><span class="avatar large">'+esc(user.name.slice(0,2))+'</span><div><h2>'+esc(user.name)+'</h2><span class="badge">'+esc(roles[user.role])+'</span> '+esc(user.department)+'</div></div><p class="muted">'+esc(user.student_id||user.login)+'</p>'+
 form("profile",area("نبذة شخصية","bio",false,user.bio).replace('maxlength="4000"','maxlength="500"'),"حفظ")+'</div>'+
 (user.role!=="student"?'<div class="panel card-membership"><h2>بطاقة العضوية</h2><p>'+esc(user.name)+' — '+esc(user.department)+'</p>'+button("verify-card","عرض بطاقة العضوية",'data-id="'+esc(user.id)+'"')+'</div>':"")+
 '<div class="panel"><h2>سجل الأنشطة والتطوع</h2><p><strong>'+info.total+'</strong> ساعة</p>'+info.items.map(a=>'<div class="comment">'+esc(a.title)+' — '+a.hours+' ساعة <span class="muted">'+esc(formatDate(a.created))+'</span></div>').join("")+'</div>'+
 '<div class="panel"><h2>دليل الاتحاد</h2>'+button("members","أعضاء الاتحاد")+'</div>'+(user.role==="admin"?'<div class="panel"><h2>الإدارة</h2>'+button("admin","لوحة التحكم")+'</div>':"");
}
async function tickets(){
 if(!user)return title("البريد")+empty("سجّل الدخول لفتح تذكرة أو متابعة رد الاتحاد")+button("account","تسجيل الدخول");
 const rows=await api("/tickets"),canReply=user.role==="admin"||user.can_reply;
 return title("البريد")+'<details class="panel composer" data-key="ticket-composer"><summary><span class="summary-icon">'+icon("plus")+'</span>فتح تذكرة جديدة</summary>'+form("ticket",field("الموضوع","subject")+area("التفاصيل","body")+'<label>مرفق PDF أو PNG أو JPEG (5 MB)<input type="file" name="attachment" accept="application/pdf,image/png,image/jpeg"></label>',"إرسال التذكرة")+'</details>'+
 (rows.length?rows.map(t=>'<article class="panel"><div class="row spread"><h2>'+esc(t.subject)+'</h2><span class="badge ticket-status '+esc(t.status)+'">'+esc(statuses[t.status])+'</span></div><p class="muted">'+esc(t.owner)+' · '+esc(formatDate(t.created))+'</p><p class="post-body">'+esc(t.body)+'</p>'+(t.attachment_name?'<a href="/api/tickets/'+enc(t.id)+'/attachment">تنزيل '+esc(t.attachment_name)+'</a>':"")+t.replies.map(r=>'<div class="comment"><strong>'+esc(r.name)+'</strong><p class="post-body">'+esc(r.body)+'</p></div>').join("")+'<div class="row">'+button("ticket-status",t.status==="closed"?"إعادة فتح":"إغلاق",'data-id="'+esc(t.id)+'" data-status="'+(t.status==="closed"?"open":"closed")+'"')+'</div>'+
 (canReply&&t.status!=="closed"?form("reply",'<input type="hidden" name="ticket_id" value="'+esc(t.id)+'">'+area("رد الاتحاد","body"),"إرسال الرد"):"")+'</article>').join(""):empty("لا توجد تذاكر حتى الآن"));
}
async function chat(){
 if(!user)return empty("سجّل الدخول للمراسلة");
 const info=await api("/chat");const options=[["","اختر محادثة"],...info.rooms.map(r=>["room:"+r,r]),...info.peers.map(p=>["user:"+p.id,p.name+" — "+roles[p.role]])];
 return title("الدردشة")+'<section class="panel"><label class="fields">المحادثة<select id="chatSelect">'+options.map(([id,name])=>'<option value="'+esc(id)+'" '+(chatTarget===id?"selected":"")+'>'+esc(name)+'</option>').join("")+'</select></label>'+
 (chatTarget?'<div id="messages" class="chat-box"></div>'+form("message",field("الرسالة","body",{max:4000}),"إرسال"):'<p class="muted">اختر أحد أعضاء الاتحاد أو مجموعة متاحة لك.</p>')+'</section>';
}
function messageMarkup(m){return '<div class="bubble '+(m.sender_id===user.id?"mine":"")+'" data-message-id="'+esc(m.id)+'"><small>'+esc(m.name)+' · '+esc(formatDate(m.created))+'</small><p class="message-body">'+esc(m.body)+'</p></div>';}
async function loadMessages(){
 if(view!=="chat"||!chatTarget||!$("#messages")||document.hidden)return;
 const target=chatTarget;try{
  const rows=await api("/messages?"+(target.startsWith("room:")?"room="+enc(target.slice(5)):"recipient_id="+enc(target.slice(5))));
  const el=$("#messages");if(view!=="chat"||target!==chatTarget||!el||!user)return;
  const existing=[...el.querySelectorAll("[data-message-id]")], atBottom=el.scrollHeight-el.scrollTop-el.clientHeight<65;
  const equalPrefix=existing.length<=rows.length&&existing.every((node,i)=>node.dataset.messageId===String(rows[i].id));
  if(!rows.length){if(!el.querySelector(".muted"))el.innerHTML='<p class="muted">لا توجد رسائل.</p>';return;}
  if(existing.length&&equalPrefix){if(rows.length>existing.length)el.insertAdjacentHTML("beforeend",rows.slice(existing.length).map(messageMarkup).join(""));}
  else el.innerHTML=rows.map(messageMarkup).join("");
  if(atBottom||!existing.length)el.scrollTop=el.scrollHeight;
 }catch(e){toast(e.message,true);}
}
async function notifications(){
 if(!user)return empty("سجّل الدخول");
 const rows=await api("/notifications");
 return title("الإشعارات",button("read-notifications","تحديد الكل كمقروء"))+(rows.length?rows.map(n=>'<div class="panel '+(!n.read_at?"notice-unread":"")+'"><div class="row"><span class="notice-icon">'+icon("bell")+'</span><div><strong>'+esc(n.title)+'</strong><div class="muted">'+esc(formatDate(n.created))+'</div></div></div></div>').join(""):empty("لا توجد إشعارات","bell"));
}
async function admin(){
 if(user?.role!=="admin")return empty("ليس لديك الصلاحية");
 const users=await api("/admin/users"), dept=[["","بدون قسم"],...depts.map(d=>[d,d])];
 return title("لوحة الإدارة")+'<div class="stat-grid"><div class="stat"><strong>'+users.length+'</strong><span>الحسابات</span></div><div class="stat"><strong>'+users.filter(u=>u.role==="student").length+'</strong><span>الطلاب</span></div><div class="stat"><strong>'+users.filter(u=>u.role==="member").length+'</strong><span>الأعضاء</span></div></div><section class="panel"><h2>إنشاء دعوة</h2>'+form("invite",field("رقم القيد المؤكد","student_id",{max:20})+select("الدور","role",[["student","طالب"],["member","عضو"]])+select("القسم (للأعضاء)","department",dept),"إنشاء دعوة لمدة 7 أيام")+'<div id="inviteResult"></div></section>'+
 '<section class="panel"><h2>الحسابات ('+users.length+')</h2><div class="admin-list">'+users.map(u=>'<div class="admin-user"><div class="row spread"><strong>'+esc(u.name)+'</strong><span class="badge">'+esc(roles[u.role])+'</span></div><p class="muted">'+esc(u.student_id||u.login)+'</p>'+
 (u.role!=="admin"?'<details><summary>الدور والصلاحيات</summary>'+form("role",'<input type="hidden" name="user_id" value="'+esc(u.id)+'">'+select("الدور","role",[["student","طالب"],["member","عضو"]],u.role)+select("القسم","department",dept,u.department)+'<label class="check"><input type="checkbox" name="can_reply" '+(u.can_reply?"checked":"")+'> صلاحية الرد على التذاكر</label><label class="check"><input type="checkbox" name="active" '+(u.active?"checked":"")+'> حساب فعال</label>',"حفظ الصلاحيات")+'</details>':"")+
 '<details><summary>تسجيل نشاط</summary>'+form("activity",'<input type="hidden" name="user_id" value="'+esc(u.id)+'">'+field("النشاط","title")+'<label>الساعات<input type="number" name="hours" min="1" max="1000" required></label>',"تسجيل")+'</details></div>').join("")+'</div></section>';
}
async function directory(){
 if(!user)return empty("سجّل الدخول");
 const rows=await api("/members");
 return title("أعضاء الاتحاد")+(rows.length?'<div class="directory-grid">'+rows.map(m=>'<div class="panel"><div class="row"><span class="avatar">'+esc(m.name.slice(0,2))+'</span><div><h2>'+esc(m.name)+'</h2><p class="muted">'+esc(m.department)+'</p></div></div><p>'+esc(m.bio)+'</p><div class="row">'+button("verify-card","بطاقة العضوية",'data-id="'+esc(m.id)+'"')+(m.id!==user.id?button("message-member","مراسلة",'data-id="'+esc(m.id)+'"'):"")+'</div></div>').join("")+'</div>':empty("لا يوجد أعضاء","users"));
}
let cardId;
async function memberCard(){
 const card=await api("/card/"+enc(cardId||user.id));
 return title("بطاقة العضوية")+'<section class="panel card-membership"><div class="row spread"><span>اتحاد طلبة طب الأسنان</span><img class="card-logo" src="/assets/uot_logo.png" alt="شعار الجامعة"></div><h2 class="membership-name">'+esc(card.name)+'</h2><p>'+esc(roles[card.role])+' · '+esc(card.department)+'</p><p class="active-indicator">العضوية فعّالة</p><p class="muted">معرّف العضوية</p><strong class="member-id">'+esc(card.id)+'</strong></section>';
}
async function actionHandler(el){
 const a=el.dataset.action,id=el.dataset.id;let reload=true;
 switch(a){
 case "category":category=id;offset=0;search="";break;
 case "back":return setView(backTrail.pop()||"account",false);
 case "prev":offset=Math.max(0,offset-20);break;
 case "next":offset+=20;break;
 case "reload":if(!user){const result=await api("/me");user=result.user;depts=result.departments;renderNav();}break;
 case "account":return setView("account");
 case "admin":return setView("admin");
 case "members":return setView("members");
 case "message-member":chatTarget="user:"+id;return setView("chat");
 case "verify-card":cardId=id;return setView("card");
 case "register-screen":renderContent(auth(true),true);return;
 case "login-screen":renderContent(auth(false),true);return;
 case "logout":await api("/logout","POST");user=null;category="all";search="";offset=0;chatTarget=null;renderedPage="";toast("تم تسجيل الخروج");return setView("home");
 case "like":if(!user)return setView("account");await api("/posts/"+enc(id)+"/like","POST");likePulseId=id;break;
 case "vote":await api("/posts/"+enc(id)+"/vote","POST",{option_id:el.dataset.option});break;
 case "edit-post":{const p=displayedPosts.find(x=>x.id===id);if(!p)return;renderContent(title("تعديل المنشور")+ '<section class="panel">'+form("edit-post",'<input type="hidden" name="post_id" value="'+esc(id)+'">'+field("العنوان","title",{value:p.title})+area("المحتوى","body",true,p.body),"حفظ التعديل")+button("reload","إلغاء")+'</section>',true);return;}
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
    case "login":case "register":{const result=await api("/"+type,"POST",d);user=result.user;category="all";search="";offset=0;renderedPage="";toast("مرحباً "+user.name);return await setView("home");}
    case "post":{const options=[d.option1,d.option2,d.option3].map(x=>x.trim()).filter(Boolean);await api("/posts","POST",{category:d.category,title:d.title,body:d.body,options});category=d.category;offset=0;f.reset();f.closest("details").open=false;toast("تم النشر");break;}
    case "edit-post":await api("/posts/"+enc(d.post_id),"PATCH",{title:d.title,body:d.body});toast("تم حفظ التعديل");break;
    case "comment":await api("/posts/"+enc(d.post_id)+"/comments","POST",{body:d.body});toast("تم نشر التعليق");break;
    case "profile":await api("/profile","PATCH",{bio:d.bio});user.bio=d.bio;toast("تم حفظ الملف");break;
    case "ticket":await api("/tickets","POST",new FormData(f));f.reset();f.closest("details").open=false;toast("تم إرسال التذكرة");break;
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
$("#headerAccount").addEventListener("click",()=>setView("account"));
function theme(value){
 const mode=value==="dark"?"dark":"light";document.documentElement.dataset.theme=mode;
 $("#themeBtn").innerHTML=icon(mode==="dark"?"sun":"moon");$("#themeBtn").setAttribute("aria-label",mode==="dark"?"تفعيل المظهر الفاتح":"تفعيل المظهر الداكن");
 document.querySelector('meta[name="theme-color"]').content=mode==="dark"?"#17272e":"#ffffff";
 try{localStorage.setItem("union-theme",mode);}catch{}
}
$("#themeBtn").addEventListener("click",()=>theme(document.documentElement.dataset.theme==="dark"?"light":"dark"));
try{theme(localStorage.getItem("union-theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"));}catch{theme("light");}
(async()=>{
 try{const result=await api("/me");user=result.user;depts=result.departments;renderNav();await refresh();}
 catch(error){renderContent(empty(error.message,"alert")+button("reload","إعادة المحاولة"),true);endLoading();renderNav();}
})();
