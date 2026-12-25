"use strict";
// 안드로이드 앱(android/)에서만 쓰는 부분. 웹에서는 phone이 null이라 아무 일도 하지 않는다.
const phone=window.MoreumApp||null;
const ymd=t=>{const d=new Date(t),p=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())};
// 하루에 하나, 가볍고 부담 없는 묶음에서만. 날짜로 정해져서 위젯과 화면이 같은 질문을 본다.
const DAILY=Q.filter(q=>["지금 여기","몸","감각","더 끌리는 쪽","바깥","손으로","쉬는 법"].includes(q[2])&&q[1].length<=3);
const dailyOf=day=>{const n=Math.round(Date.parse(day+"T00:00:00Z")/864e5);return DAILY[(n*37)%DAILY.length]};
function tellPhone(){
  if(!phone)return;
  const next={},t=new Date();t.setHours(12,0,0,0);
  for(let i=0;i<40;i++){const k=ymd(+t+i*864e5),q=dailyOf(k);next[k]=[q[0],...q[1]]}
  const last=load().log.find(e=>e.at);
  phone.sync(JSON.stringify({next,done:last&&ymd(last.at)===ymd(Date.now())?ymd(Date.now()):""}));
}
// 위젯에서 누른 답: /?day=2026-12-25&a=1 (9는 모름)
function fromWidget(){
  const u=new URLSearchParams(location.search),day=u.get("day"),i=Number(u.get("a"));
  if(!phone||!/^\d{4}-\d\d-\d\d$/.test(day||""))return;
  window.history.replaceState(null,"","/");
  if(day!==ymd(Date.now()))return;
  const q=dailyOf(day),a=i===9?"모름":q[1][i];
  if(!a)return;
  const d=load();if(!d.log.some(e=>e.at&&ymd(e.at)===day&&e.ans.length===1&&e.ans[0].q===q[0])){d.log.unshift({...stamp(),d:new Date().toLocaleDateString("ko-KR"),ans:[{q:q[0],a}],obs:[]});store(d)}
  resultNow();
}
function phoneScreen(){
  let r={};try{r=JSON.parse(phone.reminder())}catch(e){}
  const two=n=>String(n).padStart(2,"0"),sw=(t,d,on,f)=>{const b=tile(t,d+" · "+(on?"켜짐":"꺼짐"),f);b.setAttribute("role","switch");b.setAttribute("aria-checked",on);b.setAttribute("aria-pressed",on);return b};
  const msg=el("p",r.blocked?"휴대폰 설정에서 이 앱의 알림이 꺼져 있어요. 설정에서 허용한 뒤 다시 켜 주세요.":"","sub");msg.setAttribute("role","status");
  const time=el("input");time.type="time";time.value=two(r.hour)+":"+two(r.minute);time.required=true;time.setAttribute("aria-label","알림 시각");time.className="time";
  time.onchange=()=>{const [h,m]=time.value.split(":").map(Number);if(Number.isInteger(h)&&Number.isInteger(m))phone.setReminder(true,h,m)};
  show(el("h2","앱 설정"),sw("앱 잠그기","휴대폰의 지문이나 비밀번호로 열어요",phone.locked(),()=>{phone.lock(!phone.locked());phoneScreen()}),
    sw("하루 한 번 질문 알림","답을 이미 남긴 날에는 오지 않아요",r.on,()=>phone.setReminder(!r.on,r.hour,r.minute)),...(r.on?[time]:[]),msg,
    btn("홈 화면에 오늘의 질문 놓기",()=>{if(!phone.addWidget())msg.textContent="홈 화면을 길게 누르고 위젯 목록에서 모름도 괜찮아를 골라 주세요."}),btn("처음으로",home,"main"));
  onPhoneScreen=true;
}
let onPhoneScreen=false;
if(phone){
  document.documentElement.dataset.theme=phone.dark()?"dark":"light";
  const show0=show,home0=home,store0=store;
  show=(...a)=>{onPhoneScreen=false;show0(...a);phone.canBack(true)};
  home=()=>{home0();view.querySelector("details").after(btn("앱 설정",phoneScreen,"text"));phone.canBack(false)};
  store=d=>{store0(d);tellPhone()};
  window.addEventListener("moreum:back",()=>{if(!atHome)home()});
  window.addEventListener("moreum:reminder",()=>{if(onPhoneScreen)phoneScreen()});
  window.addEventListener("focus",()=>{tellPhone();if(onPhoneScreen)phoneScreen()});
  document.querySelector("footer").firstChild.textContent="기록은 이 휴대폰에만 있어요. '지난 기록'의 '앱과 웹 잇기'를 켰을 때만 잠가서 보내요. 켜지 않았다면 폰을 바꾸기 전에 백업을 받아 주세요.";
}
