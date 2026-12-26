"use strict";
home();tellPhone();fromWidget();
window.addEventListener("popstate",()=>{if(atHome)return;const f=backTo||home;f();if(!atHome)try{window.history.pushState({moreum:1},"")}catch(e){}});
if(serverOn){
  document.getElementById("legal").hidden=false;
  const again=()=>{if(!document.hidden)connectServer().catch(()=>{})};
  again();setInterval(again,60000);addEventListener("online",again);document.addEventListener("visibilitychange",again);
}
