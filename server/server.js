/* 星光小镇官网后端
   - 静态托管 + 账号 API
   - 玩家数据存 JSON 文件（data/users.json，小白可直接打开看）
   - 密码用 bcrypt 哈希，登录态用 JWT
   - 验证码通过 QQ 邮箱 SMTP 发送（未配置时返回明确错误） */
"use strict";

const path = require("path");
const fs = require("fs");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
require("dotenv").config();

const app = express();
app.use(express.json({ limit: "64kb" }));

const PORT = Number(process.env.PORT || 3000);
const STATIC_DIR = path.resolve(process.env.STATIC_DIR || path.join(__dirname, ".."));
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, "data"));
const USERS_FILE = path.join(DATA_DIR, "users.json");
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";

fs.mkdirSync(DATA_DIR, { recursive: true });

/* ---------- 数据文件读写 ---------- */
let db = { users: {} };
function load() {
  try {
    const raw = fs.readFileSync(USERS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && parsed.users && typeof parsed.users === "object") {
      const users = Object.create(null);
      for (const k in parsed.users) {
        if (Object.prototype.hasOwnProperty.call(parsed.users, k) && parsed.users[k] && typeof parsed.users[k] === "object") {
          users[k] = parsed.users[k];
        }
      }
      db = { users: users };
      return;
    }
  } catch (e) {}
  db = { users: Object.create(null) };
  save();
}
function save() {
  fs.writeFileSync(USERS_FILE, JSON.stringify(db, null, 2), "utf8");
}
load();

/* ---------- 校验规则 ---------- */
function validName(name) {
  name = String(name || "").trim();
  if (!name || name.length < 2 || name.length > 16) return "用户名需 2-16 个字符";
  if (!/^[A-Za-z0-9_\u4e00-\u9fa5]+$/.test(name)) return "用户名只能含中文、字母、数字、下划线";
  return null;
}
function validPass(pass) {
  if (!pass || String(pass).length < 6) return "密码至少 6 位";
  return null;
}
function validEmail(email) {
  email = String(email || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "邮箱格式不正确";
  return null;
}

/* ---------- 工具 ---------- */
function publicUser(u) {
  const copy = Object.assign({}, u);
  delete copy.pass;
  return copy;
}
function findUser(name) {
  name = String(name || "").trim();
  if (!Object.prototype.hasOwnProperty.call(db.users, name)) return null;
  const u = db.users[name];
  return u && typeof u === "object" ? u : null;
}
function signToken(name) {
  return jwt.sign({ name: name }, JWT_SECRET, { expiresIn: "30d" });
}
function authName(req) {
  const h = req.headers.authorization || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  try {
    const d = jwt.verify(m[1], JWT_SECRET);
    return d && d.name ? d.name : null;
  } catch (e) {
    return null;
  }
}
function newUser(name, pass, email) {
  const u = {
    pass: bcrypt.hashSync(String(pass), 10),
    email: email || "",
    created: Date.now(),
    curr: { gold: 20, ingot: 2, diamond: 0, emerald: 0 },
    signin: "",
    posts: 0,
    replies: 0,
    title: "新手上路",
    badges: []
  };
  db.users[name] = u;
  save();
  return u;
}

/* ---------- 验证码（内存 + 10 分钟有效） ---------- */
const codes = {};
function genCode(name) {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  codes[name] = { code: code, expire: Date.now() + 10 * 60 * 1000 };
  return code;
}

/* ---------- SMTP ---------- */
function mailer() {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.qq.com",
    port: Number(process.env.SMTP_PORT || 465),
    secure: true,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
}
async function sendCodeEmail(to, code) {
  const t = mailer();
  if (!t) throw new Error("邮件服务未配置，请联系管理员");
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  await t.sendMail({
    from: '"星光小镇" <' + from + ">",
    to: to,
    subject: "星光小镇 · 验证码",
    text: "你的验证码是 " + code + "，10 分钟内有效。若非本人操作请忽略。"
  });
}

/* ---------- API ---------- */
app.post("/api/register", function (req, res) {
  const name = String((req.body || {}).name || "").trim();
  const pass = (req.body || {}).pass;
  const email = String((req.body || {}).email || "").trim();
  const err = validName(name) || validPass(pass);
  if (err) return res.json({ ok: false, error: err });
  if (findUser(name)) return res.json({ ok: false, error: "该用户名已被注册" });
  if (email) {
    const eErr = validEmail(email);
    if (eErr) return res.json({ ok: false, error: eErr });
    for (const k in db.users) {
      if (db.users[k] && db.users[k].email === email) {
        return res.json({ ok: false, error: "该邮箱已被其他账号绑定" });
      }
    }
  }
  const u = newUser(name, pass, email);
  res.json({ ok: true, token: signToken(name), user: publicUser(u) });
});

app.post("/api/login", function (req, res) {
  const name = String((req.body || {}).name || "").trim();
  const pass = (req.body || {}).pass;
  const u = findUser(name);
  if (!u || !bcrypt.compareSync(String(pass || ""), u.pass)) {
    return res.json({ ok: false, error: "用户名或密码错误" });
  }
  res.json({ ok: true, token: signToken(name), user: publicUser(u) });
});

app.get("/api/me", function (req, res) {
  const name = authName(req);
  const u = findUser(name);
  if (!u) return res.json({ ok: false, error: "未登录" });
  res.json({ ok: true, user: publicUser(u) });
});

app.post("/api/signin", function (req, res) {
  const name = authName(req);
  const u = findUser(name);
  if (!u) return res.json({ ok: false, error: "未登录" });
  const today = new Date();
  const key = today.getFullYear() + "-" + (today.getMonth() + 1) + "-" + today.getDate();
  if (u.signin === key) return res.json({ ok: false, error: "今天已签到过啦" });
  u.signin = key;
  u.curr.gold = (u.curr.gold || 0) + 5;
  u.curr.diamond = (u.curr.diamond || 0) + 1;
  save();
  res.json({ ok: true, message: "签到成功：+5 金粒 +1 钻石", user: publicUser(u) });
});

app.post("/api/bind-email", function (req, res) {
  const name = authName(req);
  const u = findUser(name);
  if (!u) return res.json({ ok: false, error: "未登录" });
  const email = String((req.body || {}).email || "").trim();
  const err = validEmail(email);
  if (err) return res.json({ ok: false, error: err });
  for (const k in db.users) {
    if (k !== name && db.users[k] && db.users[k].email === email) {
      return res.json({ ok: false, error: "该邮箱已被其他账号绑定" });
    }
  }
  u.email = email;
  save();
  res.json({ ok: true, user: publicUser(u) });
});

app.post("/api/request-reset", async function (req, res) {
  const name = String((req.body || {}).name || "").trim();
  const email = String((req.body || {}).email || "").trim();
  const u = findUser(name);
  if (!u) return res.json({ ok: false, error: "用户不存在" });
  if (!u.email) return res.json({ ok: false, error: "该账号尚未绑定邮箱" });
  if (u.email !== email) return res.json({ ok: false, error: "邮箱与账号不匹配" });
  const code = genCode(name);
  try {
    await sendCodeEmail(email, code);
  } catch (e) {
    return res.json({ ok: false, error: e.message || "验证码发送失败" });
  }
  res.json({ ok: true });
});

app.post("/api/reset-password", function (req, res) {
  const name = String((req.body || {}).name || "").trim();
  const code = String((req.body || {}).code || "").trim();
  const newPass = (req.body || {}).newPass;
  const rec = codes[name];
  if (!rec || rec.expire < Date.now()) return res.json({ ok: false, error: "验证码已失效，请重新获取" });
  if (rec.code !== code) return res.json({ ok: false, error: "验证码错误" });
  const err = validPass(newPass);
  if (err) return res.json({ ok: false, error: err });
  const u = findUser(name);
  if (!u) return res.json({ ok: false, error: "用户不存在" });
  u.pass = bcrypt.hashSync(String(newPass), 10);
  delete codes[name];
  save();
  res.json({ ok: true });
});

app.post("/api/add-post", function (req, res) {
  const name = authName(req);
  const u = findUser(name);
  if (!u) return res.json({ ok: false, error: "未登录" });
  u.posts = (u.posts || 0) + 1;
  u.curr.gold = (u.curr.gold || 0) + 5;
  u.curr.ingot = (u.curr.ingot || 0) + 1;
  save();
  res.json({ ok: true, user: publicUser(u) });
});

app.post("/api/add-reply", function (req, res) {
  const name = authName(req);
  const u = findUser(name);
  if (!u) return res.json({ ok: false, error: "未登录" });
  u.replies = (u.replies || 0) + 1;
  u.curr.gold = (u.curr.gold || 0) + 2;
  save();
  res.json({ ok: true, user: publicUser(u) });
});

/* ---------- 静态站点 ---------- */
/* 数据/后端目录禁止被静态下载（防御性：即使 STATIC_DIR 配错也不暴露 users.json 与 .env） */
app.use(function (req, res, next) {
  const p = (req.path || "").toLowerCase();
  if (p === "/server" || p.startsWith("/server/") || p.startsWith("/data/") || p.indexOf("/.env") !== -1 || p.endsWith(".env")) {
    return res.status(404).send("Not Found");
  }
  next();
});
app.use(express.static(STATIC_DIR));
app.use(function (req, res) {
  res.status(404).send("Not Found");
});

app.listen(PORT, function () {
  console.log("星光小镇官网已启动：http://127.0.0.1:" + PORT);
  console.log("静态目录：" + STATIC_DIR);
  console.log("数据文件：" + USERS_FILE);
});
