"use strict";
home();tellPhone();fromWidget();
window.addEventListener("popstate",()=>{if(!atHome)home()});
if(serverOn){
  document.getElementById("legal").hidden=false;
  const again=()=>{if(!document.hidden)connectServer().catch(()=>{})};
  again();setInterval(again,60000);addEventListener("online",again);document.addEventListener("visibilitychange",again);
}
