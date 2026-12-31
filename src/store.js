"use strict";
// 기록의 모양, 저장, 합치기, 백업. 화면 코드는 여기 있는 함수로만 기록을 읽고 쓴다.
const KEY="moreum-self",VERSION=2,MAX={log:300,now:500,pics:1200,self:200};
const none=x=>x==="모름"||x==="넘김";
const eid=e=>e.id||e.d+"|"+JSON.stringify(e.ans);
const str=(x,n=4000)=>typeof x==="string"?x.slice(0,n):"";
const arr=x=>Array.isArray(x)?x:[];
const obj=x=>x&&typeof x==="object"&&!Array.isArray(x)?x:{};
const when=t=>typeof t==="string"&&!isNaN(new Date(t));

// 어디서 온 기록이든(옛 버전, 백업 파일, 서버) 같은 모양으로 맞추고, 모양이 틀린 것은 뺀다.
function normalize(raw){
  const d=obj(raw),out={v:VERSION};
  out.log=arr(d.log).map(obj).map(e=>{
    const x={d:str(e.d,40),ans:arr(e.ans).map(obj).filter(a=>typeof a.q==="string"&&typeof a.a==="string").map(a=>{const y={q:str(a.q),a:str(a.a)};if(a.why)y.why=str(a.why,200);if(a.lately===true)y.lately=true;return y}),
      obs:arr(e.obs).map(obj).filter(o=>typeof o.see==="string").map(o=>({see:str(o.see),from:str(o.from),ask:str(o.ask),alt:str(o.alt),mark:str(o.mark,20),...(o.note?{note:str(o.note)}:{})}))};
    if(e.id)x.id=str(e.id,60);if(Number.isFinite(e.at))x.at=e.at;if(Number.isFinite(e.u))x.u=e.u;if(e.story===true)x.story=true;
    const c=obj(e.ctx),k={};["who","busy"].forEach(n=>{if(typeof c[n]==="string")k[n]=str(c[n],40)});if(Object.keys(k).length)x.ctx=k;
    return x}).filter(e=>e.ans.length).slice(0,MAX.log);
  out.now=arr(d.now).map(obj).filter(r=>when(r.t)).map(r=>({t:r.t,v:arr(r.v).filter(x=>typeof x==="string").map(x=>str(x,60))})).filter(r=>r.v.length).slice(0,MAX.now);
  out.pics=arr(d.pics).map(obj).filter(x=>when(x.t)&&Object.hasOwn(PICS,x.id)&&[0,1,"both","none","unk"].includes(x.a)).map(x=>({t:x.t,r:Number(x.r)||0,id:x.id,a:x.a})).slice(0,MAX.pics);
  out.self=arr(d.self).map(obj).filter(x=>Number.isFinite(x.t)&&typeof x.v==="string").map(x=>({t:x.t,d:str(x.d,40),v:str(x.v,60)})).slice(0,MAX.self);
  out.noted=Object.fromEntries(Object.entries(obj(d.noted)).filter(([k,v])=>k!=="__proto__"&&typeof v==="string").map(([k,v])=>[str(k,60),str(v,20)]));
  ["seen","odd","gone"].forEach(k=>{out[k]=[...new Set(arr(d[k]).filter(x=>typeof x==="string"))].slice(0,3000)});
  const ty=obj(d.type);if(Number.isFinite(ty.t)&&/^[01]{20}$/.test(ty.a))out.type={t:ty.t,a:ty.a};
  if(d.sync===true)out.sync=true;
  return out;
}
const say=t=>{document.getElementById("warn").textContent=t};
let mem=normalize({}),timer=0;
function load(){
  let raw=null;try{raw=localStorage.getItem(KEY)}catch(e){return mem}
  if(raw===null)return mem;
  try{return normalize(JSON.parse(raw))}
  catch(e){try{localStorage.setItem(KEY+"-broken",raw);localStorage.removeItem(KEY)}catch(x){}say("저장된 기록이 깨져 있어서 읽지 못했어요. 깨진 것은 따로 남겨 두었어요. 백업이 있으면 불러올 수 있어요.");return mem=normalize({})}
}
function store(d){
  mem=normalize(d);if(mem.sync){clearTimeout(timer);timer=setTimeout(push,800)}
  try{localStorage.setItem(KEY,JSON.stringify(mem));say("")}
  catch(e){say("이 브라우저에 저장하지 못했어요. 창을 닫으면 이번 기록이 사라져요.")}
}
const has=d=>!!(d.log.length||d.now.length||d.pics.length||d.self.length||d.odd.length||d.type);

// 두 기기의 기록을 합친다. 한쪽에서 지운 것(gone)은 되살리지 않는다.
const goneKey={log:e=>"l|"+eid(e),now:r=>"n|"+r.t,pics:x=>"p|"+x.t+x.id};
function merge(a,b){
  a=normalize(a);b=normalize(b);
  const gone=[...new Set([...a.gone,...b.gone])],dead=new Set(gone);
  const both=(k,id,newer)=>{const m=new Map();[...b[k],...a[k]].forEach(e=>{const o=m.get(id(e));if(!o||!newer||(e.u||0)>=(o.u||0))m.set(id(e),e)});return [...m.values()].filter(e=>!goneKey[k]||!dead.has(goneKey[k](e)))};
  const late=(x,y)=>x.t<y.t?1:x.t>y.t?-1:0;
  return normalize({...a,gone,log:both("log",eid,true).sort((x,y)=>(y.at||0)-(x.at||0)),now:both("now",r=>r.t).sort(late),pics:both("pics",x=>x.t+x.id).sort(late),self:both("self",x=>x.d).sort(late),
    type:[a.type,b.type].filter(Boolean).sort((x,y)=>y.t-x.t)[0],noted:{...b.noted,...a.noted},seen:[...a.seen,...b.seen],odd:[...a.odd,...b.odd]});
}

// 하나씩 지우기와 되돌리기. 되돌릴 때는 새 이름표를 붙여서, 다른 기기의 "지움" 표시에 다시 지워지지 않게 한다.
function items(d){
  const rounds=new Map();d.pics.forEach(x=>{const k=x.r||x.t;if(!rounds.has(k))rounds.set(k,[]);rounds.get(k).push(x)});
  return [...d.log.map(e=>({kind:"log",at:e.at||0,day:e.d,list:[e],lines:e.ans.map(x=>x.q+" → "+x.a+(x.why?" ("+x.why+")":""))})),
    ...d.now.map(r=>({kind:"now",at:+new Date(r.t),list:[r],lines:["지금 보이는 것: "+r.v.join(", ")]})),
    ...[...rounds.values()].map(l=>({kind:"pics",at:+new Date(l[0].t),list:l,lines:["그림",...l.map(x=>"· "+picWord(x))]}))].sort((x,y)=>y.at-x.at);
}
const picWord=x=>typeof x.a==="number"?PICS[x.id][x.a][0]:PICS[x.id].map(y=>y[0]).join("/")+" "+({both:"둘 다",none:"둘 다 아니에요",unk:"모르겠어요"})[x.a];
function removeItem(it){const d=load(),ks=new Set(it.list.map(goneKey[it.kind]));d[it.kind]=d[it.kind].filter(e=>!ks.has(goneKey[it.kind](e)));d.gone=[...d.gone,...ks];store(d)}
function restoreItem(it){
  const d=load(),tick=t=>new Date(+new Date(t)+1).toISOString();
  const back=it.list.map(e=>it.kind==="log"?{...e,id:(e.id||"old")+"r"+Math.random().toString(36).slice(2,6)}:{...e,t:tick(e.t)});
  d[it.kind]=[...back,...d[it.kind]].sort((x,y)=>it.kind==="log"?(y.at||0)-(x.at||0):x.t<y.t?1:-1);store(d);
}

function backupText(){const {sync,...d}=load();return JSON.stringify({app:"moreum",saved:new Date().toISOString(),data:d})}
function readBackup(text){
  if(text.length>5e6)throw Error("파일이 너무 커요.");
  let j;try{j=JSON.parse(text)}catch(e){throw Error("이 사이트의 백업 파일이 아니에요.")}
  if(!j||j.app!=="moreum"||!j.data||!Array.isArray(j.data.log))throw Error("이 사이트의 백업 파일이 아니에요.");
  if(j.data.v>VERSION)throw Error("더 새로운 버전에서 만든 백업이라 읽을 수 없어요.");
  return normalize(j.data);
}
