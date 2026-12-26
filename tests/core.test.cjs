const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
function fixture(initial=null) {
  let raw=initial===null?null:JSON.stringify(initial);
  const warning={hidden:true};
  const context=vm.createContext({
    console:{warn(){}}, Blob, setTimeout, clearTimeout,
    localStorage:{getItem:()=>raw,setItem:(_key,value)=>{raw=value}},
    document:{getElementById:id=>id==='storageWarning'?warning:null},
    window:{addEventListener(){}}
  });
  for(const file of ['state','core','navigation','feed','inbox','community','chat','account','app']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',file+'.js'),'utf8'),context);
  }
  return {run:code=>vm.runInContext(code,context),getRaw:()=>JSON.parse(raw),context,warning};
}
test('all application scripts evaluate in declared order',()=>{const f=fixture();assert.equal(f.run('typeof initApp'),'function')});
test('empty collections stay empty after reload',()=>{const f=fixture({posts:[],members:[],codes:[]});f.run('loadState()');assert.equal(f.run('state.posts.length + state.members.length + state.codes.length'),0)});
test('save stores only current-user identity and rehydrates from current roster',()=>{const f=fixture({currentUser:{id:'mem-photo',roleType:'admin',password:'wrong'}});f.run('loadState();saveState()');assert.equal(f.run('state.currentUser.roleType'),'member');assert.equal(f.run('state.currentUser.password'),undefined);assert.deepEqual(f.getRaw().currentUser,{id:'mem-photo',roleType:'member'})});
test('unknown user loses session',()=>{const f=fixture({currentUser:{id:'unknown',roleType:'admin'}});f.run('loadState()');assert.equal(f.run('state.currentUser'),null)});
test('ticket and group permissions use current roster',()=>{const f=fixture();f.run("state.currentUser={id:'mem-photo'};syncCurrentUser()");assert.equal(f.run('canReplyToTickets()'),false);assert.equal(f.run('canSeeAllChats()'),false);f.run("state.currentUser={id:'mem-acad'};syncCurrentUser()");assert.equal(f.run('canReplyToTickets()'),true)});
test('private notifications are visible only to their recipient',()=>{const f=fixture();f.run("state.notifications=[{title:'private',recipientId:'mem-acad'},{title:'public'}];state.currentUser={id:'mem-photo'}");assert.equal(f.run('visibleNotifications().length'),1);f.run("state.currentUser={id:'mem-acad'}");assert.equal(f.run('visibleNotifications().length'),2)});
test('comment author IDs not display names determine ownership',()=>{const f=fixture();f.run("state.currentUser={id:'a',name:'Same',roleType:'student'}");assert.equal(f.run("ownsComment({author:'Same',authorId:'b'})"),false);assert.equal(f.run("ownsComment({authorId:'a'})"),true)});
test('image allowlist and HTML escaping',()=>{const f=fixture();assert.equal(f.run("safeImage('javascript:alert(1)')"),'');assert.equal(f.run("safeImage('data:image/svg+xml;base64,AAAA')"),'');assert.equal(f.run("safeImage('assets/uot_logo.png')"),'assets/uot_logo.png');assert.equal(f.run('escapeHtml("<&\\"")'),'&lt;&amp;&quot;')});
test('storage errors surface a persistent warning',()=>{const f=fixture();f.context.localStorage.setItem=()=>{throw Error('quota')};assert.equal(f.run('saveState()'),false);assert.equal(f.warning.hidden,false)});
test('likes isolated by account and old current-user likes migrated',()=>{const f=fixture({currentUser:{id:'mem-photo'},likedPosts:['post-1']});f.run('loadState()');assert.equal(f.run('currentLikes().length'),1);f.run("state.currentUser={id:'mem-acad'};syncCurrentUser()");assert.equal(f.run('currentLikes().length'),0)});
