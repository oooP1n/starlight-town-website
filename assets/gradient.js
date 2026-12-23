/* 星光小镇官网 — 渐变文字生成器（Minecraft 渐变颜色工具）
   纯前端实现：颜色插值 + 多格式导出，无需后端。
   格式覆盖：原版 / 聊天 / 控制台 / BBCode / MiniMessage / CMI /
   EasyLib / Tellraw-JSON / RoseGarden-TrMenu / MineDown / HEX。 */
(function () {
  "use strict";

  var STYLES = [
    { id: "bold", name: "粗体", v: "\u00a7l", mm: "bold", bb: "b", md: "b", json: "bold" },
    { id: "italic", name: "斜体", v: "\u00a7o", mm: "italic", bb: "i", md: "i", json: "italic" },
    { id: "underline", name: "下划线", v: "\u00a7n", mm: "underlined", bb: "u", md: "u", json: "underlined" },
    { id: "strike", name: "删除线", v: "\u00a7m", mm: "strikethrough", bb: "s", md: "s", json: "strikethrough" },
    { id: "magic", name: "混淆", v: "\u00a7k", mm: "obfuscated", bb: "o", md: "o", json: "obfuscated" }
  ];

  var $ = function (id) { return document.getElementById(id); };

  function parseHex(h) {
    h = String(h || "").replace("#", "").trim();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16)
    };
  }
  function toHex(c) {
    var ch = function (v) { return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"); };
    return "#" + ch(c.r) + ch(c.g) + ch(c.b);
  }
  function lerpColor(a, b, t) {
    return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t };
  }
  function gradientColors(c1, c2, text) {
    var len = text.length, out = [];
    for (var i = 0; i < len; i++) {
      var t = len <= 1 ? 0 : i / (len - 1);
      out.push(lerpColor(c1, c2, t));
    }
    return out;
  }
  function hex6(c, upper) {
    var s = toHex(c).slice(1);
    return upper ? s.toUpperCase() : s;
  }
  function hexDigits(c, sep, upper) {
    var h = hex6(c, upper);
    var out = "";
    for (var i = 0; i < 6; i++) out += sep + h[i];
    return out;
  }

  function selectedStyles() {
    return STYLES.filter(function (s) {
      var el = $("style-" + s.id);
      return el && el.classList.contains("on");
    });
  }

  /* ---------- 格式生成器 ---------- */
  var FORMATS = [
    {
      id: "vanilla",
      name: "原版 (\u00a7x\u00a7R\u00a7R\u00a7G\u00a7G\u00a7B\u00a7B)",
      desc: "书名 / 告示牌 / 铁砧改名 / MOTD，逐字十六进制颜色码。",
      gen: function (colors, text, styles) {
        var pre = styles.map(function (s) { return s.v; }).join("");
        var out = "";
        for (var i = 0; i < text.length; i++) out += pre + "\u00a7x" + hexDigits(colors[i], "\u00a7", false) + text[i];
        return out;
      }
    },
    {
      id: "ampersand",
      name: "原版 (&x&R&R&G&G&B&B)",
      desc: "与上一条相同，但用 & 代替 \u00a7，适用于需要 & 前缀的插件配置。",
      gen: function (colors, text, styles) {
        var pre = styles.map(function (s) { return s.v.replace(/\u00a7/g, "&"); }).join("");
        var out = "";
        for (var i = 0; i < text.length; i++) out += pre + "&x" + hexDigits(colors[i], "&", false) + text[i];
        return out;
      }
    },
    {
      id: "chat",
      name: "聊天 (<#RRGGBB>)",
      desc: "Paper 1.16+ 聊天 / 标题 / 行动栏，Adventure 十六进制格式。",
      gen: function (colors, text, styles) {
        var pre = styles.map(function (s) { return "<" + s.mm + ">"; }).join("");
        var out = pre;
        for (var i = 0; i < text.length; i++) out += "<#" + hex6(colors[i], false) + ">" + text[i];
        return out;
      }
    },
    {
      id: "console",
      name: "控制台 (\u00a7x\u00a7R\u00a7R\u00a7G\u00a7G\u00a7B\u00a7B)",
      desc: "服务器控制台 / 插件日志输出，使用 \u00a7 原版颜色码。",
      gen: function (colors, text, styles) {
        var pre = styles.map(function (s) { return s.v; }).join("");
        var out = "";
        for (var i = 0; i < text.length; i++) out += pre + "\u00a7x" + hexDigits(colors[i], "\u00a7", false) + text[i];
        return out;
      }
    },
    {
      id: "bbcode",
      name: "BBCode ([COLOR=#RRGGBB])",
      desc: "论坛发帖（mcbbs 风格），每字 [color=#RRGGBB] 包裹。",
      gen: function (colors, text, styles) {
        var pre = styles.map(function (s) { return "[" + s.bb + "]"; }).join("");
        var out = pre;
        for (var i = 0; i < text.length; i++) out += "[color=#" + hex6(colors[i], false) + "]" + text[i] + "[/color]";
        return out;
      }
    },
    {
      id: "minimessage",
      name: "MiniMessage (<gradient:#A:#B>)",
      desc: "Paper 原生 MiniMessage，一个标签声明起始与结束色。",
      gen: function (colors, text, styles) {
        var a = hex6(colors[0], false), b = hex6(colors[colors.length - 1], false);
        var pre = styles.map(function (s) { return "<" + s.mm + ">"; }).join("");
        var post = styles.slice().reverse().map(function (s) { return "</" + s.mm + ">"; }).join("");
        return "<gradient:#" + a + ":#" + b + ">" + pre + text + post + "</gradient>";
      }
    },
    {
      id: "cmi",
      name: "CMI ({#RRGGBB})",
      desc: "CMI 插件的十六进制颜色格式，逐字 {#RRGGBB}。",
      gen: function (colors, text, styles) {
        var out = "";
        for (var i = 0; i < text.length; i++) out += "{#" + hex6(colors[i], false) + "}" + text[i];
        return out;
      }
    },
    {
      id: "easylib",
      name: "EasyLib (<#RRGGBB>)",
      desc: "EasyLib 颜色标签，逐字 <#RRGGBB> 前缀。",
      gen: function (colors, text, styles) {
        var out = "";
        for (var i = 0; i < text.length; i++) out += "<#" + hex6(colors[i], false) + ">" + text[i];
        return out;
      }
    },
    {
      id: "json",
      name: "Tellraw/JSON",
      desc: "命令方块 / tellraw / title 用的原始 JSON 文本组件。",
      gen: function (colors, text, styles) {
        var arr = [];
        for (var i = 0; i < text.length; i++) {
          var o = { text: text[i], color: "#" + hex6(colors[i], false) };
          styles.forEach(function (s) { o[s.json] = true; });
          arr.push(o);
        }
        return JSON.stringify(arr);
      }
    },
    {
      id: "rosegarden",
      name: "RoseGarden / TrMenu (<g:#A:#B>)",
      desc: "RoseGarden 渐变标签，TrMenu 菜单文本可用。",
      gen: function (colors, text, styles) {
        var a = hex6(colors[0], false), b = hex6(colors[colors.length - 1], false);
        var pre = styles.map(function (s) { return "<" + s.mm + ">"; }).join("");
        var post = styles.slice().reverse().map(function (s) { return "</" + s.mm + ">"; }).join("");
        return "<g:#" + a + ":#" + b + ">" + pre + text + post + "</g>";
      }
    },
    {
      id: "minedown",
      name: "MineDown ([#A](#rrggbb-#rrggbb))",
      desc: "MineDown 渐变语法（占位 / 插件格式）。",
      gen: function (colors, text, styles) {
        var a = hex6(colors[0], false), b = hex6(colors[colors.length - 1], false);
        var pre = styles.map(function (s) { return "[" + s.md + "]"; }).join("");
        return pre + "[#" + a + "](#" + a + "-#" + b + ")" + text;
      }
    },
    {
      id: "hexupper",
      name: "HEX 大写",
      desc: "仅导出每个字符的颜色十六进制值，方便二次加工。",
      gen: function (colors, text, styles) {
        return colors.map(function (c) { return "#" + hex6(c, true); }).join(" ");
      }
    }
  ];

  window.__GRADIENT_FORMATS__ = FORMATS.map(function (f) {
    return { name: f.name, desc: f.desc };
  });

  /* ---------- 渲染 ---------- */
  var state = { text: "", color1: "#ffd166", color2: "#ef476f", format: "vanilla" };

  function readState() {
    state.text = ($("textInput") || {}).value || "";
    state.color1 = ($("color1") || {}).value || "#ffd166";
    state.color2 = ($("color2") || {}).value || "#ef476f";
    state.format = ($("formatSelect") || {}).value || "vanilla";
  }

  function renderPreview(colors, text) {
    var box = $("preview");
    if (!box) return;
    box.innerHTML = "";
    var styles = selectedStyles();
    for (var i = 0; i < text.length; i++) {
      var sp = document.createElement("span");
      sp.className = "gchar";
      sp.textContent = text[i] === " " ? "\u00a0" : text[i];
      sp.style.color = toHex(colors[i]);
      styles.forEach(function (s) {
        if (s.id === "bold") sp.style.fontWeight = "700";
        if (s.id === "italic") sp.style.fontStyle = "italic";
        if (s.id === "underline") sp.style.textDecoration = "underline";
        if (s.id === "strike") sp.style.textDecoration = "line-through";
        if (s.id === "magic") sp.classList.add("magic");
      });
      if (text[i] === "\n") sp.textContent = "\n";
      box.appendChild(sp);
    }
    if (!text) box.innerHTML = '<span class="preview-placeholder">输入文字后实时预览渐变效果…</span>';
  }

  function renderOutput(colors, text) {
    var fmt = null;
    for (var i = 0; i < FORMATS.length; i++) if (FORMATS[i].id === state.format) fmt = FORMATS[i];
    var out = $("output");
    var hint = $("formatHint");
    if (!out) return;
    if (!text) { out.value = ""; if (hint) hint.textContent = ""; return; }
    var styles = selectedStyles();
    var result = fmt ? fmt.gen(colors, text, styles) : "";
    out.value = result;
    if (hint) hint.textContent = fmt ? fmt.desc : "";
  }

  function render() {
    readState();
    var c1 = parseHex(state.color1) || { r: 255, g: 209, b: 102 };
    var c2 = parseHex(state.color2) || { r: 239, g: 71, b: 111 };
    var colors = gradientColors(c1, c2, state.text);
    renderPreview(colors, state.text);
    renderOutput(colors, state.text);
    var count = $("charCount");
    if (count) count.textContent = state.text.length + " 字符";
  }

  function copyOutput() {
    var out = $("output");
    if (!out || !out.value) return;
    var btn = $("copyBtn");
    function done() {
      if (!btn) return;
      btn.classList.add("copied");
      var lbl = btn.querySelector("span");
      if (lbl) lbl.textContent = "已复制 ✓";
      setTimeout(function () {
        btn.classList.remove("copied");
        if (lbl) lbl.textContent = "复制结果";
      }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(out.value).then(done, done);
    else done();
  }

  function swapColors() {
    var a = $("color1"), b = $("color2");
    var t = a.value; a.value = b.value; b.value = t;
    render();
  }

  function buildStyleChips() {
    var wrap = $("styleChips");
    if (!wrap) return;
    STYLES.forEach(function (s) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.id = "style-" + s.id;
      b.textContent = s.name;
      b.setAttribute("aria-pressed", "false");
      b.onclick = function () {
        b.classList.toggle("on");
        b.setAttribute("aria-pressed", b.classList.contains("on") ? "true" : "false");
        render();
      };
      wrap.appendChild(b);
    });
  }

  function buildFormatSelect() {
    var sel = $("formatSelect");
    if (!sel) return;
    FORMATS.forEach(function (f) {
      var o = document.createElement("option");
      o.value = f.id;
      o.textContent = f.name;
      sel.appendChild(o);
    });
  }

  function init() {
    buildStyleChips();
    buildFormatSelect();
    var textInput = $("textInput");
    if (textInput) textInput.addEventListener("input", render);
    var c1 = $("color1"), c2 = $("color2");
    if (c1) c1.addEventListener("input", render);
    if (c2) c2.addEventListener("input", render);
    var sel = $("formatSelect");
    if (sel) sel.addEventListener("change", render);
    var swap = $("swapColors");
    if (swap) swap.addEventListener("click", swapColors);
    var copy = $("copyBtn");
    if (copy) copy.addEventListener("click", copyOutput);
    render();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
