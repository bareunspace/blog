// Homepage "straight to Naver" test: off = unchanged, on = stable groups, preview, guide links, storage fallback.
const {readFileSync}=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const load=f=>readFileSync(f,'utf8');
const current=load(path.join(__dirname,'booking-attribution.js'));
const NAVER='https://booking.naver.com/booking/10/bizes/1663159/items/7861240';
const O='https://bareunjari.com';
function run({src=current,pathname='/',search='',percent=null,saved,blocked=false,random=0.1,cta='hero_primary',href='/booking/',metaUrl=NAVER,inMenu=false}={}){
  const events=[],timers=[],notes=[],local=new Map(saved?[['bareunjari_home_booking_route',saved]]:[]),ses=new Map();
  const attrs={href,'data-cta':cta},handlers={};
  const link={getAttribute:k=>attrs[k]||null,setAttribute:(k,v)=>attrs[k]=v,removeAttribute:k=>delete attrs[k],addEventListener:(k,f)=>handlers[k]=f,textContent:'예약하기',closest:q=>inMenu&&q==='#primaryNav'?{}:null,get href(){return new URL(attrs.href,O).href}};
  const store=m=>({getItem:k=>{if(blocked)throw Error();return m.has(k)?m.get(k):null},setItem:(k,v)=>{if(blocked)throw Error();m.set(k,v)},removeItem:k=>m.delete(k)});
  const window={location:{origin:O,pathname,search,href:O+pathname+search},sessionStorage:store(ses),localStorage:store(local),setTimeout:f=>timers.push(f),gtag:(t,name,p)=>events.push({name,p})};
  const document={body:{getAttribute:()=>''},referrer:'',createElement:()=>({}),
    querySelector:q=>q.startsWith('meta[name="home-booking-route"')?({getAttribute:k=>k==='content'?String(percent===null?0:percent):metaUrl}):q.includes('hero-btns')||q.includes('extra-time')?{parentNode:{insertBefore:n=>notes.push(n)},nextSibling:null}:null,
    querySelectorAll:()=>[link],addEventListener:(n,f)=>f()};
  const math=Object.create(Math);math.random=()=>random;
  vm.runInNewContext(src,{window,document,URL,URLSearchParams,Math:math});
  const shown=attrs.href;
  handlers.click&&handlers.click({type:'click',button:0,preventDefault(){}});timers.forEach(f=>f());
  return {events:JSON.parse(JSON.stringify(events)),names:events.map(e=>e.name),shown,went:window.location.href,notes,local};
}
// Off: nothing new happens.
let off=run();assert.deepEqual(off.names,['booking_intent']);assert.ok(off.shown.startsWith('/booking/?'));assert.ok(!off.shown.includes('route='));assert.equal(off.notes.length,0);assert.equal(off.local.size,0);assert.ok(!('booking_route' in off.events[0].p));
if(process.env.PREVIOUS_SCRIPT){const old=load(process.env.PREVIOUS_SCRIPT);for(const o of [{},{cta:'price_study_3h',href:NAVER},{pathname:'/posts/a/'},{pathname:'/booking/',search:'?source=%2F&cta=x',href:'https://m.place.naver.com/place/2041312316/ticket'},{pathname:'/admin/'},{blocked:true}]){const a=run({...o,src:old}),b=run(o);assert.deepEqual([b.events,b.shown,b.went,b.notes.length],[a.events,a.shown,a.went,0]);}}
// On, direct group.
let d=run({percent:50,random:0.1,cta:'price_study_3h',href:NAVER});
assert.deepEqual(d.names,['home_booking_route_view','booking_intent','naver_booking_click']);assert.equal(d.shown,NAVER);assert.equal(d.went,NAVER);assert.equal(d.notes.length,2);assert.equal(d.local.get('bareunjari_home_booking_route'),'direct');
let q=new URL(d.events[2].p.page_location).searchParams;assert.equal(q.get('source'),'/');assert.equal(q.get('cta'),'price_study_3h');assert.equal(q.get('route'),'direct');
// On, current-path group.
let b=run({percent:50,random:0.9});assert.deepEqual(b.names,['home_booking_route_view','booking_intent']);assert.ok(b.went.startsWith('/booking/?')&&b.went.endsWith('&route=booking'));assert.equal(b.notes.length,0);
// Groups stick; guide links keep the guide; other pages and blocked storage keep the current path.
assert.equal(run({percent:50,saved:'booking',random:0.1}).events[0].p.booking_route,'booking');
assert.equal(run({percent:50,saved:'direct',random:0.9}).went,NAVER);
assert.ok(run({percent:50,saved:'direct',cta:'home_contact_booking'}).went.includes('route=direct'));
assert.ok(run({percent:50,saved:'direct',inMenu:true}).went.startsWith('/booking/'));
assert.ok(run({percent:50,saved:'direct',pathname:'/posts/a/'}).went.startsWith('/booking/'));
assert.deepEqual(run({percent:50,blocked:true}).names,['booking_intent']);
for(const p of [0,-1,'x',101])assert.deepEqual(run({percent:p}).names,['booking_intent']);
// Turning it off returns everyone, including saved direct visitors.
assert.ok(run({saved:'direct'}).went.startsWith('/booking/'));
// Preview works while off and saves nothing.
let p=run({search:'?booking_route=direct'});assert.equal(p.went,NAVER);assert.equal(p.local.size,0);assert.equal(p.events[0].p.booking_route,'direct_preview');
// A missing or unexpected destination keeps the current path.
for(const u of ['','https://example.com/'])assert.deepEqual(run({percent:50,metaUrl:u,saved:'direct'}).names,['booking_intent']);
// The group reaches the final Naver click made on /booking/, and is absent without a route.
const TICKET='https://m.place.naver.com/place/2041312316/ticket';
for(const r of ['booking','direct'])assert.equal(run({pathname:'/booking/',search:'?source=%2F&route='+r,href:TICKET}).events[0].p.booking_route,r);
for(const s of ['?source=%2F','?route=zzz'])assert.ok(!('booking_route' in run({pathname:'/booking/',search:s,href:TICKET}).events[0].p));
console.log('PASS: home direct route off/on/preview');
