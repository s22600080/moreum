"use strict";
// 나의 유형: 20문항에 답하면 네 갈래로 나눠 이름을 붙인다. 심리검사가 아니라 고른 답을 센 것이다.
// 갈래마다 5문항(홀수라 반반이 없다). [질문, 첫째 쪽 답, 둘째 쪽 답]
const AXES=[
{ends:["혼자 충전","함께 충전"],desc:["혼자 있는 시간에 힘이 돌아오는 쪽이에요.","사람들과 있을 때 힘이 나는 쪽이에요."],q:[
["지친 날 저녁에는?","혼자 있고 싶어요","누군가 만나고 싶어요"],["주말이 비면 먼저 드는 생각은?","혼자 뭐 하지","누구랑 뭐 하지"],["생각이 복잡할 때는?","혼자 정리해요","말하면서 정리해요"],["여럿이 놀고 온 날은?","좀 쉬어야 해요","더 놀 수 있어요"],["공부나 일이 잘 되는 건?","혼자 할 때","같이 할 때"]]},
{ends:["새로움","익숙함"],desc:["안 해 본 것에 먼저 눈이 가요.","해 본 것을 믿고 깊게 가요."],q:[
["식당에 가면?","안 먹어 본 걸 골라요","먹던 걸 골라요"],["배울 때 더 재밌는 순간은?","처음 알게 될 때","능숙해질 때"],["여행을 간다면?","처음 가는 곳","좋았던 곳 다시"],["일하는 방법이 있을 때?","다르게 해 보고 싶어요","검증된 대로 해요"],["더 끌리는 이야기는?","상상하는 이야기","실제 있었던 이야기"]]},
{ends:["이유 먼저","마음 먼저"],desc:["맞는지, 왜 그런지를 먼저 봐요.","누가 어떻게 느낄지를 먼저 봐요."],q:[
["친구가 고민을 말하면?","해결할 방법을 찾아요","마음을 먼저 들어요"],["결정할 때 더 믿는 건?","따져 본 이유","끌리는 느낌"],["더 듣기 싫은 말은?","말이 안 돼","너무 차가워"],["의견이 다르면?","맞는 쪽을 가려요","기분 상하지 않게 해요"],["칭찬이라면?","똑똑하다","따뜻하다"]]},
{ends:["계획","흐름"],desc:["정해 두면 편하고 끝맺음이 분명해요.","그때 상황에 맞춰 움직이는 게 편해요."],q:[
["약속 있는 날은?","시간을 미리 짜요","가면서 정해요"],["마감이 있으면?","나눠서 미리 해요","닥쳐서 몰아 해요"],["책상이나 파일은?","자리가 정해져 있어요","두고 싶은 데 둬요"],["갑자기 일정이 바뀌면?","불편해요","괜찮아요"],["여행 짐은?","목록을 보고 싸요","생각나는 대로 넣어요"]]}];
const TYPE_Q=AXES.flatMap((a,k)=>a.q.map(q=>({k,q})));
// 앞 두 갈래가 꾸미는 말, 뒤 두 갈래가 이름이 된다.
const TYPE_ADJ=[["조용히 파고드는","차분하게 쌓아 가는"],["먼저 문을 여는","곁을 데우는"]];
const TYPE_NOUN=[["설계자","해결사"],["지킴이","이야기꾼"]];
const TYPE_TIPS=[["혼자 있는 시간을 일정에 먼저 넣어 두세요.","같이 할 사람을 먼저 정하면 시작이 쉬워요."],["끝까지 할 것 하나를 정해 두고 새 것을 고르세요.","한 달에 하나쯤은 안 해 본 것을 끼워 보세요."],["결론을 말하기 전에 상대 기분을 한 번 물어보세요.","마음이 가는 이유를 한 줄로 적어 보면 덜 흔들려요."],["빈 시간을 일부러 남겨 두세요.","꼭 지켜야 할 시간 하나만 정해 두세요."]];
function typeOf(a){
  const count=AXES.map((x,k)=>a.split("").filter((c,i)=>TYPE_Q[i].k===k&&c==="0").length),side=count.map(c=>c>=3?0:1);
  return {side,score:count.map((c,k)=>side[k]?5-c:c),name:TYPE_ADJ[side[0]][side[1]]+" "+TYPE_NOUN[side[2]][side[3]]};
}
function startType(ans=""){
  if(!ans)commitDraft();
  const i=ans.length;
  if(i>=TYPE_Q.length){const d=load();d.type={t:Date.now(),a:ans};store(d);return typeScreen()}
  const {q}=TYPE_Q[TYPE_ORDER[i]],answered=c=>startType(ans+c);
  show(el("p",(i+1)+" / "+TYPE_Q.length,"sub"),el("h2",q[0]),grid([btn(q[1],()=>answered("0")),btn(q[2],()=>answered("1"))]),btn("그만하기",home,"text"));
  if(i)through(()=>startType(ans.slice(0,-1)));
}
// 갈래를 번갈아 묻는다: 0,5,10,15,1,6,…
const TYPE_ORDER=Array.from({length:20},(_,i)=>(i%4)*5+Math.floor(i/4));
function typeScreen(){
  const r=load().type;if(!r)return home();
  // 저장은 물은 순서대로 되어 있다. 갈래 순서로 다시 놓고 센다.
  const by=Array(TYPE_Q.length);TYPE_ORDER.forEach((n,j)=>by[n]=r.a[j]);
  const t=typeOf(by.join(""));
  const cards=AXES.map((x,k)=>{const a=el("article","","me"),bar=el("progress");bar.max=5;bar.value=t.score[k];bar.setAttribute("aria-label",x.ends[t.side[k]]+" 5 중 "+t.score[k]);
    a.append(el("h3",x.ends[t.side[k]]+" "+(t.score[k]*20)+"%"),bar,el("p",x.desc[t.side[k]]),el("p",TYPE_TIPS[k][t.side[k]],"use"));return a});
  const msg=el("p","","sub");msg.setAttribute("role","status");
  const copy=()=>{const text="나의 유형: "+t.name+"\n"+AXES.map((x,k)=>x.ends[t.side[k]]+" "+t.score[k]*20+"%").join(" · ");try{navigator.clipboard.writeText(text).then(()=>{msg.textContent="복사했어요."},()=>{msg.textContent="복사하지 못했어요. 화면을 찍어 두어도 돼요."})}catch(e){msg.textContent="복사하지 못했어요. 화면을 찍어 두어도 돼요."}};
  show(el("p","나의 유형","eyebrow"),el("h2",t.name),el("p","20개의 답을 네 갈래로 센 결과예요. 심리검사나 진단이 아니고, 때에 따라 달라질 수 있어요.","sub"),...cards,btn("결과 복사하기",copy),msg,btn("다시 하기",()=>startType(),"text"),btn("처음으로",home,"main"));
}
function typeTile(){
  const r=load().type,b=btn("",r?typeScreen:()=>startType(),"big");
  let name="";if(r){const by=Array(20);TYPE_ORDER.forEach((n,j)=>by[n]=r.a[j]);name=typeOf(by.join("")).name}
  b.append(el("strong",r?"나의 유형: "+name:"나의 유형 알아보기"),el("span",r?"결과 다시 보기":"질문 20개. 끝나면 유형 이름이 나와요"));return b;
}
