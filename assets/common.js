/* 星光小镇官网 — 通用交互：主题切换、复制服务器地址 */
(function () {
  "use strict";
  var saved = localStorage.getItem("site-theme");
  if (saved) document.documentElement.dataset.theme = saved;
  var toggle = document.getElementById("themeToggle");
  if (toggle) toggle.addEventListener("click", function () {
    var next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("site-theme", next);
  });

  var chip = document.getElementById("serverAddr");
  if (chip) chip.addEventListener("click", function () {
    var addr = chip.querySelector("code").textContent.trim();
    function done() {
      chip.classList.add("copied");
      chip.querySelector(".copy-hint").textContent = "已复制 ✓";
      setTimeout(function () {
        chip.classList.remove("copied");
        chip.querySelector(".copy-hint").textContent = "复制";
      }, 1600);
    }
    if (navigator.clipboard) navigator.clipboard.writeText(addr).then(done, done);
    else done();
  });

  /* 未登录提示条（用于受限页面） */
  window.renderGate = function () {
    if (window.Auth && Auth.current()) return null;
    var gate = document.createElement("section");
    gate.className = "gate";
    gate.innerHTML =
      '<div class="gate-card"><h2>登录后继续</h2>' +
      "<p>论坛仅对注册用户开放。登录或创建一个星光小镇账号即可发帖、回帖、签到赚金币。</p>" +
      '<div class="gate-actions"><button class="btn btn-primary" id="gateLogin">登录</button>' +
      '<button class="btn" id="gateReg">注册账号</button></div></div>';
    return gate;
  };
})();
