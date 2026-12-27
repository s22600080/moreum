"use strict";
// 나 설명서를 그림 한 장으로. 이 기기 안에서만 그리고, 저장 단추를 누르기 전에는 어디에도 남지 않는다.
// [이름, 바탕, 글자, 제목과 줄, 흐린 글자]
const PAPERS=[["한지","#faf6ee","#1f1c18","#194d33","#665b4f"],["새벽","#f8e4d8","#1f1c18","#80351c","#665b4f"],["숲","#b9f0c8","#194d33","#194d33","#365c43"],["밤","#141219","#f4f1ea","#b9f0c8","#c4bbae"]];
const HARD="속상하거나 힘들 때";

// 한국어는 낱말에서 줄을 바꾸고, 한 낱말이 너무 길 때만 글자에서 바꾼다.
function wrapText(x,text,w){
  const out=[];let line="";
  for(const word of text.split(" ")){
    const next=line?line+" "+word:word;
    if(x.measureText(next).width<=w){line=next;continue}
    if(line)out.push(line);line="";
    for(const ch of word){if(x.measureText(line+ch).width>w){out.push(line);line=""}line+=ch}
  }
  if(line)out.push(line);return out;
}
async function drawCard(parts,paper){
  const [,bg,ink,acc,sub]=paper,W=1080,P=96,serif='"Gowun Batang",serif',sans='"IBM Plex Sans KR","Malgun Gothic",sans-serif';
  const all="나 설명서 "+parts.map(s=>s.name+s.lines.map(l=>l.text).join("")).join("");
  try{await Promise.all([document.fonts.load("700 60px "+serif,all),document.fonts.load("400 40px "+sans,all)])}catch(e){}
  const c=el("canvas"),x=c.getContext("2d"),F={title:"700 76px "+serif,name:"700 42px "+serif,line:"400 40px "+sans,small:"400 30px "+sans};
  const put=[];let y=P+66;
  const add=(text,font,color,gap,step)=>{x.font=F[font];for(const t of wrapText(x,text,W-P*2)){put.push([t,F[font],color,y]);y+=step}y+=gap};
  add("나 설명서",'title',ink,0,72);add("내가 고른 답을 옮긴 거예요. 바뀔 수 있어요.",'small',sub,40,44);
  const rules=[];
  for(const s of parts){rules.push(y);y+=74;add(s.name,'name',acc,8,56);for(const l of s.lines)add(l.text,'line',ink,10,58);y+=20}
  const d=new Date();y+=10;add(d.getFullYear()+"년 "+(d.getMonth()+1)+"월의 나 · 모름도 괜찮아",'small',sub,0,44);
  c.width=W;c.height=Math.max(W,Math.round(y+P-60));
  x.fillStyle=bg;x.fillRect(0,0,W,c.height);x.textBaseline="alphabetic";
  x.strokeStyle=ink;x.lineWidth=4;x.strokeRect(32,32,W-64,c.height-64);
  x.strokeStyle=acc;x.lineWidth=3;x.beginPath();x.moveTo(70,32);x.lineTo(70,c.height-32);x.stroke();
  for(let at=72;at<c.height-60;at+=48){x.fillStyle=ink;x.beginPath();x.arc(50,at,5,0,Math.PI*2);x.fill();}
  x.strokeStyle=acc;x.globalAlpha=.35;x.lineWidth=3;for(const r of rules){x.beginPath();x.moveTo(P,r);x.lineTo(W-P,r);x.stroke()}x.globalAlpha=1;
  for(const [t,f,col,at] of put){x.font=f;x.fillStyle=col;x.fillText(t,P,at)}
  return c;
}
function cardScreen(){
  const parts=aboutMe(load()).filter(s=>s.lines.length);let paper=0,turn=0,made=null;
  // 힘들 때 이야기는 직접 켤 때만 넣는다
  const on=new Set(parts.filter(s=>s.name!==HARD).map(s=>s.name));if(!on.size)parts.forEach(s=>on.add(s.name));
  const img=el("img","","card"),msg=el("p","","sub");msg.setAttribute("role","status");
  const chosen=()=>parts.filter(s=>on.has(s.name));
  const draw=async()=>{const me=++turn;made=null;msg.textContent="";const c=await drawCard(chosen(),PAPERS[paper]);if(me!==turn)return;made=c.toDataURL("image/png");img.src=made;img.alt="나 설명서 카드: "+chosen().flatMap(s=>s.lines.map(l=>l.text)).join(" ")};
  const flag=(b,v)=>b.setAttribute("aria-pressed",v);
  const papers=PAPERS.map(([t],i)=>{const b=btn(t,()=>{paper=i;papers.forEach((q,k)=>flag(q,k===i));draw()});flag(b,!i);return b});
  const picks=parts.map(s=>{const b=btn(s.name,()=>{if(on.has(s.name)){if(on.size===1){msg.textContent="한 칸은 남겨 주세요.";return}on.delete(s.name)}else on.add(s.name);flag(b,on.has(s.name));tell();draw()});flag(b,on.has(s.name));return b});
  const note=el("p","","sub"),tell=()=>{note.textContent=parts.some(s=>s.name===HARD)&&!on.has(HARD)?"넣을 칸. '"+HARD+"'는 꺼 두었어요. 넣고 싶으면 눌러요.":"넣을 칸"};tell();
  const row=(cls,bs)=>{const r=el("div","",cls);r.append(...bs);return r};
  const save=async()=>{if(!made)return;msg.textContent=await saveImage("나-설명서.png",made)?(phone?"":"그림을 저장했어요."):"저장하지 못했어요. 화면을 찍어 두어도 돼요."};
  // 휴대폰의 공유 창이 있으면 바로 보낸다. 없으면 저장 단추만 둔다.
  const file=()=>{const [h,b]=made.split(","),raw=atob(b);return new File([Uint8Array.from(raw,c=>c.charCodeAt(0))],"나-설명서.png",{type:"image/png"})};
  let canShare=false;try{canShare=!!navigator.canShare&&navigator.canShare({files:[new File(["x"],"x.png",{type:"image/png"})]})}catch(e){}
  const send=async()=>{if(!made)return;try{await navigator.share({files:[file()],title:"나 설명서"});msg.textContent=""}catch(e){if(e.name!=="AbortError")msg.textContent="보내지 못했어요. 그림으로 저장해서 보내 주세요."}};
  draw();
  show(el("h2","나 설명서 카드"),el("p","보여 주고 싶은 칸만 골라 그림 한 장으로 만들어요. 저장하기 전에는 어디에도 남지 않아요.","sub"),img,row("papers",papers),
    note,row("opts small",picks),
    ...(canShare?[btn("친구에게 보내기",send,"main")]:[]),btn("그림으로 저장하기",save,canShare?"":"main"),msg,btn("나 설명서로 돌아가기",()=>aboutScreen()),btn("처음으로",home,"text"));through(()=>aboutScreen());
}
