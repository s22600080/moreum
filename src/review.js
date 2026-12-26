"use strict";
// 쌓인 기록을 돌려주는 곳. 센 것은 센 것으로만 말하고, 우연으로도 나올 만한 것은 말하지 않는다.
const DAYS=3,HITS=4,LUCK=.005;

// 질문마다 아무 보기나 눌렀을 때 hits개 이상 겹칠 확률
function luck(ps,hits){let p=[1];ps.forEach(q=>{const n=Array(p.length+1).fill(0);p.forEach((v,i)=>{n[i]+=v*(1-q);n[i+1]+=v*q});p=n});return p.slice(hits).reduce((a,b)=>a+b,0)}
function themeNotes(d){
  const last=new Map();
  [...d.log].reverse().forEach(e=>{if(!e.story)e.ans.forEach(x=>{if(!none(x.a))last.set(x.q,{...x,day:e.d,busy:(e.ctx||{}).busy})})});
  return THEMES.map(([id,name,table])=>{
    const seen=Object.keys(table).filter(q=>last.has(q)).map(q=>({...last.get(q),opts:(Q.find(x=>x[0]===q)||[0,[]])[1]})).filter(x=>x.opts.includes(x.a));
    const hit=seen.filter(x=>table[x.q].includes(x.a)),miss=seen.filter(x=>!table[x.q].includes(x.a));
    if(hit.length<HITS||new Set(hit.map(x=>x.day)).size<DAYS||luck(seen.map(x=>table[x.q].length/x.opts.length),hit.length)>LUCK)return null;
    const why=hit.every(x=>x.busy==="바쁘거나 시험 기간")?" 모두 바쁘거나 시험 기간에 한 답이라, 그때만 그럴 수도 있어요.":" 편해서인지, 그럴 수밖에 없어서인지는 이 답만으로 몰라요.";
    return {id:"theme-"+id,see:"'"+name+"' 쪽을 자주 골랐어요."+why,from:"관련된 질문 "+seen.length+"개 중 "+hit.length+"개. "+hit.slice(0,3).map(x=>x.q+" → "+x.a).join(" / ")+(miss.length?" · 다르게 답한 것: "+miss.slice(0,2).map(x=>x.q+" → "+x.a).join(" / "):"")};
  }).filter(Boolean);
}
function notices(d){
  const all=d.log.filter(x=>!x.story).flatMap(x=>x.ans),out=themeNotes(d);
  const ch=all.filter(x=>GROUP(x.q)),wr=all.filter(x=>WRITE.includes(x.q)),done=l=>l.filter(x=>!none(x.a)).length;
  if(wr.length>=4&&ch.length>=10&&done(ch)/ch.length-done(wr)/wr.length>=.4)out.push({id:"write",see:"고르는 것보다 직접 적는 게 더 어려울 수도 있어요.",from:"고르는 질문 "+ch.length+"개 중 "+done(ch)+"개, 적는 질문 "+wr.length+"개 중 "+done(wr)+"개에 답했어요."});
  const g=new Map();d.log.filter(x=>!x.story).forEach(e=>e.ans.filter(x=>GROUP(x.q)).forEach(x=>{const k=GROUP(x.q);if(!g.has(k))g.set(k,Object.assign([],{day:new Set()}));g.get(k).push(x);g.get(k).day.add(e.d)}));
  g.forEach((l,k)=>{const no=l.length-done(l);if(l.length>=5&&no/l.length>=.6&&l.day.size>1)out.push({id:"blank-"+k,see:"'"+k+"' 질문에는 답하기 어려웠던 때가 많아요. 피곤했거나 질문이 이상해서일 수도 있어요.",from:l.length+"번 중 "+no+"번이 모름이나 넘김이었어요."})});
  return out.filter(o=>d.noted[o.id]!=="아닌 것 같아");
}

// 질문, 그림, 지금 보이는 것을 한데 모아 센다.
function tally(d){
  const by=new Map(),add=(q,a)=>{if(!by.has(q))by.set(q,[]);by.get(q).push(a)};
  d.log.filter(s=>!s.story).forEach(s=>s.ans.forEach(x=>add(x.q,none(x.a)?null:x.a)));
  d.pics.forEach(x=>add("그림 "+PICS[x.id].map(y=>y[0]).join("/"),x.a==="unk"?null:x.a==="both"?"둘 다":x.a==="none"?"둘 다 아니에요":PICS[x.id][x.a][0]));
  const same=[],changed=[],unknown=[];
  by.forEach((v,q)=>{const k=v.filter(x=>x!==null),u=[...new Set(k)];
    if(!k.length)unknown.push(q);else if(u.length>1)changed.push(q+" → "+u.join(", "));else if(k.length>1)same.push([k.length,q+" → "+u[0]+" ("+k.length+"번)"])});
  const seen=new Map();d.now.forEach(r=>r.v.forEach(x=>seen.set(x,(seen.get(x)||0)+1)));
  const often=[...seen].filter(x=>x[1]>1).sort((x,y)=>y[1]-x[1]).slice(0,8).map(([x,k])=>x+" ("+k+"번)");
  return {same:same.sort((x,y)=>y[0]-x[0]).map(x=>x[1]),changed,unknown,often};
}
function fold(title,list,note){
  if(!list.length)return [];
  const d=el("details");d.append(el("summary",title+(title.endsWith("?")?"":" ("+list.length+")")),...(note?[el("p",note,"sub")]:[]),...list.slice(0,60).map(x=>{if(typeof x!=="string")return x;const a=el("article");a.append(el("p",x));return a}));return [d];
}
function tallyParts(){
  const t=tally(load());
  return [...fold("같은 답을 다시 고른 것",t.same,"누른 횟수예요. 아무렇게나 눌러도 겹칠 수 있어요."),...fold("때에 따라 달랐던 것",t.changed,"달라도 괜찮아요."),...fold("지금 보이는 것에서 자주 누른 것",t.often),...fold("아직 답하지 못한 것",t.unknown,"못 한 게 아니라 아직인 거예요.")];
}
function countLine(d){
  const days=new Set(items(d).map(i=>new Date(i.at).toLocaleDateString("ko-KR"))).size,a=d.log.flatMap(s=>s.ans);
  const said=a.filter(x=>!none(x.a)).length,no=a.length-said+d.pics.filter(x=>x.a==="unk").length;
  const what=[[said,"질문에 "+said+"번 답했어요"],[d.pics.length,"그림을 "+d.pics.length+"번 봤어요"],[d.now.length,"내 주변을 "+d.now.length+"번 남겼어요"]].filter(x=>x[0]).map(x=>x[1]).join(". ");
  return days+"일 동안 "+(what||"나를 돌아봤어요")+"."+(no?" 모름과 넘김은 "+no+"번이에요.":"");
}
function pastScreen(said){said=said===true;
  load_=load();const d=load_,any=has(d),obs=d.log.flatMap(s=>s.obs);
  show(el("h2","지금까지 남긴 것"),el("p",any?countLine(d):"아직 없어요. 한 번 눌러보면 여기에 쌓여요."),...(aboutCount(d)?[btn("나 설명서 보기",()=>aboutScreen())]:[]),
    ...noticeParts(6),...tallyParts(),...fold("예전에 들은 말",obs.map(card)),...(any?fold("나를 어떻게 느끼나요?",knowParts(said)).map(x=>{x.open=said;return x}):[]),
    btn("처음으로",home,"main"),
    ...(d.log.some(s=>s.story)?[btn("몇 줄 적은 것 날짜로 보기",timeline)]:[]),
    ...(any?[btn("하나씩 보고 지우기",()=>browse())]:[]),
    btn("꺼내기와 백업",exportScreen),btn(d.sync?"앱과 웹 잇기: 켜짐":"앱과 웹 잇기",()=>{syncScreen();through(pastScreen)}),
    ...(any||d.sync?[btn("내 기록 모두 지우기",wipeScreen,"text")]:[]));
}
function browse(undo,count=20){
  const l=items(load());
  show(el("h2","남긴 것 하나씩 보기"),...(undo?[el("p","지웠어요.","sub"),btn("되돌리기",()=>{restoreItem(undo);browse()},"main")]:[]),
    ...(l.length?l.slice(0,count).map(it=>{const a=el("article");a.append(el("p",it.day||new Date(it.at).toLocaleDateString("ko-KR"),"sub"),...it.lines.map(x=>el("p",x)));
      const b=btn("이것 지우기",()=>{b.replaceWith(btn("정말 지우기",()=>{removeItem(it);browse(it)}),btn("그대로 두기",()=>browse(null,count)))});a.append(b);return a}):[el("p","남은 것이 없어요.")]),
    ...(l.length>count?[btn("더 보기",()=>browse(null,count+20))]:[]),btn("돌아가기",pastScreen));through(pastScreen);
}
function wipeScreen(){
  const fail=t=>show(el("h2",t),el("p","아직 아무것도 지우지 않았어요."),btn("돌아가기",pastScreen,"main"));
  show(el("h2","기록을 모두 지울까요?"),el("p","되돌릴 수 없어요. 남겨두고 싶으면 먼저 백업해 주세요.","sub"),btn("먼저 백업하기",exportScreen),btn("모두 지우기",async()=>{
    if(load().sync&&!(await stopSync()))return fail("서버의 기록을 지우지 못했어요.");
    clearDraft();store({});home()}),btn("그대로 두기",pastScreen,"main"));through(pastScreen);
}
function plainText(){
  const d=load(),l=[];
  d.log.forEach(s=>{l.push("["+s.d+"]"+(s.ctx?" "+Object.values(s.ctx).join(", "):""));s.ans.forEach(x=>l.push(x.q+" → "+x.a+(x.why?" ("+x.why+")":"")+(x.lately?" (요즘만)":"")));s.obs.forEach(o=>l.push("AI 관찰: "+o.see+(o.mark?" ("+o.mark+")":"")+(o.note?" / 덧붙인 말: "+o.note:"")));l.push("")});
  d.now.forEach(r=>l.push("["+new Date(r.t).toLocaleString("ko-KR")+"] "+r.v.join(", ")));
  d.pics.forEach(x=>l.push("["+new Date(x.t).toLocaleString("ko-KR")+"] 그림 "+PICS[x.id].map(y=>y[0]).join("/")+" → "+picWord(x)));
  d.self.forEach(x=>l.push("["+x.d+"] 나를 느끼기: "+x.v));
  if(d.odd.length)l.push("","[이상하다고 표시한 질문]",...d.odd);
  return l.join("\n");
}
function exportScreen(){
  const msg=el("p","","sub");msg.setAttribute("role","status");
  const t=el("textarea");t.readOnly=true;t.setAttribute("aria-label","내 기록");t.value=plainText();
  const copy=v=>{t.value=v;const fail=()=>{t.select();msg.textContent="위 칸의 글을 모두 골라 복사해 주세요."};try{navigator.clipboard.writeText(v).then(()=>msg.textContent="복사했어요.",fail)}catch(e){fail()}};
  const save=(name,v)=>saveFile(name,v).then(ok=>{msg.textContent=ok?"저장을 요청했어요.":"파일로 저장하지 못했어요. 복사해서 남겨 주세요."});
  const file=el("input");file.type="file";file.accept=".json,.txt,application/json,text/plain";file.setAttribute("aria-label","백업 파일 고르기");
  const paste=el("textarea");paste.placeholder="또는 복사해 둔 백업 글을 여기에 붙여넣기";paste.setAttribute("aria-label","백업 글 붙여넣기");
  const back=text=>{try{const d=readBackup(text),n=items(d).length;
    show(el("h2","백업을 불러올까요?"),el("p","백업에 기록이 "+n+"개 있어요. 지금 기록은 지우지 않고 합쳐요."),btn("불러오기",()=>{const cur=load();store(merge({...cur,gone:[]},{...d,gone:[]}));pastScreen()},"main"),btn("그만두기",exportScreen))}
    catch(e){msg.textContent=e.message+" 지금 기록은 그대로예요.";msg.scrollIntoView({block:"center"})}};
  file.onchange=()=>{const f=file.files[0];if(!f)return;file.value="";if(f.size>5e6)return void(msg.textContent="파일이 너무 커요. 지금 기록은 그대로예요.");f.text().then(back,()=>{msg.textContent="파일을 읽지 못했어요."})};
  show(el("h2","꺼내기와 백업"),t,btn("글 복사하기",()=>copy(plainText()),"main"),btn("글 파일로 저장",()=>save("moreum-records.txt",plainText())),
    btn("백업 파일로 저장",()=>save("moreum-backup.json",backupText())),btn("백업 글 복사하기",()=>copy(backupText())),msg,
    el("p","백업 불러오기","sub"),file,paste,btn("붙여넣은 백업 불러오기",()=>back(paste.value.trim())),btn("돌아가기",pastScreen));through(pastScreen);
}
