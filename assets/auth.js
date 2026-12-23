/* 星光小镇 — 账号系统（纯前端演示，localStorage 存储）
   生产部署时应替换为后端 API（密码哈希+服务端会话）。
   货币体系（参考社区论坛惯例，自定数值）：
   金粒（活跃积分，发帖回帖获得）· 金锭（通用货币，9金粒=1金锭）
   钻石（高级货币，签到/荣誉获得）· 绿宝石（商城道具货币，预留） */
(function () {
  "use strict";

  var USERS_KEY = "site-users";
  var SESSION_KEY = "site-session";

  function loadUsers() {
    try {
      var d = JSON.parse(localStorage.getItem(USERS_KEY));
      if (d && typeof d === "object" && !Array.isArray(d)) {
        var clean = {};
        for (var k in d) {
          if (Object.prototype.hasOwnProperty.call(d, k) && d[k] && typeof d[k] === "object") clean[k] = d[k];
        }
        return clean;
      }
    } catch (e) {}
    return {};
  }
  function saveUsers(u) { localStorage.setItem(USERS_KEY, JSON.stringify(u)); }

  function hash(str) {
    /* 演示用哈希；非密码学安全，仅避免明文存储 */
    var h = 5381;
    for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return "h" + h.toString(16);
  }

  var Auth = {
    CURRENCIES: [
      { key: "gold",    name: "金粒",   icon: "✨" },
      { key: "ingot",   name: "金锭",   icon: "🪙" },
      { key: "diamond", name: "钻石",   icon: "💎" },
      { key: "emerald", name: "绿宝石", icon: "🟢" }
    ],

    users: function () { return loadUsers(); },

    hasUser: function (name) {
      return Object.prototype.hasOwnProperty.call(loadUsers(), name);
    },

    current: function () {
      try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { return null; }
    },
    currentUser: function () {
      var s = this.current();
      if (!s) return null;
      var u = loadUsers()[s.name];
      return u ? { name: s.name, profile: u } : null;
    },
    login: function (name, pass) {
      var users = loadUsers();
      var u = this.hasUser(name) ? users[name] : null;
      if (!u || u.pass !== hash(pass)) return "用户名或密码错误";
      localStorage.setItem(SESSION_KEY, JSON.stringify({ name: name, at: Date.now() }));
      return null;
    },
    register: function (name, pass) {
      name = name.trim();
      if (!name || name.length < 2 || name.length > 16) return "用户名需 2-16 个字符";
      if (!/^[A-Za-z0-9_\u4e00-\u9fa5]+$/.test(name)) return "用户名只能含中文、字母、数字、下划线";
      if (!pass || pass.length < 6) return "密码至少 6 位";
      var users = loadUsers();
      if (this.hasUser(name)) return "该用户名已被注册";
      users[name] = {
        pass: hash(pass),
        created: Date.now(),
        curr: { gold: 20, ingot: 2, diamond: 0, emerald: 0 },
        signin: "",          /* 最近签到日期 YYYY-MM-DD */
        posts: 0, replies: 0,
        title: "新手上路",
        badges: []
      };
      saveUsers(users);
      localStorage.setItem(SESSION_KEY, JSON.stringify({ name: name, at: Date.now() }));
      return null;
    },
    logout: function () { localStorage.removeItem(SESSION_KEY); },

    update: function (mutator) {
      var s = this.current();
      if (!s) return;
      var users = loadUsers();
      if (this.hasUser(s.name)) { mutator(users[s.name]); saveUsers(users); }
    },
    award: function (curr, n) {
      this.update(function (u) { u.curr[curr] = (u.curr[curr] || 0) + n; });
    },
    addPost: function () {
      this.update(function (u) { u.posts++; u.curr.gold += 5; u.curr.ingot += 1; });
    },
    addReply: function () {
      this.update(function (u) { u.replies++; u.curr.gold += 2; });
    },

    /* ---------- 邮箱绑定与密码重置 ----------
       演示版：验证码在前端生成并直接提示（模拟邮件送达）。
       生产部署：requestReset 应改为调用后端 API，由 SMTP/邮件服务下发验证码。 */
    _resetCodes: {},   /* name -> {code, expire} */

    bindEmail: function (email) {
      email = email.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "邮箱格式不正确";
      var users = loadUsers(), s = this.current();
      for (var k in users) {
        if (Object.prototype.hasOwnProperty.call(users, k) && users[k].email === email && k !== s.name) {
          return "该邮箱已被其他账号绑定";
        }
      }
      this.update(function (u) { u.email = email; });
      return null;
    },
    requestReset: function (name, email) {
      var u = this.hasUser(name.trim()) ? loadUsers()[name.trim()] : null;
      if (!u) return "用户不存在";
      if (!u.email) return "该账号尚未绑定邮箱";
      if (u.email !== email.trim()) return "邮箱与账号不匹配";
      var code = String(Math.floor(100000 + Math.random() * 900000));
      this._resetCodes[name.trim()] = { code: code, expire: Date.now() + 10 * 6e4 };
      /* 演示版：真实环境此码通过邮件发送，绝不返回给页面 */
      return { ok: true, demoCode: code };
    },
    resetPassword: function (name, code, newPass) {
      var rec = this._resetCodes[name.trim()];
      if (!rec || rec.expire < Date.now()) return "验证码已失效，请重新获取";
      if (rec.code !== code.trim()) return "验证码错误";
      if (!newPass || newPass.length < 6) return "新密码至少 6 位";
      var users = loadUsers();
      if (!this.hasUser(name.trim())) return "用户不存在";
      users[name.trim()].pass = hash(newPass);
      saveUsers(users);
      delete this._resetCodes[name.trim()];
      return null;
    },

    today: function () {
      var d = new Date();
      return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
    },
    signIn: function () {
      var msg = null;
      this.update(function (u) {
        if (u.signin === Auth.today()) { msg = "今天已签到过啦"; return; }
        u.signin = Auth.today();
        u.curr.gold += 5; u.curr.diamond += 1;
        msg = "签到成功：+5 金粒 +1 钻石";
      });
      return msg;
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
        var errEl = document.getElementById("authErr"), okEl = document.getElementById("authOk");
        errEl.textContent = ""; okEl.textContent = "";
        var err = null;
        if (mode === "login") {
          err = Auth.login(name, pass);
        } else if (mode === "reg") {
          err = Auth.register(name, pass);
          if (!err) {
            var email = document.getElementById("aEmail").value;
            if (email) {
              var eErr = Auth.bindEmail(email);
              if (eErr) err = "注册成功，但邮箱绑定失败：" + eErr + "（可稍后在个人中心绑定）";
            }
          }
        } else if (mode === "reset") {
          var r = Auth.requestReset(name, document.getElementById("aEmail").value);
          if (typeof r === "string") err = r;
          else {
            Auth._mode("reset2");
            okEl.innerHTML = "验证码已发送至绑定邮箱。<br><b>演示环境直接显示验证码：" + r.demoCode + "</b>（10 分钟内有效；正式版由邮件下发）";
            document.getElementById("aCode").focus();
            return;
          }
        } else if (mode === "reset2") {
          if (pass !== document.getElementById("aPass2").value) err = "两次输入的新密码不一致";
          else {
            err = Auth.resetPassword(name, document.getElementById("aCode").value, pass);
            if (!err) {
              d.close();
              Auth._mode("login");
              Auth.renderUserArea();
              document.dispatchEvent(new CustomEvent("auth-changed"));
              return;
            }
          }
        }
        if (err) errEl.textContent = err;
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
