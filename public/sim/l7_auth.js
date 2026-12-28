/* l7_auth.js — 简易账号层（学员 / 讲师），存在本机 localStorage。
 *
 * ⚠️ 诚实边界（必须保留这段注释）：
 *   本站是纯静态站（Cloudflare Pages，无服务器）。账号、盐值与密码哈希都在
 *   浏览器的 localStorage 里，任何人查看源码、清空缓存、或直接改 localStorage
 *   都能绕过这层判断。
 *   ⇒ 它只是课堂用的「临时门禁 / 身份分流」，**不构成任何安全边界**；
 *      账号也只在本机浏览器有效（换设备要重新登记）。
 *
 * 存的东西：
 *   fde.auth.students     学员账号表 [{account, team, salt, psw, at}]
 *   fde.auth.instructors  讲师账号表 [{account, salt, psw, at, seed?}]
 *   fde.auth.student      当前学员登录态 {account, team, at}
 *   fde.auth.instructor   当前讲师登录态 {account, at}
 *   fde.auth.seed.v1      「种子讲师账号已写入」标记（写一次，删除后不回填）
 */
(function () {
  'use strict';

  var K = {
    students: 'fde.auth.students',
    instructors: 'fde.auth.instructors',
    student: 'fde.auth.student',
    instructor: 'fde.auth.instructor',
    seeded: 'fde.auth.seed.v1'
  };
  /* 初始讲师账号（用户 2026-12-28 指定） */
  var SEED_ACCOUNT = 'zhouquan2000@gmail.com';
  var SEED_PSW = '12345678';

  function rd(key, def) {
    try { var s = localStorage.getItem(key); return s ? JSON.parse(s) : def; }
    catch (e) { return def; }
  }
  function wr(key, v) {
    try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; }
  }
  function has(key) { try { return !!localStorage.getItem(key); } catch (e) { return false; } }

  function hex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (b) {
      return ('0' + b.toString(16)).slice(-2);
    }).join('');
  }
  /* 无 crypto.subtle 时的弱兜底（仅防明文直接比对，不是密码学） */
  function weakHash(s) {
    var h1 = 0x811c9dc5, h2 = 0x01000193;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      h1 = ((h1 ^ c) * 16777619) >>> 0;
      h2 = (h2 + c * (i + 1)) >>> 0;
    }
    return 'fnv' + h1.toString(16) + h2.toString(16);
  }
  function hash(pw, salt) {
    var msg = String(salt) + '|' + String(pw);
    try {
      if (window.crypto && crypto.subtle && window.TextEncoder) {
        return crypto.subtle.digest('SHA-256', new TextEncoder().encode(msg)).then(hex);
      }
    } catch (e) {}
    return Promise.resolve(weakHash(msg));
  }
  function newSalt() {
    var a = new Uint8Array(8);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a);
    else for (var i = 0; i < 8; i++) a[i] = Math.floor(Math.random() * 256);
    return hex(a.buffer);
  }

  /* ── 账号拼写规则 ── */
  function isPhone(s) { return /^1[3-9]\d{9}$/.test(s); }
  function isAlnumAccount(s) { return /^[A-Za-z0-9]{4,32}$/.test(s) && /[A-Za-z]/.test(s); }
  function checkStudentAccount(s) {
    if (isPhone(s)) return '';
    if (isAlnumAccount(s)) return '';
    return '账户名称需为 11 位手机号，或 4–32 位字母+数字组合（至少含 1 个字母）。';
  }
  function checkPassword(p) {
    if (typeof p !== 'string' || p.length < 6) return '密码至少 6 位。';
    if (p.length > 64) return '密码最长 64 位。';
    return '';
  }
  function checkInstructorAccount(s) {
    if (!s) return '请填写账号。';
    if (s.length > 64) return '账号太长。';
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return '';
    if (isAlnumAccount(s)) return '';
    return '账号格式：邮箱，或 4–32 位字母+数字组合。';
  }

  /* ── 种子讲师账号 ── */
  function ensureSeed() {
    if (has(K.seeded)) return Promise.resolve();
    var salt = newSalt();
    return hash(SEED_PSW, salt).then(function (h) {
      var cur = rd(K.instructors, []);
      if (!cur.some(function (x) { return x.account === SEED_ACCOUNT; })) {
        cur.push({ account: SEED_ACCOUNT, salt: salt, psw: h, at: new Date().toISOString(), seed: true });
        wr(K.instructors, cur);
      }
      try { localStorage.setItem(K.seeded, '1'); } catch (e) {}
    });
  }

  /* ── 讲师 ── */
  function listInstructors() {
    return rd(K.instructors, []).map(function (x) {
      return { account: x.account, at: x.at || '', seed: !!x.seed };
    });
  }
  function verifyInstructor(account, pw) {
    return ensureSeed().then(function () {
      var list = rd(K.instructors, []);
      var rec = null, i;
      for (i = 0; i < list.length; i++) if (list[i].account === account) rec = list[i];
      if (!rec) return { ok: false, err: '没有这个讲师账号。' };
      return hash(pw, rec.salt).then(function (h) {
        return h === rec.psw ? { ok: true, rec: rec } : { ok: false, err: '密码不对。' };
      });
    });
  }
  function addInstructor(account, pw) {
    var e = checkInstructorAccount(account) || checkPassword(pw);
    if (e) return Promise.resolve({ ok: false, err: e });
    var list = rd(K.instructors, []);
    if (list.some(function (x) { return x.account === account; })) {
      return Promise.resolve({ ok: false, err: '这个讲师账号已经存在。' });
    }
    var salt = newSalt();
    return hash(pw, salt).then(function (h) {
      list.push({ account: account, salt: salt, psw: h, at: new Date().toISOString() });
      wr(K.instructors, list);
      return { ok: true };
    });
  }
  function setInstructorPassword(account, newPw) {
    var e = checkPassword(newPw);
    if (e) return Promise.resolve({ ok: false, err: e });
    var list = rd(K.instructors, []);
    var rec = null, i;
    for (i = 0; i < list.length; i++) if (list[i].account === account) rec = list[i];
    if (!rec) return Promise.resolve({ ok: false, err: '没有这个讲师账号。' });
    var salt = newSalt();
    return hash(newPw, salt).then(function (h) {
      rec.salt = salt; rec.psw = h; rec.at = rec.at || new Date().toISOString();
      wr(K.instructors, list);
      return { ok: true };
    });
  }
  function removeInstructor(account) {
    var list = rd(K.instructors, []);
    var out = list.filter(function (x) { return x.account !== account; });
    if (!out.length) return { ok: false, err: '至少要保留一个讲师账号。' };
    wr(K.instructors, out);
    return { ok: true };
  }
  function loginInstructor(account) { wr(K.instructor, { account: account, at: new Date().toISOString() }); }
  function currentInstructor() { return rd(K.instructor, null); }
  function logoutInstructor() { try { localStorage.removeItem(K.instructor); } catch (e) {} }

  /* ── 学员 ── */
  function currentStudent() { return rd(K.student, null); }
  function logoutStudent() { try { localStorage.removeItem(K.student); } catch (e) {} }
  function loginStudent(account, team) {
    wr(K.student, { account: account, team: team, at: new Date().toISOString() });
    try { localStorage.setItem('fde.myTeam', team); } catch (e) {}
  }
  /* 首次登录 = 登记（本机）；之后必须密码匹配 */
  function verifyStudent(account, team, pw) {
    var e = checkStudentAccount(account) || checkPassword(pw);
    if (e) return Promise.resolve({ ok: false, err: e });
    if (!team) return Promise.resolve({ ok: false, err: '请选择组编号。' });
    var list = rd(K.students, []);
    var rec = null, i;
    for (i = 0; i < list.length; i++) if (list[i].account === account) rec = list[i];
    if (rec) {
      return hash(pw, rec.salt).then(function (h) {
        if (h !== rec.psw) return { ok: false, err: '密码不对。' };
        rec.team = team; wr(K.students, list);
        return { ok: true, created: false, team: team };
      });
    }
    var salt = newSalt();
    return hash(pw, salt).then(function (h) {
      list.push({ account: account, team: team, salt: salt, psw: h, at: new Date().toISOString() });
      wr(K.students, list);
      return { ok: true, created: true, team: team };
    });
  }
  function listStudents() {
    return rd(K.students, []).map(function (x) { return { account: x.account, team: x.team, at: x.at || '' }; });
  }

  window.FDEAuth = {
    K: K,
    hash: hash, newSalt: newSalt,
    checkStudentAccount: checkStudentAccount, checkPassword: checkPassword,
    checkInstructorAccount: checkInstructorAccount,
    isPhone: isPhone,
    ensureSeed: ensureSeed,
    listInstructors: listInstructors, verifyInstructor: verifyInstructor,
    addInstructor: addInstructor, setInstructorPassword: setInstructorPassword,
    removeInstructor: removeInstructor,
    loginInstructor: loginInstructor, currentInstructor: currentInstructor, logoutInstructor: logoutInstructor,
    listStudents: listStudents, verifyStudent: verifyStudent, loginStudent: loginStudent,
    currentStudent: currentStudent, logoutStudent: logoutStudent,
    SEED_ACCOUNT: SEED_ACCOUNT
  };
})();
