"use strict";
// 이어보기: 앱과 웹을 열쇠 하나로 잇는다. 기록은 기기에서 잠근 뒤 보관함(커리큘럼 루틴 서버의 backend/vault.py)에 둔다.
// 내 컴퓨터에서 시험할 때는 옆에 띄운 서버(server/)를 쓴다.
const VAULT=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?"api/vault":"https://curriculum-routine-v3.vercel.app/api/v1/vault";
const serverOn=location.protocol.startsWith("http");
let remote=null,pushing=false,dirty=false;

async function push(){
  if(!remote||!load().sync)return;if(pushing){dirty=true;return}pushing=true;
  try{do{dirty=false;const {sync,...rest}=load();await remote.set(rest)}while(dirty&&load().sync)}
  catch(e){say("다른 기기와 잇는 저장을 하지 못했어요. 이 기기에는 남아 있어요.")}
  pushing=false;
}
async function stopSync(){
  if(!remote)return false;
  store({...load(),sync:false});clearTimeout(timer);
  try{while(pushing)await new Promise(r=>setTimeout(r,100));await remote.delete();dropKey();remote=null;return true}
  catch(e){store({...load(),sync:true});return false}
}
async function saveFile(name,text){
  if(phone){const b=new TextEncoder().encode(text);let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));phone.saveFile(name,name.endsWith("json")?"application/json":"text/plain",btoa(s));return true}
  const a=el("a");a.href=URL.createObjectURL(new Blob([text],{type:name.endsWith("json")?"application/json":"text/plain"}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return true;
}
async function saveImage(name,url){
  const b64=url.split(",")[1];
  if(phone){phone.saveFile(name,"image/png",b64);return true}
  const blob=new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],{type:"image/png"});
  const a=el("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return true;
}

// 열쇠는 기기에만 있고, 서버에는 잠근 글과 열쇠에서 만든 확인값만 간다.
const LOCK="moreum-key",ABC="ABCDEFGHJKMNPQRSTVWXYZ0123456789";
const getKey=()=>{try{return localStorage.getItem(LOCK)}catch(e){return null}};
const dropKey=()=>{try{localStorage.removeItem(LOCK)}catch(e){}};
const cleanKey=t=>t.toUpperCase().replace(/O/g,"0").replace(/[IL]/g,"1").replace(/U/g,"V").replace(/[^A-Z0-9]/g,"");
const newKey=()=>[...crypto.getRandomValues(new Uint8Array(28))].map(b=>ABC[b%32]).join("");
const prettyKey=k=>k.match(/.{1,4}/g).join("-");
const b64=u=>{let s="";new Uint8Array(u).forEach(b=>s+=String.fromCharCode(b));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function vault(key){
  const te=new TextEncoder(),base=await crypto.subtle.importKey("raw",te.encode(key),"HKDF",false,["deriveBits","deriveKey"]);
  const how=info=>({name:"HKDF",hash:"SHA-256",salt:te.encode("moreum-v1"),info:te.encode(info)});
  const token=[...new Uint8Array(await crypto.subtle.deriveBits(how("token"),base,256))].map(b=>b.toString(16).padStart(2,"0")).join("");
  const aes=await crypto.subtle.deriveKey(how("lock"),base,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  let rev=0;
  const call=async(method,body)=>fetch(VAULT,{method,cache:"no-store",headers:{Authorization:"Bearer "+token,...(body?{"Content-Type":"application/json"}:{})},body:body&&JSON.stringify(body)});
  // 잠그기 전에 줄인다. 줄인 것은 0x1f(gzip)로, 그대로인 것은 {로 시작한다.
  const pipe=async(u,by)=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(by)).arrayBuffer());
  const lock=async d=>{let u=te.encode(JSON.stringify(d));if(window.CompressionStream)u=await pipe(u,new CompressionStream("gzip"));const iv=crypto.getRandomValues(new Uint8Array(12));return b64(iv)+"."+b64(await crypto.subtle.encrypt({name:"AES-GCM",iv},aes,u))};
  const open=async t=>{const [iv,c]=t.split(".");let u=new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(iv)},aes,unb64(c)));if(u[0]===0x1f)u=await pipe(u,new DecompressionStream("gzip"));return JSON.parse(new TextDecoder().decode(u))};
  const v={
    async create(d){const r=await call("POST",{blob:await lock(d)});if(!r.ok)throw Error(r.status);rev=(await r.json()).rev},
    async get(){const r=await call("GET");if(r.status===404)return null;if(!r.ok)throw Error(r.status);const j=await r.json(),d=await open(j.blob);rev=j.rev;return d},
    async set(d){
      for(let i=0;i<4;i++){
        const r=await call("PUT",{blob:await lock(d),base:rev});
        if(r.ok){rev=(await r.json()).rev;return}
        if(r.status===404){store({...load(),sync:false});dropKey();remote=null;say("다른 기기에서 앱과 웹 잇기를 껐어요. 이 기기의 기록은 남아 있어요.");return}
        if(r.status!==409)throw Error(r.status);
        const other=await v.get();if(!other)continue;
        const m=merge(load(),other);store({...m,sync:true});const {sync,...rest}=load();d=rest;   // 다른 기기가 먼저 저장했으면 합쳐서 다시
      }
      throw Error("busy");
    },
    async delete(){const r=await call("DELETE");if(!r.ok&&r.status!==404)throw Error(r.status)}
  };
  return v;
}
// 켜져 있으면 다른 기기에서 바뀐 것을 받아 합친다. 인터넷이 없으면 다음에 다시 한다.
let linking=false;
async function connectServer(){
  const key=getKey();if(!serverOn||linking||pushing||!key||!load().sync)return;
  linking=true;
  try{
    const v=await vault(key),d=await v.get();
    if(!d){store({...load(),sync:false});dropKey();remote=null;return}
    const had=JSON.stringify(load());remote=v;const m={...merge(load(),d),sync:true};
    if(JSON.stringify(normalize(m))!==had){store(m);if(atHome)home()}else if(JSON.stringify(normalize({...d,sync:true}))!==had)push();
  }finally{linking=false}
}

function syncScreen(){
  const on=load().sync,off=el("h2","지금은 쓸 수 없어요."),back=btn("돌아가기",pastScreen,"main");
  if(on&&getKey())return show(el("h2","앱과 웹 잇기가 켜져 있어요."),...(remote?[]:[el("p","지금은 인터넷에 연결되지 않았어요. 이 기기에 남겨 두었다가 연결되면 이어요.","sub")]),...keyParts(getKey()),btn("그대로 두기",pastScreen,"main"),
    btn("끄고 서버의 기록 지우기",async()=>{if(await stopSync())pastScreen();else show(el("h2","끄지 못했어요."),el("p","잠시 뒤 다시 해주세요."),back)}));
  if(!serverOn||!(window.crypto&&crypto.subtle))return show(off,el("p","서버에 연결되지 않았어요. 기록은 이 기기에 남아 있어요. '꺼내기와 백업'으로 옮길 수도 있어요."),back);
  const msg=el("p","","sub");msg.setAttribute("role","status");
  const inp=el("textarea");inp.style.minHeight="64px";inp.setAttribute("aria-label","열쇠 넣기");inp.placeholder="다른 기기에서 만든 열쇠";
  show(el("h2","앱과 웹을 이을까요?"),el("p","이름도 이메일도 필요 없어요. 대신 열쇠를 하나 만들어요. 기록은 이 기기에서 잠근 뒤 서버에 보내서, 서버를 운영하는 사람도 읽을 수 없어요."),
    btn("열쇠 만들고 켜기",async()=>{const k=newKey();try{const v=await vault(k),{sync,...d}=load();await v.create(d);localStorage.setItem(LOCK,k);remote=v;store({...load(),sync:true});syncScreen()}catch(e){msg.textContent=e.message==="429"?"너무 여러 번 만들었어요. 한 시간 뒤에 다시 해주세요.":"켜지 못했어요. 기록은 이 기기에 그대로 있어요."}},"main"),
    el("p","이미 열쇠가 있다면","sub"),inp,btn("이 열쇠로 잇기",async()=>{const k=cleanKey(inp.value);if(k.length!==28)return void(msg.textContent="열쇠는 28글자예요. 다시 확인해 주세요.");
      try{const v=await vault(k),d=await v.get();if(!d)return void(msg.textContent="그 열쇠로 저장된 기록이 없어요.");localStorage.setItem(LOCK,k);remote=v;store({...merge(load(),d),sync:true});pastScreen()}catch(e){msg.textContent="이어보지 못했어요. 잠시 뒤 다시 해주세요."}}),msg,btn("안 켤게요",pastScreen));
}
function keyParts(k){
  const t=el("textarea");t.readOnly=true;t.value=prettyKey(k||"");t.style.minHeight="64px";t.setAttribute("aria-label","내 열쇠");
  return [el("p","다른 폰의 앱이나 웹(moreum.vercel.app)에서 이 열쇠를 넣으면 이어져요."),t,el("p","열쇠를 잃어버리면 서버의 기록은 누구도 다시 열 수 없어요. 다른 사람에게 보여주지 마세요.","sub")];
}
