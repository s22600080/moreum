"use strict";
// 화면과 흐름
const view=document.getElementById("view");let steps=[],n=0,ans=[];
function el(t,x,c){const e=document.createElement(t);if(x)e.textContent=x;if(c)e.className=c;return e}
function grid(l){const g=el("div","","opts"+(l.length>2&&l.every(b=>b.textContent.length<=9)?" two":""));g.append(...l);return g}
function two(l){const g=grid(l);g.className="opts two small";return g}
// 화면이 바뀐 직후 같은 자리를 또 누른 것은 두 번 누르기다. 못 본 다음 질문에 답이 남지 않게 버린다. 글쇠로 누른 것(detail 0)은 그대로 받는다.
let shownAt=-1e9,spot=[0,0];const DOUBLE=300;
function btn(x,f,c){const b=el("button",x,c);b.type="button";b.onclick=e=>{const p=[e.clientX,e.clientY],twice=e.detail&&performance.now()-shownAt<DOUBLE&&Math.hypot(p[0]-spot[0],p[1]-spot[1])<30;if(e.detail)spot=p;if(!twice)f(e)};return b}
let atHome=true;
// 뒤로 가기를 누르면 갈 곳. 화면을 그릴 때마다 처음 화면으로 돌아가고, 필요한 화면만 through로 바꾼다.
let backTo=null;
const through=f=>{backTo=f};
function show(...a){backTo=home;if(atHome)try{if(!window.history.state?.moreum)window.history.pushState({moreum:1},"")}catch(e){}atHome=false;shownAt=performance.now();view.className="";view.replaceChildren(...a);const h=view.querySelector("h2");if(h&&shown){h.tabIndex=-1;h.focus({preventScroll:true});scrollTo(0,0)}shown=true}
let shown=false;
const some=(a,k)=>a.map(v=>[Math.random(),v]).sort((x,y)=>x[0]-y[0]).slice(0,k).map(x=>x[1]);
function now(old){
  if(!old)commitDraft();
  const keys=old?old.keys:Object.keys(NOW),got=old?old.got:[];let k=old?old.k:0;
  const save=()=>{clearDraft();if(!got.length)return home();const d=load();d.now=[{t:new Date().toISOString(),v:got},...(d.now||[])].slice(0,500);store(d);nowSeen()};
  const ask=()=>{if(k>=keys.length)return save();if(got.length)saveDraft({kind:"n",keys,k,got});const g=keys[k],next=v=>{if(v)got.push(v);k++;ask()};
    const r=el("div","","row");r.append(btn("넘기기",()=>next(),"text"),btn("그만",save,"text"));
    show(el("p",(k+1)+" / "+keys.length+" · 언제든 그만해도 남아요","sub"),el("h2",NOW[g][0]),grid(NOW[g][1].map(o=>btn(o,()=>next(o)))),r)};
  ask();
}
function nowSeen(){
  const l=load().now||[],c=Object.create(null);l.forEach(r=>r.v.forEach(x=>c[x]=(c[x]||0)+1));
  const a=[el("h2","남겼어요."),el("p","지금까지 "+l.length+"번 남겼어요.")];
  const top=Object.entries(c).filter(x=>x[1]>1).sort((x,y)=>y[1]-x[1]).slice(0,5);
  if(l.length>=3&&top.length)a.push(el("p","자주 남긴 것","sub"),...top.map(([x,k])=>{const e=el("article");e.append(el("p",x+" · "+k+"번"));return e}),el("p","눌러서 남긴 것을 센 것뿐이에요. 좋아하는 것이나 성격을 뜻하지는 않아요.","sub"));
  else a.push(el("p","몇 번 쌓이면 자주 남긴 것이 보여요. 매일 하지 않아도 돼요.","sub"));
  a.push(btn("처음으로",home,"main"));show(...a);
}
const stamp=()=>({id:Date.now()+"-"+Math.random().toString(36).slice(2,7),at:Date.now()});
function art(body){const d=el("div");d.innerHTML=`<svg viewBox="0 0 120 90" aria-hidden="true">${R(0,0,120,90,BG)}${body}</svg>`;return d.firstChild}
function pic(id,i,f){const [name,body]=PICS[id][i],b=f?btn("",f,"pic"):el("div","","pic still");b.append(art(body),el("span",name));return b}
function pictures(old){
  if(!old)commitDraft();
  const seenP=(load().pics||[]).map(x=>x.id),keys=old?old.keys:some(Object.keys(PICS),24).sort((a,b)=>seenP.filter(x=>x===a).length-seenP.filter(x=>x===b).length).slice(0,12),round=old?old.round:Date.now(),got=old?old.got:[];let k=old?old.k:0;
  const end=()=>{clearDraft();if(got.length){const d=load();d.pics=[...got,...(d.pics||[])].slice(0,MAX.pics);store(d)}picEnd(got)};
  const ask=()=>{if(k>=keys.length)return end();if(got.length)saveDraft({kind:"p",keys,k,got,round});const id=keys[k],next=a=>{if(a!==null)got.push({t:new Date().toISOString(),r:round,id,a});k++;ask()};
    const g=el("div","","pics");some([0,1],2).forEach(i=>g.append(pic(id,i,()=>next(i))));
    const r=el("div","","row");r.append(btn("그만",got.length?end:home,"text"));const eq=grid([btn("둘 다",()=>next("both")),btn("둘 다 아니에요",()=>next("none")),btn("모르겠어요",()=>next("unk"))]);
    show(el("p",(k+1)+" / "+keys.length+" · 언제든 그만해도 남아요","sub"),el("h2","눈이 가는 쪽"),g,eq,r);
    if(k)through(()=>{k--;if(got.length&&got[got.length-1].id===keys[k])got.pop();ask()})};
  ask();
}
function picEnd(got){
  const g=el("div","","pics");got.filter(x=>typeof x.a==="number").forEach(x=>g.append(pic(x.id,x.a)));
  // 전에도 같은 그림을 골랐으면 알려 준다. 센 것뿐이고 뜻을 붙이지 않는다.
  const all=load().pics||[],again=got.filter(x=>typeof x.a==="number").map(x=>[picWord(x),all.filter(y=>y.id===x.id&&y.a===x.a).length,all.filter(y=>y.id===x.id&&y.a!==x.a&&y.a!=="unk").length]).filter(x=>x[1]>1).sort((x,y)=>y[1]-x[1]).slice(0,4);
  show(el("h2","오늘 눌러 본 것"),typeTile(),g.children.length?g:el("p","이번에는 고른 그림이 없어요. 그것도 괜찮아요."),
    ...(again.length?[el("p","전에도 눈이 간 것","sub"),...again.map(([w,k,o])=>{const a=el("article");a.append(el("p",w+" · 지금까지 "+k+"번"+(o?" (다른 쪽은 "+o+"번)":"")));return a}),el("p","누른 횟수예요. 성격을 뜻하지는 않아요.","sub")]:[el("p","몇 번 더 하면 자주 눈이 가는 그림이 보여요.","sub")]),btn("한 번 더",()=>pictures(),"main"),btn("처음으로",home));
}
function tile(t,d,f){const b=btn("",f,"tile");b.append(el("strong",t),el("span",d));return b}
// Decorative SVGs are local, non-focusable, and never carry user content.
function uiIcon(name){
  const paths={book:'<path d="M4 5.5C8 4 11 5 12 6c1-1 4-2 8-.5V19c-4-1.5-7-.5-8 .5-1-1-4-2-8-.5Z"/><path d="M12 6v13.5"/>',leaf:'<path d="M19 4c-9-1-15 3-14 9 1 5 8 7 12 2 2-3 2-7 2-11Z"/><path d="M5 21 15 9M8 17v-5m3 2h5"/>',picture:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="8" r="2"/><path d="m3 17 5-5 4 4 4-6 5 7"/>',arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',history:'<path d="M5 7a8 8 0 1 1-1 8M3 3v5h5m4-1v5l3 2"/>'};
  const box=el("div");box.innerHTML='<svg class="action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+paths[name]+'</svg>';return box.firstChild;
}
function stationery(){
  const box=el("div");box.innerHTML='<svg class="stationery" viewBox="0 0 170 180" fill="none" aria-hidden="true" focusable="false"><g transform="rotate(-9 75 90)" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"><rect x="29" y="28" width="99" height="132" rx="5" fill="currentColor"/><rect x="24" y="22" width="99" height="132" rx="5" fill="var(--soft)"/><path d="M44 23v130" stroke="var(--terra)"/><path d="M56 61h49M56 78h42M56 95h49M56 112h31"/><path d="M91 23v29l9-6 9 6V23" fill="var(--terra)"/><path d="M30 36h-12m12 20h-12m12 20h-12m12 20h-12m12 20h-12m12 20h-12" stroke-linecap="round"/></g><g transform="rotate(10 126 128)"><circle cx="126" cy="128" r="30" fill="var(--sage)" stroke="currentColor" stroke-width="2.5"/><circle cx="126" cy="128" r="23" stroke="var(--mint-ink)" stroke-width="1.5" stroke-dasharray="2 3"/><path d="m113 128 9 9 17-19" stroke="var(--mint-ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g><path d="M142 26h12m-6-6v12M9 153h8m-4-4v8" stroke="var(--terra)" stroke-width="2.5" stroke-linecap="round"/></svg>';return box.firstChild;
}
function home(){
  const d=load(),k=aboutCount(d),more=el("details"),g=el("div","","tiles");
  g.append(tile("질문에 답하기","여러 가지 17개",()=>start(false)),tile("멍할 때","지금 몸과 주변만",()=>start(true)),tile("지금 보이는 것","몸과 주변 누르기",()=>now()),tile("해보기","작은 것 하나",experiment),tile("몇 줄 적기","기억, 지금, 곧 할 일",()=>story()));
  more.append(el("summary","다른 방법"),g,btn("만든 이유",basis,"text"));
  const welcome=el("div","","welcome"),copy=el("div","","welcome-copy");
  copy.append(el("p","나를 알아가는 작은 기록","eyebrow"),el("h2","몰라도 괜찮아요."),el("p","고르다 보면 나에 대한 문장이 하나씩 생겨요.","sub"));welcome.append(copy,stationery());
  const go=btn("",startAbout,"main hero"),arrow=uiIcon("arrow");arrow.setAttribute("class","action-arrow");go.append(uiIcon("book"),el("strong",k?"질문 "+ABOUT_N+"개 더 하기":"나 알아보기"),el("span",k?"빈칸부터 채워요":"고르기만 하는 질문 "+ABOUT_N+"개. 2분쯤 걸려요"),arrow);
  const pics=btn("",()=>pictures(),"big");pics.append(uiIcon("picture"),el("strong","그림 보고 누르기"),el("span","질문도 싫은 날에"));
  const liked=btn("",startLikes,"big");liked.append(uiIcon("leaf"),el("strong","내가 뭘 좋아하는지 찾기"),el("span","질문 "+LIKE_N+"개. 바로 해 볼 것도 하나 나와요"));
  for(const [button,index] of [[liked,"01"],[pics,"02"]]){const tag=el("span",index,"action-index");tag.setAttribute("aria-hidden","true");button.append(tag)}
  const records=btn("지난 기록",pastScreen,"home-records");records.append(uiIcon("history"));
  show(welcome,...draftParts(),...(k?[btn("나 설명서 보기 · 문장 "+k+"개",()=>aboutScreen(),"big home-saved")]:[]),go,liked,pics,typeTile(),records,more,btn("병원에 가 볼 때인가요?",helpCheck,"text home-help"));
  view.className="home";atHome=true;
}
function helpCheck(){
  const sel=new Set(),bs=SIGNS.map(x=>{const b=btn(x,()=>{sel.has(x)?sel.delete(x):sel.add(x);b.setAttribute("aria-pressed",sel.has(x))});b.setAttribute("aria-pressed","false");return b});
  const done=()=>{
    if(sel.has(SIGNS[8]))return show(el("h2","지금 도움을 받아 주세요."),crisis(),el("p","가까운 사람에게 곁에 있어 달라고 해주세요."),el("p","기간이 2주가 안 됐어도 마찬가지예요."),btn("처음으로",home,"main"));
    show(el("h2",sel.size?"2주 넘게 이어졌다면 진료를 받아보는 게 좋아요.":"고른 것이 없어요."),
      el("p",sel.size?"정신건강의학과나 가까운 정신건강복지센터에 말해 주세요. 이미 다니는 곳이 있으면 다음 진료를 기다리지 말고 연락해도 돼요.":"괜찮다는 뜻은 아니에요. 여기 없는 이유로도 힘들면 가도 돼요."),
      el("p","이 결과는 저장하지 않아요. 진단이 아니에요.","sub"),btn("처음으로",home,"main"));
  };
  const a=el("a","이 목록의 출처 (미국 국립정신건강연구소, 영어)");a.href="https://www.nimh.nih.gov/health/publications/my-mental-health-do-i-need-help";
  show(el("h2","지난 2주 동안 심했던 것이 있나요?"),el("p","해당하는 것을 모두 눌러요. 안 눌러도 돼요.","sub"),grid(bs),btn("다 골랐어요",done,"main"),a,btn("처음으로",home,"text"));
}
function knowParts(said){
  const l=load().self||[];
  const r=grid(KNOW.map(v=>btn(v,()=>{const d=load(),day=new Date().toLocaleDateString("ko-KR");d.self=[{t:Date.now(),d:day,v},...(d.self||[]).filter(x=>x.d!==day)].slice(0,200);store(d);pastScreen(true)})));
  return [...(said?[el("p","남겼어요. 아래에 있어요.","sub")]:[]),el("p","전과 비교하면, 나를 어떻게 느껴요? (2주에 한 번쯤이면 돼요)","sub"),r,...l.slice(0,6).map(x=>{const a=el("article");a.append(el("p",x.d+" · "+x.v));return a})];
}
function basis(){
  const items=[["남과 비교하지 않아요","대학 신입생 연구에서, 온라인에서 남과 자주 비교하는 것은 내가 누구인지 흐릿한 느낌과 관련이 있었어요. 그래서 점수와 순위가 없어요.","https://pmc.ncbi.nlm.nih.gov/articles/PMC12292234"],
  ["효과가 있다고 말하지 않아요","이 사이트가 도움이 되는지는 아직 확인하지 못했어요. 비슷한 활동을 시험한 학생 논문 하나에서는 다른 활동보다 낫지 않았어요.","https://studenttheses.uu.nl/handle/20.500.12932/49853"],
  ["불편하면 멈춰요","기분을 기록하다가 오히려 힘들어진 사람도 있었어요. 그래서 답한 뒤에 지금 어떤지 물어요.","https://mental.jmir.org/2025/1/e79500/PDF"],
  ["힘든 옛일은 묻지 않아요","혼자 쓸 때 힘든 기억이 올라오면 바로 도와줄 사람이 없어요. 그래서 묻지 않기로 정했어요."]];
  show(el("h2","왜 이렇게 만들었나요"),...items.map(([t,x,u])=>{const a=el("article"),l=el("a","자세한 글 (영어일 수 있어요)");a.append(el("p",t),el("p",x,"sub"));if(u){l.href=u;l.target="_blank";l.rel="noopener";a.append(l)}return a}),btn("처음으로",home,"main"));
}
function start(foggy){
  commitDraft();
  const d=load(),seen=new Set(d.seen||[]),odd=new Set(d.odd||[]);
  const pick=(l,k)=>(l=l.filter(q=>!odd.has(q[0])),[...some(l.filter(q=>!seen.has(q[0])),k),...some(l.filter(q=>seen.has(q[0])),k)].slice(0,k));
  const c=q=>({t:"c",q:q[0],o:q[1]});
  if(foggy)steps=pick(Q.filter(q=>q[2]==="지금 여기"||q[2]==="몸"),5).map(c);
  else{const groups=some(Object.keys(G).filter(g=>g!=="지금 여기"),14);
    steps=groups.map(g=>c(pick(Q.filter(q=>q[2]===g),1)[0]));
    const w=some(WRITE,2);steps.splice(3,0,{t:"w",q:w[0]});steps.push({t:"n",q:"지금 나에게 필요해 보이는 것을 두 개까지 골라요",o:NEED},{t:"w",q:w[1]})}
  n=0;ans=[];marks=[];step();
}
let marks=[];
// 이전으로 돌아가면 전에 고른 답을 표시해 준다
let was=null;
function goBack(){if(!marks.length)return home();const at=marks.pop();was=ans.length>at?ans[ans.length-1]:null;ans.length=at;n--;step()}
function next(q,a,why,extra,lately){was=null;marks.push(ans.length);if(extra)ans.push(extra);const x=why?{q,a,why}:{q,a};if(lately)x.lately=true;ans.push(x);n++;step()}
function stuck(s){
  const no=why=>next(s.q,"모름",why);
  show(el("h2","괜찮아요."),el("p","가까운 게 있으면 누르고, 없으면 그냥 넘겨요.","sub"),
    two([btn("해본 적이 없어요",()=>tryIt(s)),btn("다 비슷해요",()=>no("다 비슷함")),btn("다 별로예요",()=>no("다 별로")),btn("말하기 어려워요",()=>words(s)),btn("생각해 본 적 없어요",()=>tryIt(s)),btn("지금은 하기 싫어요",()=>rest(s))]),
    btn("그냥 다음",()=>next(s.q,"모름"),"main"),btn("질문으로 돌아가기",()=>step(),"text"));through(()=>step());
}
function tryIt(s){
  const g=(Q.find(q=>q[0]===s.q)||[])[2],t=EASY[g]||some(TRY,1)[0];
  const done=a=>next(s.q,"모름","먼저 해봄",{q:"해보기: "+t,a});
  show(el("p","답하지 않고 먼저 해봐도 돼요","sub"),el("h2",t),grid(["조금 더 해보고 싶어요","생각보다 괜찮아요","별로였어요","특별한 느낌은 없어요","아직 모르겠어요"].map(a=>btn(a,()=>done(a)))),btn("안 할래요",()=>next(s.q,"모름"),"text"),btn("돌아가기",()=>stuck(s),"text"));through(()=>stuck(s));
}
function words(s){
  show(el("h2","이 질문을 보면 어떤 느낌이 들어요?"),el("p",s.q,"sub"),grid(["편한 느낌","불편한 느낌","그냥 그래요","멍해요"].map(w=>btn(w,()=>next(s.q,"모름",w)))),btn("이것도 모르겠어요",()=>next(s.q,"모름"),"text"),btn("돌아가기",()=>stuck(s),"text"));through(()=>stuck(s));
}
function rest(s){
  show(el("h2","그럼 여기서 쉬어도 돼요."),el("p","지금까지 누른 것은 남겨 둘게요."),btn("여기서 멈추기",()=>{if(ans.length)keep();home()},"main"),btn("다음 질문 보기",()=>next(s.q,"모름","지금은 하기 싫음")));through(()=>stuck(s));
}
function step(text){
  const note=t=>{if(ans.length||t)saveDraft({kind:"q",steps,n,ans,marks,...(t?{text:t}:{})});else clearDraft()};
  note(typeof text==="string"?text:"");
  if(n>=steps.length)return finish();
  const s=steps[n];if(s.t==="c"){const d=load();d.seen=[s.q,...(d.seen||[]).filter(x=>x!==s.q)];store(d)}
  const bar=el("div","","bar"),fill=el("i"),a=[bar,el("p",(n+1)+" / "+steps.length,"sub"),el("h2",s.q)];
  fill.style.width=(n+1)/steps.length*100+"%";bar.append(fill);bar.setAttribute("role","img");bar.setAttribute("aria-label",(n+1)+" / "+steps.length);
  if(s.t==="c"){let lately=false;const t=btn("요즘만 그래요",()=>{lately=!lately;t.setAttribute("aria-pressed",lately);t.textContent=lately?"요즘만 그래요 ✓ 이제 답을 골라요":"요즘만 그래요"},"text");t.setAttribute("aria-pressed","false");a.push(grid(s.o.map(o=>{const b=btn(o,()=>next(s.q,o,null,null,lately));if(was&&was.q===s.q)b.setAttribute("aria-pressed",was.a===o);return b})),t)}
  if(s.t==="n"){const sel=new Set(),bs=s.o.map(o=>{const b=btn(o,()=>{if(sel.has(o))sel.delete(o);else if(sel.size<2)sel.add(o);b.setAttribute("aria-pressed",sel.has(o))});b.setAttribute("aria-pressed","false");return b});a.push(grid(bs),btn("다음",()=>next(s.q,[...sel].join(", ")||"넘김"),"main"))}
  if(s.t==="w"){const t=el("textarea");if(typeof text==="string")t.value=text;t.oninput=()=>note(t.value.trim());t.setAttribute("aria-label",s.q);a.push(t,el("p","이름이나 연락처는 적지 마세요. 한 단어도 괜찮아요.","sub"),btn("다음",()=>{const v=t.value.trim();if(risky(v))return care(()=>next(s.q,v),()=>{ans.push({q:s.q,a:v});keep()});next(s.q,v||"넘김")},"main"),hardBtn())}
  const last=n&&ans[ans.length-1],fresh=last&&steps[n-1].t==="c"&&!none(last.a)&&last.a!=="없어요"?(lineOf(last.q,last.a)||last.a)+(last.lately?" (요즘만)":""):"";a.splice(2,0,el("p",fresh?"‘"+fresh+"’ 담았어요":"","fresh"));
  const r=el("div","","row");if(n)r.append(btn("이전",goBack,"text"));a.push(grid([btn(s.o&&s.o.some(o=>o.includes("모르겠어"))?"고르기 어려워요":"모르겠어요",()=>stuck(s)),btn("넘기기",()=>next(s.q,"넘김"))]));r.append(btn("그만할래요",()=>ans.length?finish():home(),"text"));if(s.t==="c")r.append(btn("질문이 이상해요",()=>{const d=load();d.odd=[...new Set([...(d.odd||[]),s.q])];store(d);marks.push(ans.length);n++;step()},"text"));a.push(r);if(!n)a.push(el("p","모르겠어요: 까닭을 같이 골라요 · 넘기기: 답 없이 다음으로 · 그만할래요: 여기까지의 답으로 결과를 봐요","sub"));show(...a);if(n)through(goBack);
}
const hardBtn=()=>btn("지금 많이 힘들어요",()=>show(el("h2","지금 도움을 받아도 돼요."),el("p","이유를 설명하지 못해도 괜찮아요. '힘든데 말을 잘 못 하겠어요'라고만 해도 돼요."),crisis(),el("p","전화가 어려우면 가까운 사람에게 곁에 있어 달라고 해주세요. 적던 것은 남아 있어요."),btn("처음으로",home,"main")),"text");
function crisis(){const p=el("p");[["109","자살예방상담전화 109"],["15770199","정신건강위기상담 1577-0199"],["119","급하면 119"]].forEach(([n,t])=>{const a=el("a",t,"call");a.href="tel:"+n;p.append(a)});return p}
function care(go,save){show(el("h2","잠깐 멈춰도 될까요."),el("p","지금 죽고 싶거나 스스로를 해치고 싶은 마음이 있다면 전화해 주세요."),crisis(),el("p","가까운 사람에게 곁에 있어 달라고 해주세요."),...(save?[el("p","적은 것은 남겨 둘게요.","sub")]:[]),btn("여기서 멈출게요",()=>{if(save)save();home()},"main"),btn("지금은 안전해요. 이어갈게요",go))}
function finish(){
  show(el("h2","답하고 나니 지금은 어때요?"),btn("비슷하거나 조금 편해요",wrap,"main"),btn("더 멍하거나 불편해요",()=>{keep();show(el("h2","오늘은 여기서 멈춰요."),el("p","답은 남겨 두었어요. 가까운 사람이나 상담해 주는 분에게 알려 주세요."),btn("처음으로",home,"main"))}),btn("모르겠어요",wrap),btn("이번 답은 남기지 않고 끝내기",()=>{clearDraft();home()},"text"));
}
function keep(){clearDraft();const d=load();d.log.unshift({...stamp(),d:new Date().toLocaleDateString("ko-KR"),ans,obs:[]});store(d)}
function wrap(){
  keep();
  resultNow();
}
function list(t,l){return l.length?[el("p",t,"sub"),...l.map(x=>{const a=el("article");a.append(el("p",x));return a})]:[]}
function experiment(){
  const t=some(TRY,1)[0],done=a=>{const d=load();d.log.unshift({...stamp(),d:new Date().toLocaleDateString("ko-KR"),ans:[{q:"해보기: "+t,a}],obs:[]});store(d);resultNow()};
  show(el("p","답하기 전에 먼저 해보기","sub"),el("h2",t),el("p","해본 뒤에 하나만 골라요. 안 해도 괜찮아요."),btn("또 해도 괜찮겠어요",()=>done("또 해도 괜찮음")),btn("나랑은 별로예요",()=>done("별로")),btn("모르겠어요",()=>done("모름")),btn("처음으로",home,"text"));
}
const GROUP=q=>(Q.find(x=>x[0]===q)||[])[2];
// 저장하는 말은 예전 그대로 두고, 화면에는 존댓말로 보여 준다
const SAY={"맞아":"맞아요","아닌 것 같아":"아닌 것 같아요","모르겠어":"모르겠어요"};
function noticeParts(max){
  const d=load(),l=notices(d).slice(0,max);if(!l.length)return [];
  return [el("p","혹시 이런 면이 있을까요? (틀릴 수 있어요. 본인이 제일 잘 알아요)","sub"),...l.map(o=>{const a=el("article");a.append(el("p",o.see),el("p",o.from,"sub"));
    ["맞아","아닌 것 같아","모르겠어"].forEach(m=>{const b=btn(SAY[m],()=>{const x=load();x.noted={...x.noted,[o.id]:m};store(x);[...a.querySelectorAll("button")].forEach(y=>y.setAttribute("aria-pressed",y===b))});b.setAttribute("aria-pressed",(d.noted||{})[o.id]===m);a.append(b)});return a})];
}
const CTX=[["who",["혼자 있어요","누구와 있어요"]],["busy",["바쁘거나 시험 기간","평소 같아요"]]];
function ctxParts(){
  const e=load().log[0];if(!e)return [];
  return [el("p","지금 상황 (안 골라도 돼요. 나중에 답을 다시 볼 때 도움이 돼요)","sub"),...CTX.map(([k,opts])=>{const r=el("div","","row");
    opts.forEach(o=>{const b=btn(o,()=>{const d=load(),x=d.log[0];x.ctx={...x.ctx};if(x.ctx[k]===o)delete x.ctx[k];else x.ctx[k]=o;x.u=Date.now();store(d);[...r.children].forEach(y=>y.setAttribute("aria-pressed",y.textContent===x.ctx[k]))});b.setAttribute("aria-pressed",(e.ctx||{})[k]===o);r.append(b)});return r})];
}
function resultNow(){
  const last=load().log[0],got=last?last.ans.filter(x=>!none(x.a)):[];
  const why=last?last.ans.filter(x=>x.a==="모름"&&x.why).map(x=>x.q+" → 모름 ("+x.why+")"):[];
  const more=el("details"),sum=el("summary","더 보기");more.append(sum,...noticeParts(2),...tallyParts(),
    btn("답 대신 작은 것 하나 해보기",experiment));
  // 이번 답에서 나온 문장을 먼저 보여 주고, 누른 답 목록은 접어 둔다.
  const mine=last?aboutParts({log:[last],noted:load().noted}):[];
  if(mine.length)more.prepend(...list("이번에 누른 답",got.filter(x=>!WRITE.includes(x.q)).map(x=>x.q+" → "+x.a)));
  if(mine.length)more.prepend(sum);
  const liked=!!last&&likes({log:[last],noted:load().noted}).length>=(mine.length?3:1);
  show(el("h2",mine.length||liked?"이번에 알게 된 나":"오늘의 결과"),
    ...(liked?likeParts(load(),()=>resultNow()):[]),
    ...(mine.length?[el("p","고른 답을 문장으로 옮겼어요. 나 설명서에 모아 두었어요.","sub"),...pairParts(load(),2,()=>resultNow()),...mine,...list("내가 적은 말",got.filter(x=>WRITE.includes(x.q)).map(x=>x.q+" → "+x.a)),btn("나 설명서 보기",()=>aboutScreen(),"main")]:liked?[btn("나 설명서 보기",()=>aboutScreen(),"main")]:
      got.length?list("이번에 남긴 것",got.map(x=>x.q+" → "+x.a)):[el("p",last&&last.ans.every(x=>x.a==="넘김")?"이번에는 모두 넘겼어요. 그래도 괜찮아요.":"이번에는 고른 답이 없어서 문장도 없어요. 그래도 괜찮아요. 모르겠다고 누른 것도 남겨 두었어요.")]),
    ...list("모르겠다고 한 것과 그때 고른 말",why),
    btn("다른 질문 더 하기",()=>start(false),mine.length?"":"main"),btn("처음으로",home),...ctxParts(),more);
}
function story(old){
  if(!old)commitDraft();
  const msg=el("p","","sub");msg.setAttribute("role","status");
  const boxes=STORY.map(([q],i)=>{const t=el("textarea");t.setAttribute("aria-label",q);if(old)t.value=old[i];t.oninput=()=>{const vals=boxes.map(x=>x.value);if(vals.some(v=>v.trim()))saveDraft({kind:"s",vals});else clearDraft()};return t});
  const keepStory=()=>{const d=load();d.log.unshift({...stamp(),d:new Date().toLocaleDateString("ko-KR"),ans:STORY.map(([q],i)=>({q,a:boxes[i].value.trim()||"모름"})),obs:[],story:true});store(d);clearDraft()};
  const go=()=>{keepStory();timeline()};
  const save=()=>{const v=boxes.map(t=>t.value.trim());if(!v.some(Boolean)){msg.textContent="아직 적은 것이 없어서 남기지 않았어요. 한 칸만 적어도 돼요.";return}v.some(risky)?care(go,keepStory):go()};
  show(el("h2","이어지는 나"),el("p","지난 일, 지금, 곧 할 일을 한 줄씩 남겨요. 힘든 기억을 꺼낼 필요는 없어요. 같은 생각이 맴돌며 더 힘들어지면 멈추세요."),
    ...STORY.flatMap(([q,h],i)=>[el("p",q),el("p",h,"sub"),boxes[i]]),btn("남기기",save,"main"),msg,hardBtn(),btn("처음으로",home,"text"));
}
function timeline(){
  const l=load().log.filter(s=>s.story);
  show(el("h2","날짜를 따라 본 나"),...(l.length?l.map(s=>{const a=el("article");a.append(el("p",s.d,"sub"));s.ans.forEach(x=>a.append(el("p",x.q,"sub"),el("p",x.a)));return a}):[el("p","아직 남긴 것이 없어요.")]),btn("처음으로",home,"main"));through(pastScreen);
}
function card(o){
  const a=el("article");a.append(el("p",o.see),el("p","근거: "+o.from,"sub"),...(o.alt?[el("p","다르게 보면: "+o.alt,"sub")]:[]),el("p",o.ask));
  ["맞아","아닌 것 같아","모르겠어"].forEach(m=>{const b=btn(SAY[m],()=>{o.mark=m;load_.log.forEach(e=>{if(e.obs.includes(o))e.u=Date.now()});store(load_);[...a.querySelectorAll("button")].forEach(x=>x.setAttribute("aria-pressed",x===b))});b.setAttribute("aria-pressed",o.mark===m);a.append(b)});
  const t=el("textarea");t.value=o.note||"";t.placeholder="사실은… (적고 싶으면)";t.setAttribute("aria-label","이 관찰에 덧붙일 말");t.style.minHeight="64px";t.style.marginTop="10px";
  t.onchange=()=>{o.note=t.value.trim();load_.log.forEach(e=>{if(e.obs.includes(o))e.u=Date.now()});store(load_);if(risky(o.note))care(pastScreen)};a.append(t);return a;
}
let load_;
