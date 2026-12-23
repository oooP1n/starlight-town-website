/* 星光小镇 — 论坛引擎（参数化：按 body[data-forum] 挂载不同站点）
   纯前端演示，localStorage 存储；生产替换为后端 API。
   <body data-forum="server|mc"> 决定版块与存储键。发帖/回帖自动发放论坛货币。 */
(function () {
  "use strict";

  var CONFIGS = {
    server: {
      store: "forum-threads-server",
      sections: [
        { id: "announcements", name: "公告" },
        { id: "guide", name: "攻略" },
        { id: "trade", name: "交易" },
        { id: "bug", name: "反馈" },
        { id: "chat", name: "灌水" }
      ],
      seed: [
        { id: "s3", section: "announcements", title: "收藏品体系正式上线", author: "管理组", time: Date.now() - 36e5 * 5, views: 214, replies: [
          { author: "Steve", time: Date.now() - 36e5 * 3, body: "神奕宝箱开了 40 把，终于出货了！" }
        ], body: "遗宝 / 神奕收藏品宝箱已就位：\n· 传说池 0.67%，池内 9 件均分\n· 神奕收藏钥匙为虚拟钥匙，MinePay 10 元/把，两箱同价\n祝各位好运。" },
        { id: "s2", section: "announcements", title: "插件版本更新说明（7 个）", author: "管理组", time: Date.now() - 36e5 * 30, views: 158, replies: [], body: "CoreProtect 24.1、DeathMessages 1.4.21-Modern、PlayerTitle 5.6.0-free 等已完成更新，下次重启后生效。PlayerTitle 跨大版本，旧称号配置可能需要迁移，请留意。" },
        { id: "s1", section: "guide", title: "御魂镶嵌入门：开孔、选择与收益", author: "老玩家A", time: Date.now() - 36e5 * 60, views: 342, replies: [
          { author: "新手B", time: Date.now() - 36e5 * 20, body: "讲得很清楚，请问镶嵌成功率在哪里看？" }
        ], body: "简单梳理一下御魂体系：\n1. 每件传说装备自带 6 个御魂孔\n2. 镶嵌有成功率，失败材料不返还（注意留底）\n3. 套装凑满 4 件触发套装技能\n欢迎补充。" }
      ]
    },
    mc: {
      store: "forum-threads-mc",
      sections: [
        { id: "news", name: "块讯资讯" },
        { id: "resource", name: "资源分享" },
        { id: "qa", name: "你问我答" },
        { id: "build", name: "创世匠艺" },
        { id: "mod", name: "模组整合" },
        { id: "mp", name: "多人联机" },
        { id: "chat", name: "茶馆灌水" }
      ],
      seed: [
        { id: "m1", section: "news", title: "【示例帖】欢迎来到星光小镇 MC 论坛", author: "管理组", time: Date.now() - 36e5 * 2, views: 66, replies: [], body: "这里是面向全体 Minecraft 玩家的综合社区。\n版块：块讯资讯 / 资源分享 / 你问我答 / 创世匠艺 / 模组整合 / 多人联机 / 茶馆灌水。\n发帖、回帖均可获得论坛货币（金粒/金锭），每日签到另有钻石奖励。" }
      ]
    }
  };

  var cfg = CONFIGS[document.body.dataset.forum];
  if (!cfg) return;

  function load() {
    try { var d = JSON.parse(localStorage.getItem(cfg.store)); if (Array.isArray(d)) return d; } catch (e) {}
    return cfg.seed.slice();
  }
  function save(arr) { localStorage.setItem(cfg.store, JSON.stringify(arr)); }
  var threads = load();

  var currentSection = "all";
  var currentThread = null;

  function secName(id) {
    for (var i = 0; i < cfg.sections.length; i++)
      if (cfg.sections[i].id === id) return cfg.sections[i].name;
    return id;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmtTime(ms) {
    var d = new Date(ms), diff = (Date.now() - ms) / 6e4;
    if (diff < 1) return "刚刚";
    if (diff < 60) return Math.floor(diff) + " 分钟前";
    if (diff < 1440) return Math.floor(diff / 60) + " 小时前";
    return (d.getMonth() + 1) + "-" + d.getDate();
  }

  var listEl = document.getElementById("threadList");
  var tabsEl = document.getElementById("sectionTabs");
  var sideEl = document.getElementById("sideSections");
  var emptyEl = document.getElementById("emptyHint");

  function renderTabs() {
    tabsEl.innerHTML = "";
    [{ id: "all", name: "全部" }].concat(cfg.sections).forEach(function (s) {
      var b = document.createElement("button");
      b.className = "tab" + (s.id === currentSection ? " active" : "");
      b.textContent = s.name;
      b.onclick = function () { currentSection = s.id; renderTabs(); renderList(); };
      tabsEl.appendChild(b);
    });
  }
  function renderSide() {
    sideEl.innerHTML = "";
    cfg.sections.forEach(function (s) {
      var li = document.createElement("li");
      var n = threads.filter(function (t) { return t.section === s.id; }).length;
      li.innerHTML = "<b>" + s.name + "</b> · " + n + " 帖";
      li.onclick = function () { currentSection = s.id; renderTabs(); renderList(); window.scrollTo(0, 0); };
      sideEl.appendChild(li);
    });
  }
  function renderStats() {
    var el = document.getElementById("forumStats");
    if (!el) return;
    var replies = threads.reduce(function (a, t) { return a + (t.replies ? t.replies.length : 0); }, 0);
    var views = threads.reduce(function (a, t) { return a + (t.views || 0); }, 0);
    el.innerHTML =
      '<div class="stat"><b>' + threads.length + '</b><span>主题</span></div>' +
      '<div class="stat"><b>' + replies + '</b><span>回复</span></div>' +
      '<div class="stat"><b>' + views + '</b><span>浏览</span></div>' +
      '<div class="stat"><b>' + cfg.sections.length + '</b><span>版块</span></div>';
  }

  function renderList() {
    if (currentThread) return;
    var q = (document.getElementById("searchBox") || {}).value || "";
    q = q.trim().toLowerCase();
    var arr = threads.filter(function (t) {
      if (currentSection !== "all" && t.section !== currentSection) return false;
      if (q && (t.title + " " + t.body).toLowerCase().indexOf(q) === -1) return false;
      return true;
    }).sort(function (a, b) { return b.time - a.time; });

    listEl.innerHTML = "";
    emptyEl.hidden = arr.length > 0;
    arr.forEach(function (t) {
      var row = document.createElement("div");
      row.className = "thread-row";
      row.innerHTML =
        '<div class="thread-avatar" style="background:' + window.__avColor(t.author) + '">' +
        t.author.charAt(0).toUpperCase() + "</div>" +
        '<div class="thread-body"><h3>' + esc(t.title) + "</h3>" +
        '<div class="thread-meta"><span class="sec">' + esc(secName(t.section)) + "</span><span>" +
        esc(t.author) + "</span><span>" + fmtTime(t.time) + "</span></div></div>" +
        '<div class="thread-stats"><b>' + (t.replies ? t.replies.length : 0) + "</b>回复 · " + (t.views || 0) + "浏览</div>";
      row.onclick = function () {
        t.views = (t.views || 0) + 1; save(threads); renderDetail(t);
      };
      listEl.appendChild(row);
    });
    renderStats(); renderSide();
  }

  function renderDetail(t) {
    currentThread = t;
    emptyEl.hidden = true;
    var repliesHtml = t.replies.map(function (r, i) {
      return '<div class="reply-item"><div class="thread-avatar av-sm" style="background:' + window.__avColor(r.author) + '">' +
        r.author.charAt(0).toUpperCase() + "</div><div>" +
        '<div class="who">' + esc(r.author) + " · " + fmtTime(r.time) + " · " + (i + 1) + "楼</div>" +
        '<div class="thread-content">' + esc(r.body) + "</div></div></div>";
    }).join("");
    listEl.innerHTML =
      '<a class="link back-link" href="javascript:void 0" id="backBtn">← 返回列表</a>' +
      '<article class="thread-detail"><h2>' + esc(t.title) + "</h2>" +
      '<div class="thread-meta"><span class="sec">' + esc(secName(t.section)) + "</span><span>" +
      esc(t.author) + "</span><span>" + fmtTime(t.time) + "</span><span>" + (t.views || 0) + " 浏览</span></div>" +
      '<div class="thread-content">' + esc(t.body) + "</div>" +
      repliesHtml +
      '<div class="reply-item"><div class="who">回复本帖（+2 金粒）</div>' +
      '<textarea id="replyBody" class="reply-box" rows="3" placeholder="友善发言…"></textarea>' +
      '<button class="btn btn-primary btn-sm" id="replyBtn">回复</button></div></article>';
    document.getElementById("backBtn").onclick = function () { currentThread = null; renderList(); };
    document.getElementById("replyBtn").onclick = function () {
      var ta = document.getElementById("replyBody");
      var body = ta.value.trim();
      if (!body) return;
      var me = Auth.currentUser();
      t.replies.push({ author: me ? me.name : "游客", time: Date.now(), body: body });
      save(threads);
      if (Auth.current()) Auth.addReply();
      renderDetail(t);
    };
    window.scrollTo(0, 0);
  }

  /* 发帖 */
  var dlg = document.getElementById("newThreadDialog");
  document.getElementById("newThreadBtn").addEventListener("click", function () {
    document.getElementById("ntSection").innerHTML = cfg.sections.map(function (s) {
      return '<option value="' + s.id + '">' + s.name + "</option>";
    }).join("");
    dlg.showModal();
  });
  document.getElementById("ntCancel").addEventListener("click", function () { dlg.close(); });
  document.getElementById("newThreadForm").addEventListener("submit", function () {
    var t = {
      id: "t" + Date.now(),
      section: document.getElementById("ntSection").value,
      title: document.getElementById("ntTitle").value.trim(),
      body: document.getElementById("ntBody").value.trim(),
      author: (Auth.currentUser() || {}).name || "游客",
      time: Date.now(), views: 1, replies: []
    };
    if (!t.title || !t.body) return;
    threads.push(t);
    save(threads);
    if (Auth.current()) Auth.addPost();
    currentSection = "all"; renderTabs(); renderList();
  });
  document.getElementById("searchBox").addEventListener("input", renderList);

  document.addEventListener("auth-changed", function () {
    /* 登录后奖励提示由个人中心结算，这里仅刷新视图 */
  });

  renderTabs(); renderList();
})();
