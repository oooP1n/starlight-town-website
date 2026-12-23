/* 星光小镇 — 账号系统（后端 API + 服务端 JSON 数据文件）
   货币体系（参考社区论坛惯例，自定数值）：
   金粒（活跃积分，发帖回帖获得）· 金锭（通用货币，9金粒=1金锭）
   钻石（高级货币，签到/荣誉获得）· 绿宝石（商城道具货币，预留） */
(function () {
  "use strict";

  var SESSION_KEY = "site-session";

  function current() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { return null; }
  }
  function setSession(data) { localStorage.setItem(SESSION_KEY, JSON.stringify(data)); }
  function clearSession() { localStorage.removeItem(SESSION_KEY); }
  function notify() { document.dispatchEvent(new CustomEvent("auth-changed")); }

  function api(path, method, body) {
    var headers = { "Content-Type": "application/json" };
    var s = current();
    if (s && s.token) headers["Authorization"] = "Bearer " + s.token;
    return fetch(path, {
      method: method,
      headers: headers,
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) { return r.json(); });
  }
  function adopt(resp) {
    /* 成功后用后端返回的 user 刷新本地快照 */
    if (resp && resp.ok && resp.user) {
      var s = current();
      setSession({ name: resp.user.name, token: s ? s.token : resp.token, user: resp.user, at: Date.now() });
    }
    return resp;
  }

  var Auth = {
    CURRENCIES: [
      { key: "gold",    name: "金粒",   icon: "✨" },
      { key: "ingot",   name: "金锭",   icon: "🪙" },
      { key: "diamond", name: "钻石",   icon: "💎" },
      { key: "emerald", name: "绿宝石", icon: "🟢" }
    ],

    current: current,
    currentUser: function () {
      var s = current();
      return s && s.user ? { name: s.name, profile: s.user } : null;
    },

    login: function (name, pass) {
      return api("/api/login", "POST", { name: name, pass: pass }).then(function (r) {
        if (!r.ok) return r.error;
        setSession({ name: r.user.name, token: r.token, user: r.user, at: Date.now() });
        notify();
        return null;
      });
    },
    register: function (name, pass, email) {
      return api("/api/register", "POST", { name: name, pass: pass, email: email || "" }).then(function (r) {
        if (!r.ok) return r.error;
        setSession({ name: r.user.name, token: r.token, user: r.user, at: Date.now() });
        notify();
        return null;
      });
    },
    logout: function () { clearSession(); },

    signIn: function () {
      return api("/api/signin", "POST").then(function (r) {
        if (!r.ok) return r.error;
        adopt(r);
        return r.message || null;
      });
    },
    bindEmail: function (email) {
      return api("/api/bind-email", "POST", { email: email }).then(function (r) {
        if (!r.ok) return r.error;
        adopt(r);
        return null;
      });
    },
    addPost: function () {
      return api("/api/add-post", "POST").then(adopt);
    },
    addReply: function () {
      return api("/api/add-reply", "POST").then(adopt);
    },

    requestReset: function (name, email) {
      return api("/api/request-reset", "POST", { name: name, email: email }).then(function (r) {
        return r.ok ? null : r.error;
      });
    },
    resetPassword: function (name, code, newPass) {
      return api("/api/reset-password", "POST", { name: name, code: code, newPass: newPass }).then(function (r) {
        return r.ok ? null : r.error;
      });
    },

    /* ---------- 导航用户区 ---------- */
    renderUserArea: function () {
      var slot = document.getElementById("userArea");
      if (!slot) return;
      var me = this.currentUser();
      if (me) {
        slot.innerHTML =
          '<a class="user-chip" href="profile.html" title="个人中心">' +
          '<span class="user-avatar" style="background:' + window.__avColor(me.name) + '">' +
          me.name.charAt(0).toUpperCase() + "</span><span>" + esc(me.name) + "</span>" +
          '<span class="user-gold">🪙 ' + (me.profile.curr.ingot || 0) + "</span></a>";
      } else {
        slot.innerHTML =
          '<button class="btn btn-sm" id="loginBtn">登录</button>' +
          '<button class="btn btn-sm btn-primary" id="regBtn">注册</button>';
        document.getElementById("loginBtn").onclick = function () { Auth.showDialog("login"); };
        document.getElementById("regBtn").onclick = function () { Auth.showDialog("reg"); };
      }
    },

    /* ---------- 登录/注册/找回密码 对话框 ---------- */
    ensureDialog: function () {
      if (document.getElementById("authDialog")) return;
      var d = document.createElement("dialog");
      d.id = "authDialog";
      d.className = "dialog";
      d.innerHTML =
        '<form id="authForm"><h2 id="authTitle">登录</h2>' +
        '<p class="form-err" id="authErr"></p>' +
        '<p class="form-ok" id="authOk"></p>' +
        '<label id="lUser">用户名<input id="aUser" type="text" maxlength="16" autocomplete="username"></label>' +
        '<label id="lEmail">邮箱（选填，用于找回密码）<input id="aEmail" type="email" placeholder="you@example.com"></label>' +
        '<label id="lCode" hidden>邮箱验证码<input id="aCode" type="text" maxlength="6" inputmode="numeric"></label>' +
        '<label id="lPass">密码<input id="aPass" type="password" autocomplete="current-password"></label>' +
        '<label id="lPass2" hidden>确认新密码<input id="aPass2" type="password"></label>' +
        '<div class="dialog-links"><a href="javascript:void 0" id="forgotLink" hidden>忘记密码？</a></div>' +
        '<div class="dialog-actions"><button type="button" class="btn" id="authCancel">取消</button>' +
        '<button type="submit" class="btn btn-primary" id="authSubmit">登录</button></div></form>';
      document.body.appendChild(d);
      document.getElementById("authCancel").onclick = function () { d.close(); };
      document.getElementById("forgotLink").onclick = function () { Auth._mode("reset"); };
      document.getElementById("authForm").onsubmit = function (e) {
        e.preventDefault();
        var mode = d.dataset.mode;
        var name = document.getElementById("aUser").value;
        var pass = document.getElementById("aPass").value;
        var email = document.getElementById("aEmail").value;
        var errEl = document.getElementById("authErr"), okEl = document.getElementById("authOk");
        errEl.textContent = ""; okEl.textContent = "";

        if (mode === "login") {
          Auth.login(name, pass).then(function (err) {
            if (err) errEl.textContent = err;
            else {
              d.close();
              Auth.renderUserArea();
            }
          });
        } else if (mode === "reg") {
          Auth.register(name, pass, email).then(function (err) {
            if (err) errEl.textContent = err;
            else {
              d.close();
              Auth._mode("login");
              Auth.renderUserArea();
            }
          });
        } else if (mode === "reset") {
          Auth.requestReset(name, email).then(function (err) {
            if (err) errEl.textContent = err;
            else {
              Auth._mode("reset2");
              okEl.innerHTML = "验证码已发送至绑定邮箱（10 分钟内有效），请查收。";
              document.getElementById("aCode").focus();
            }
          });
        } else if (mode === "reset2") {
          if (pass !== document.getElementById("aPass2").value) {
            errEl.textContent = "两次输入的新密码不一致";
          } else {
            Auth.resetPassword(name, document.getElementById("aCode").value, pass).then(function (err) {
              if (err) errEl.textContent = err;
              else {
                d.close();
                Auth._mode("login");
                Auth.renderUserArea();
              }
            });
          }
        }
      };
    },
    _mode: function (mode) {
      var d = document.getElementById("authDialog");
      if (!d) return;
      d.dataset.mode = mode;
      var titles = { login: "登录", reg: "注册账号", reset: "找回密码 · 第 1 步：验证身份", reset2: "找回密码 · 第 2 步：设置新密码" };
      var submits = { login: "登录", reg: "注册", reset: "发送验证码", reset2: "重置密码" };
      document.getElementById("authTitle").textContent = titles[mode];
      document.getElementById("authSubmit").textContent = submits[mode];
      document.getElementById("authErr").textContent = "";
      document.getElementById("authOk").textContent = "";
      document.getElementById("lEmail").hidden = !(mode === "reg" || mode === "reset");
      document.getElementById("aEmail").required = (mode === "reset");
      document.getElementById("lCode").hidden = (mode !== "reset2");
      document.getElementById("lPass2").hidden = (mode !== "reset2");
      document.getElementById("forgotLink").hidden = (mode !== "login");
      document.getElementById("aUser").value = "";
      document.getElementById("aEmail").value = "";
      document.getElementById("aCode").value = "";
      document.getElementById("aPass").value = "";
      document.getElementById("aPass2").value = "";
      var passLabel = document.getElementById("lPass");
      passLabel.childNodes[0].textContent = { login: "密码", reg: "设置密码（至少 6 位）", reset: "（此步不需要密码）", reset2: "新密码（至少 6 位）" }[mode];
      passLabel.hidden = false;
      d.showModal();
    },
    showDialog: function (mode) {
      this.ensureDialog();
      this._mode(mode);
    },

    /* ---------- 页面门禁：未登录时插入登录墙并返回 false ---------- */
    requireAuth: function () {
      if (this.current()) return true;
      var main = document.querySelector("main");
      if (!main) return false;
      var gate = window.renderGate();
      if (gate) {
        Array.prototype.forEach.call(main.children, function (c) { c.style.display = "none"; });
        main.appendChild(gate);
        document.getElementById("gateLogin").onclick = function () { Auth.showDialog("login"); };
        document.getElementById("gateReg").onclick = function () { Auth.showDialog("reg"); };
      }
      document.addEventListener("auth-changed", function () { location.reload(); });
      return false;
    }
  };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  window.__avColor = function (name) {
    var h = 0;
    for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
    return "hsl(" + h + ",55%,52%)";
  };

  window.Auth = Auth;
  document.addEventListener("DOMContentLoaded", function () { Auth.renderUserArea(); });
})();
