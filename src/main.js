"use strict";
home();
window.addEventListener("popstate",()=>{if(!atHome)home()});
if(inClaude){
  window.claude.use("downloads").then(x=>{downloads=x});
  connectClaude().catch(()=>{});
}else if(location.protocol.startsWith("http")){
  document.getElementById("legal").hidden=false;
  connectServer().catch(()=>{});
}
