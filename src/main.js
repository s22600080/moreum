"use strict";
home();tellPhone();fromWidget();
window.addEventListener("popstate",()=>{if(!atHome)home()});
if(serverOn){
  document.getElementById("legal").hidden=false;
  const again=()=>{if(!document.hidden)connectServer().catch(()=>{})};
  again();addEventListener("online",again);document.addEventListener("visibilitychange",again);
}
