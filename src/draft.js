"use strict";
// 하다 만 것. 누를 때마다 이 기기에만 적어 두고, 뒤로 가거나 새로고침해도 이어갈 수 있게 한다.
const DRAFT="moreum-draft";let draftMem=null;
function saveDraft(x){draftMem={at:Date.now(),...x};try{localStorage.setItem(DRAFT,JSON.stringify(draftMem))}catch(e){}}
function clearDraft(){draftMem=null;try{localStorage.removeItem(DRAFT)}catch(e){}}
function readDraft(){
  let x=draftMem;try{const raw=localStorage.getItem(DRAFT);if(raw)x=JSON.parse(raw)}catch(e){}
  x=obj(x);const texts=l=>Array.isArray(l)&&l.every(v=>typeof v==="string");
  if(!Number.isFinite(x.at))return null;
  const place=Number.isInteger(x.k)&&x.k>=0&&Array.isArray(x.keys);
  if(x.kind==="q"&&Array.isArray(x.steps)&&x.steps.every(s=>s&&typeof s.q==="string"&&(s.t==="w"||texts(s.o)))&&Array.isArray(x.ans)&&Array.isArray(x.marks)&&Number.isInteger(x.n)&&x.n>=0&&(x.ans.length||x.text))return x;
  if(x.kind==="p"&&place&&x.keys.every(k=>Object.hasOwn(PICS,k))&&Array.isArray(x.got)&&x.got.length)return x;
  if(x.kind==="n"&&place&&x.keys.every(k=>Object.hasOwn(NOW,k))&&texts(x.got)&&x.got.length)return x;
  if(x.kind==="s"&&texts(x.vals)&&x.vals.length===STORY.length&&x.vals.some(v=>v.trim()))return x;
  return null;
}
// 하다 만 것을 기록으로 옮긴다. 새로 시작할 때도 불러서, 앞의 것이 덮여 사라지지 않게 한다.
function commitDraft(){
  const x=readDraft();clearDraft();if(!x)return;
  const d=load(),head={id:x.at+"-"+Math.random().toString(36).slice(2,7),at:x.at,d:new Date(x.at).toLocaleDateString("ko-KR"),obs:[]};
  if(x.kind==="q"){const a=[...x.ans];if(x.text&&x.text.trim()&&x.steps[x.n])a.push({q:x.steps[x.n].q,a:x.text.trim()});if(a.length)d.log.unshift({...head,ans:a})}
  if(x.kind==="s")d.log.unshift({...head,story:true,ans:STORY.map(([q],i)=>({q,a:x.vals[i].trim()||"모름"}))});
  if(x.kind==="p")d.pics=[...x.got,...d.pics];
  if(x.kind==="n")d.now=[{t:new Date(x.at).toISOString(),v:x.got},...d.now];
  store(d);
}
function resumeDraft(){
  const x=readDraft();if(!x)return home();
  if(x.kind==="q"){steps=x.steps;n=x.n;ans=x.ans;marks=x.marks;step(x.text)}
  if(x.kind==="p")pictures(x);
  if(x.kind==="n")now(x);
  if(x.kind==="s")story(x.vals);
}
function draftParts(){
  if(!readDraft())return [];
  const a=el("article");a.append(el("p","하다 만 것이 있어요."),btn("이어서 하기",resumeDraft),btn("여기까지 남기기",()=>{commitDraft();home()}),btn("지우기",()=>{clearDraft();home()}));return [a];
}
