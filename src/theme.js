"use strict";
// Apply before first paint; the Android bridge is available even on a cold start.
(() => {
  const root = document.documentElement, key = "moreum-theme";
  const modes = ["system", "light", "dark"], names = {system:"기기 설정", light:"밝게", dark:"어둡게"};
  let mode = "system", control;
  try { const saved = localStorage.getItem(key); if (modes.includes(saved)) mode = saved; } catch (e) { /* Private browsing can deny storage. */ }
  const apply = () => {
    if (mode === "system") {
      if (window.MoreumApp) root.dataset.theme = window.MoreumApp.dark() ? "dark" : "light";
      else delete root.dataset.theme;
    } else root.dataset.theme = mode;
    if (control) { control.textContent = "화면: " + names[mode]; control.setAttribute("aria-label", "화면 테마: " + names[mode] + ". 눌러서 변경"); }
  };
  apply();
  addEventListener("moreum:theme", apply);
  addEventListener("focus", apply);
  addEventListener("storage", e => { if (e.key === key) { mode = modes.includes(e.newValue) ? e.newValue : "system"; apply(); } });
  addEventListener("DOMContentLoaded", () => {
    const footer = document.querySelector("footer");
    if (!footer) return;
    control = document.createElement("button"); control.type = "button"; control.className = "theme-control";
    control.onclick = () => { mode = modes[(modes.indexOf(mode) + 1) % modes.length]; try { localStorage.setItem(key, mode); } catch (e) { /* Still works for this session. */ } apply(); };
    footer.append(document.createElement("br"), control); apply();
  });
})();
