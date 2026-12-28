/* ══════════════════════════════════════════════════════════════════
   l7_instructor_app.js · 讲师端交互层 v1.0
   依赖 l7_core.js · 不改动 v0.3 原型的设计与样式,只挂功能
   P6 = 开班与回合发布  ·  P7 = 导入判分与排名
   依据:20_状态层A_设计稿(A-δ)· 14_D06 §1/§2/§3 · 08_D04 §6.1
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var F = window.FDE;
  if (!F) { console.error('[fde] l7_core.js 未加载'); return; }

  function el(tag, css, txt) {
    var e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (txt !== undefined) { e.textContent = txt; }   // 默认纯文本:学员提交的内容会进 DOM,必须转义
    return e;
  }
  /* 需要标签时显式用这个(只喂我们自己写的固定模板,绝不喂用户内容) */
  function elHTML(tag, css, html) {
    var e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (html !== undefined) { e.innerHTML = html; }
    return e;
  }
  function card(css) { return el('div', (css || '') + 'background:#fff;border:1px solid #e3e6ea;border-radius:10px;padding:16px 18px;margin:16px 0;'); }
  function h3(t) { return el('h3', 'margin:0 0 10px;font-size:14px;font-weight:700;', t); }
  function btn(txt, primary) {
    var b = el('button', 'padding:9px 16px;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;' +
      (primary ? 'background:#111827;color:#fff;border:0;' : 'background:#fff;color:#111827;border:1px solid #d1d5db;'), txt);
    return b;
  }
  function inp(css) { return el('input', 'padding:6px 8px;border:1px solid #d1d5db;border-radius:6px;font-size:13px;' + (css || '')); }
  function sel(opts, css) {
    var s = el('select', 'padding:6px 8px;border:1px solid #d1d5db;border-radius:6px;font-size:13px;' + (css || ''));
    opts.forEach(function (o) { var x = el('option', '', o[1]); x.value = o[0]; s.appendChild(x); });
    return s;
  }
  var P6 = document.getElementById('p6');
  var P7 = document.getElementById('p7');

  /* ══════════════════ P6 · 开班与回合发布 ══════════════════ */
  var CASE_LIB = [
    ['C03', '优选生活（零售电商 × 客服售后）★首期'],
    ['C05', '精工机械（制造加工 × 生产质量）★首期适用'],
    ['C01', '云岭通信（电信通信 × 客服售后）'],
    ['C07', '云栈科技（高科技软件 × 客服售后）'],
    ['C12', '磐云数据（高科技软件 × 运营调度）'],
    ['C09', '星幕娱乐（传媒娱乐 × 客服售后）']
  ];
  var ROUNDS = ['S1 挑活——筛选用例', 'S2 诊断共创 PoC', 'S3 受控投产与验证', 'S4 采纳与价值兑现', 'S5 扩张与复制'];

  function buildP6() {
    if (!P6) return;
    var cfg = F.get(F.KEY.CLASS, {}) || {};
    var rnd = F.get(F.KEY.ROUND, {}) || {};

    var box = card('border:2px solid #111827;');
    box.appendChild(h3('🎓 开班配置（讲师）'));
    box.appendChild(el('div', 'font-size:12px;color:#6b7280;margin-bottom:12px;',
      '配置存在浏览器本地。学员端读同一份状态（同一台机器同一浏览器）。'));

    function row(label, node, hint) {
      var r = el('div', 'display:flex;gap:12px;align-items:center;margin-bottom:10px;flex-wrap:wrap;');
      r.appendChild(el('div', 'width:96px;font-size:12.5px;color:#374151;flex:none;', label));
      r.appendChild(node);
      if (hint) r.appendChild(el('span', 'font-size:12px;color:#9ca3af;', hint));
      return r;
    }

    /* 案例 */
    var caseSel = sel(CASE_LIB.map(function (c) { return [c[0], c[1]]; }), 'min-width:300px;');
    caseSel.value = cfg.case_id || 'C03';
    box.appendChild(row('案例', caseSel, '首期已裁 = #03(C107)'));

    /* 组数 */
    var teamIn = inp('width:70px;');
    teamIn.type = 'number'; teamIn.min = 1; teamIn.max = 20;
    teamIn.value = cfg.team_count || 6;
    box.appendChild(row('组数', teamIn, '同卡 PK 建议 ≤ 6 组'));

    /* 组名前缀 */
    var prefIn = inp('width:130px;');
    prefIn.value = cfg.team_prefix || 'T';
    box.appendChild(row('组名前缀', prefIn, '生成 T01 / T02 …'));

    /* 飞书表单链接(α 通道,可留空) */
    var urlIn = inp('width:340px;');
    urlIn.placeholder = 'https://…（留空则只用导出包）';
    urlIn.value = cfg.submit_url || '';
    box.appendChild(row('飞书表单', urlIn, '真实开班时填，学员端会出现按钮'));

    /* 回合 */
    var rndSel = sel(ROUNDS.map(function (r, i) { return ['S' + (i + 1), r]; }), 'min-width:180px;');
    rndSel.value = rnd.round || 'S1';
    box.appendChild(row('当前回合', rndSel));

    /* 开关 */
    var openCb = el('input'); openCb.type = 'checkbox';
    /* ⚠️ 安全默认 = **不勾**(2026-09-27 真机走查抓到):原实现 `rnd.open !== false` 在
       「没保存过配置」时 `rnd.open === undefined` ⇒ 判定为真 ⇒ **未开班却预先勾上「允许提交」**,
       与同一个页面顶部的「未开班」胶囊自相矛盾,讲师顺手点保存就会静默开通提交。
       判据与学员端 `submitState()` 对齐:没配置 = 关。 */
    openCb.checked = rnd.open === true;
    var openWrap = el('label', 'display:flex;gap:6px;align-items:center;font-size:12.5px;');
    openWrap.appendChild(openCb);
    openWrap.appendChild(el('span', '', '允许学员提交'));
    box.appendChild(row('提交开关', openWrap));

    /* 回合时限 —— 学员端倒计时唯一的数据来源。
       ⚠️ 存在的理由(C112):学员端此前显示的是**写死的**「剩余 02:47:12 / 进度 31%」,
          学员会当成真时间。真数其实算得出来 —— 本回合的 published_at 一发就有,
          只缺「一回合多少分钟」这个配置。**留空 = 学员端显示「未设时限」,不编数字。** */
    var minIn = el('input', 'width:78px;padding:5px 8px;border:1px solid #d1d5db;border-radius:6px;font-family:ui-monospace;font-size:12.5px;');
    minIn.type = 'number'; minIn.min = '0'; minIn.step = '15';
    minIn.placeholder = '240';
    minIn.value = (rnd.minutes ? String(rnd.minutes) : '');
    box.appendChild(row('回合时限（分钟）', minIn, '留空 = 不显示倒计时（学员端不会看到编造的时间）'));

    /* ⭐ B 组材料发放方式（2026-09-30 周全裁定「做」，与平台发并存）
       三种形态：
         platform   平台发 —— 学员端 ⑥ 有「申领台」，自己写一句话把材料问出来（默认）
         instructor 讲师当面发 —— 学员端撤掉申领台，改「记录我的提问」：材料由你（或你扮演的
                    客户方）当面给，学员把「我向谁问了什么、拿到了没有」记下来，**同样随包交回**
         both       两者都开 —— 学员可以自己问，也可以当面要；记录合并成一份
       ⚠️ 为什么当面发也要留记录：否则这一段的证据全丢，「会不会问问题」就无从评价。 */
    var claimSel = sel([['platform', '平台发（学员在 ⑥ 申领台自己问）'],
                        ['instructor', '讲师当面发（学员当面向讲师 / 客户方索要）'],
                        ['both', '两者都开（平台 + 当面，记录合并）']], 'min-width:300px;');
    claimSel.value = cfg.claim_mode || 'platform';
    box.appendChild(row('B 组材料发放', claimSel, '当面发时学员端不放申领台，改为登记「我向谁问了什么」'));

    var saveBtn = btn('💾 保存配置并发布回合', true);
    saveBtn.onclick = function () {
      F.put(F.KEY.CLASS, {
        case_id: caseSel.value,
        case_name: (CASE_LIB.filter(function (c) { return c[0] === caseSel.value; })[0] || [])[1] || '',
        team_count: Number(teamIn.value) || 6,
        team_prefix: prefIn.value || 'T',
        submit_url: urlIn.value.trim() || '',
        claim_mode: claimSel.value,
        configured_at: F.stamp()
      });
      /* ⭐ 1.18.22：换回合 —— 上一回合的人工分不适用于新回合（SCORES 按 team_id 存，会串到新回合）；
         先归档再清空。SUBS 不动（subsCur() 按回合过滤视图）。 */
      var _prevSt = curStation();
      F.put(F.KEY.ROUND, {
        round: rndSel.value, open: openCb.checked, published_at: F.stamp(),
        minutes: Number(minIn.value) > 0 ? Number(minIn.value) : 0
      });
      if (rndSel.value !== _prevSt) { F.put('fde.scores_round', _prevSt || ''); syncScoresToRound(); }
      syncChrome();
      startClock();          /* 发布后立刻按新 published_at 重算时钟(C112) */
      buildP8();             /* P8 题库随回合换 —— 不重算就会留着上一站的题 */
      flash(box, '✅ 已发布：' + rndSel.value + (openCb.checked ? '（提交开放）' : '（提交关闭）'));
      renderTeams(); renderPool();
      renderGrading();   /* 判据随回合变 —— 换了回合必须重画判分表(B13/B14 同类风险) */
    };
    box.appendChild(saveBtn);

    /* 组卡(打印用) */
    var cardBtn = btn('🖨 生成组卡（组号 + 口令）', false);
    cardBtn.style.marginLeft = '10px';
    cardBtn.onclick = function () {
      var n = Number(teamIn.value) || 6, pre = prefIn.value || 'T', out = [];
      for (var i = 1; i <= n; i++) {
        var id = pre + ('0' + i).slice(-2);
        var pw = F.fp(id + '#fde#' + (caseSel.value || 'C03'));
        out.push(id + '\t' + pw);
      }
      var old = document.getElementById('fde-teams');
      if (old) old.remove();
      var tb = card('background:#fffbeb;border-color:#fcd34d;');
      tb.id = 'fde-teams';
      tb.appendChild(h3('🖨 组卡 —— 打印裁开发给各组'));
      var pre2 = el('pre', 'font-size:13px;line-height:1.9;margin:0;font-family:ui-monospace,Consolas,monospace;', '组号\t口令\n' + out.join('\n'));
      tb.appendChild(pre2);
      tb.appendChild(el('div', 'font-size:12px;color:#92400e;margin-top:10px;',
        '口令 = 组号哈希前 8 位（便于你事后核对，不必另存）。'));
      box.parentNode.insertBefore(tb, box.nextSibling);
    };
    box.appendChild(cardBtn);

    var clsBtn = btn('↺ 重置开班（清本机全部数据）', false);
    clsBtn.style.marginLeft = '10px';
    clsBtn.onclick = function () {
      if (confirm('清空本机全部 fde.* 数据（开班配置 / 回合 / 提交包 / 评分 / 归档 / 冻结 r / 学员草稿 / 申领记录 / 演练）？\n⚠️ 不可撤销；主题设置保留。')) {
        /* ⭐ 1.18.26：原来只清 6 个 key —— 实测点完还残留 fde.locked（R3 冻结 r_prod）、
           fde.draft（学员草稿）、fde.scores_arch_*（历次归档）、fde.scores_round、
           fde.case05.claims、fde.npc 等；同浏览器开第二期班会串数据。
           改为「删掉所有 fde.*（fde.theme 除外）」。 */
        try {
          var _del = [];
          for (var _i = 0; _i < localStorage.length; _i++) {
            var _k = localStorage.key(_i);
            if (_k && _k.indexOf('fde.') === 0 && _k !== 'fde.theme' && _k.indexOf('fde.auth.') !== 0) { _del.push(_k); }
          }
          _del.forEach(function (k) { localStorage.removeItem(k); });
        } catch (e) {}
        [F.KEY.CLASS, F.KEY.ROUND, F.KEY.SUBS, F.KEY.SCORES, F.KEY.RESULT, DRY_KEY].forEach(F.del);
        location.reload();
      }
    };
    box.appendChild(clsBtn);

    P6.appendChild(box);
  }

  function flash(host, msg) {
    var old = host.querySelector('.fde-flash');
    if (old) old.remove();
    var f = el('div', 'margin-top:12px;padding:9px 12px;border-radius:8px;background:#e7f6ec;' +
      'color:#0f7a3d;font-size:12.5px;font-weight:600;', msg);
    f.className = 'fde-flash';
    host.appendChild(f);
  }

  function renderTeams() {
    var cfg = F.get(F.KEY.CLASS, {}) || {};
    var old = document.getElementById('fde-teamlist');
    if (old) old.remove();
    if (!P6 || !cfg.team_count) return;
    var box = card();
    box.id = 'fde-teamlist';
    box.appendChild(h3('👥 组清单'));
    var out = [];
    for (var i = 1; i <= cfg.team_count; i++) { out.push((cfg.team_prefix || 'T') + ('0' + i).slice(-2)); }
    box.appendChild(el('div', 'font-size:13px;letter-spacing:.05em;', out.join('   ')));
    P6.appendChild(box);
  }

  /* ══════════════════ 案例成本池（讲师侧 · 学员端不可见）══════════════════
     为什么放在开班配置页:它是**案例级事实**(与组数同级),而且正是 `Δ上限` 的取数口径 ——
     讲师讲评价值分时要当场引用,不该藏到第三个页面去。
     ⚠️ 这里显示**不构成泄漏**:池定义在 `l7_pool.js`,该文件**只加在讲师端**;
        学员端连文件都没加载,敲 `FDE_POOL` 也是 undefined。
     ⚠️ 别为了"看起来完整"把这张表搬进学员端 —— 那等于把过杀 / 漏检的金额直接送给学员,
        而「必须由学员自己问出来,才进得了他的账」是 #05 的教学胜负手(`C130` ①)。 */
  function renderPool() {
    var old = document.getElementById('fde-pool');
    if (old) { old.remove(); }
    if (!P6 || !window.FDE_POOL) { return; }
    var cfg = F.get(F.KEY.CLASS, {}) || {};
    var cid = cfg.case_id || 'C03';
    var p = window.FDE_POOL.of(cid);
    var box = card();
    box.id = 'fde-pool';
    box.appendChild(h3('💰 案例成本池（讲师侧 · 学员端不可见）'));

    if (!p) {
      box.appendChild(elHTML('div', 'font-size:12.5px;color:#6b7280;line-height:1.8',
        '当前案例 ' + cid + ' 是<b>会话型</b>核算（V / A / A′ / c / k / M），没有成本池。'
        + '池型定义目前只有 #05 精工机械。'));
      P6.appendChild(box);
      return;
    }

    var UP_LABEL = { P_opt: '全池 P_opt', movable_sum: '本单元可影响池（③④⑤）', C0: '卡面可见池 C₀' };
    box.appendChild(elHTML('div', 'font-size:12.5px;color:#374151;margin-bottom:8px;line-height:1.8',
      '案例 ' + p.case_id + ' · ' + p.name + ' ｜ 核算形状 = <b>成本池</b>（件数 × 率 × 价值）｜ '
      + 'Δ上限 = <b>' + (UP_LABEL[p.upperFrom] || p.upperFrom) + ' ¥' + (p[p.upperFrom] / 10000).toFixed(1)
      + ' 万</b>（<code>C130</code> ① · <b>B 方案</b>，2026-09-30）'));

    var tb = document.createElement('table');
    tb.style.cssText = 'width:100%;border-collapse:collapse;font-size:12.5px;';
    var hr = document.createElement('tr');
    ['项', '金额（万元）', '学员能否直接看到', '算式 / 依据'].forEach(function (x) {
      var th = document.createElement('th');
      th.textContent = x;
      th.style.cssText = 'text-align:left;padding:5px 6px;border-bottom:1px solid #d1d5db;'
        + 'color:#374151;font-weight:600;';
      hr.appendChild(th);
    });
    tb.appendChild(hr);
    p.items.forEach(function (it) {
      var tr = document.createElement('tr');
      [(it.no + ' ' + it.name),
       (it.val / 10000).toFixed(1),
       (it.visible ? '✅ 卡面可见' : '⚠️ 须访谈 / 追问才拿到'),
       (it.how + (p.movable.indexOf(it.key) >= 0 ? '　｜ 候选 A 可影响' : ''))
      ].forEach(function (x, i2) {
        var td = document.createElement('td');
        td.textContent = x;
        td.style.cssText = 'padding:5px 6px;border-bottom:1px solid #f3f4f6;vertical-align:top;'
          + ((i2 === 2 && !it.visible) ? 'color:#b45309;' : '');
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
    box.appendChild(tb);

    box.appendChild(elHTML('div', 'margin-top:10px;font-size:12.5px;line-height:1.9;color:#111827',
      'C₀（卡面可见 ①+②）= <b>¥' + (p.C0 / 10000).toFixed(1) + ' 万</b> ｜ '
      + 'P_opt（全池）= <b>¥' + (p.P_opt / 10000).toFixed(1) + ' 万</b> ｜ '
      + '<b>本单元可影响池（③④⑤）= ¥' + (p.movable_sum / 10000).toFixed(1) + ' 万</b>'
      + '（占 P_opt 的 ' + (p.movable_sum / p.P_opt * 100).toFixed(1) + '%）← <b>Δ上限</b>'));
    box.appendChild(el('div', 'margin-top:6px;font-size:12px;color:#6b7280;line-height:1.8',
      p.ceiling_note));

    var iss = window.FDE_POOL.audit(cid);
    box.appendChild(el('div', 'margin-top:8px;font-size:12px;'
      + (iss.length ? 'color:#b91c1c;font-weight:600;' : 'color:#059669;'),
      iss.length ? ('❌ 池与 BASE 参数不一致（' + iss.length + ' 条）：' + iss.join('；'))
                 : '✅ 池常量与 BASE.C05 参数逐项对账一致'));
    P6.appendChild(box);
  }

  /* ══════════════════ P7 · 导入判分与排名 ══════════════════ */
  var SUBS = [];
  /* 🧪 演练样本（`dry_run:true` 的包）**单独存放，绝不进 SUBS**。
     理由:SUBS 是判分表与排名的唯一输入,演练样本混进去就会污染成绩 —— 所以这里不是"打个标签",
     而是**结构上隔离**(周全裁定 2「加」的硬要求:讲师端一眼认得出、且不计入判分与排名)。 */
  var DRYS = [];
  var DRY_KEY = 'fde.dryruns';
  /* 回合决定价值分口径(D06 v1.3 §2.1.1):R1 打「预估的可核验性」1–5,R2 起打 EvalRun 的实测率。
     必须每次现算 —— 讲师可能在 P6 改了回合再切到 P7,模块级常量会陈旧。
     ⚠️ fde.round 存的是**对象** {round, open, published_at},不是字符串 ——
        写成 `F.get(KEY.ROUND) === 'S1'` 会恒为 false(首跑踩过)。 */
  function currentRound() {
    var r = F.get(F.KEY.ROUND, null);
    if (!r) return 'S1';
    return (typeof r === 'string') ? r : (r.round || 'S1');
  }
  /* 站号 → 回合键:当前发布的是 'S2',内容目录里的键是 'R2'。
     ⚠️ 视图层一律用 roundKey(),不要各写各的映射 —— 这类映射写歪过一次就会静默失效。 */
  var RD = window.FDE_ROUNDS || null;
  function roundKey() {
    var m = /^S([1-5])$/.exec(currentRound());
    return m ? 'R' + m[1] : 'R1';
  }
  /* 当前回合的内容目录(判据/短标签/软门槛/NPC) —— 每次现算,防 P6 改回合后陈旧 */
  function rspec() { return RD ? RD.spec(roundKey()) : null; }
  function critOf(key) { var s = rspec(); return s ? s.crit[key] : ''; }
  function shortOf(key) { return RD ? RD.short(roundKey(), key) : ''; }
  /* 把回合文案刷到页面骨架(横幅/各屏标题)。
     ⚠️ 存在的理由:这些文案原先 5 处写死在 HTML 里(记 B14),发布 S2–S5 后仍显示 S1。 */
  function syncChrome() {
    if (RD && RD.applyChrome) { RD.applyChrome(currentRound()); }
    syncClassChip();
  }
  /* 页头「几组」徽标 —— 原先是**写死**的 `6 组 / 24 人`,没有钩子、从不更新。
     与 B4/B12/B14/B15 同类:静态度量冒充实际状态。开班配置一改它就是假话。
     ⚠️ 现在只显示**有依据的数字**:组数取自 `fde.class.team_count`。
        「人数」**直接删掉** —— 配置里根本没有这个字段,原来那个 24 是凭空的。
        要显示人数就得先在开班配置里真的加一个字段,不能靠页面编。 */
  function syncClassChip() {
    var el2 = document.querySelector('[data-fde-class-chip]');
    if (!el2) return;
    var cfg = F.get(F.KEY.CLASS, {}) || {};
    el2.textContent = cfg.team_count ? (cfg.team_count + ' 组') : '未开班';
    el2.title = cfg.team_count
      ? ('案例：' + (cfg.case_name || cfg.case_id || '—') + '｜组名前缀 ' + (cfg.team_prefix || 'T')
         + '｜配置于 ' + (cfg.configured_at || '—'))
      : '还没有开班配置 —— 在⑥控制台下面「🎓 开班配置」里设';
  }
  /* ───── 回合时钟(C112):讲师端也要看同一个真时钟 ─────
     ⚠️ 页头那个 `#clock` 原先写着**写死的** `02:47:12`,而且**从来没有被 JS 更新过** ——
       讲师照它控场会控错。现在与学员端同源于 `published_at + minutes`。
     **未设时限就显示「未设时限」,不编数字。** */
  function syncClock() {
    var rnd = F.get(F.KEY.ROUND, null) || {};
    var el2 = document.getElementById('clock') || document.querySelector('[data-fde-clock-chip]');
    if (!el2) { return; }
    var c = F.roundClock(rnd);
    if (!c) { el2.textContent = '未设时限'; return; }
    el2.textContent = c.closed ? '已收卷' : (c.expired ? '已到时' : '剩余 ' + c.left);
  }
  var clockTimer = null;
  function startClock() {
    syncClock();
    if (clockTimer) { return; }                       /* 反复发布回合不要叠出多个定时器 */
    if (F.roundClock(F.get(F.KEY.ROUND, null) || {})) {
      clockTimer = setInterval(syncClock, 1000);
    }
  }
  function isR1() { return roundKey() === 'R1'; }
  var SCORES = {};
  /* ⭐ 1.18.22：判分只认「本回合」的提交包（回合切换守卫）。
     SUBS 里跨回合的旧包（S1 的包留在 S2 判分台上）会被按新回合的判据算 → 显示「缺价值分 / 总分算不出」。
     存储里 SUBS 仍是全量（导出、回查不受影响）；判分/发布/CSV 走 subsCur() 过滤后的视图。 */
  function curStation() { return (F.get(F.KEY.ROUND, {}) || {}).round || ''; }
  function subsCur() {
    var st = curStation();
    if (!st) { return SUBS; }
    return SUBS.filter(function (s) { return !s.round || s.round === st; });
  }
  /* ⭐ 1.18.22：人工分按回合隔离 —— 存储里记 tag(fde.scores_round)；
     加载时若 tag ≠ 当前回合 → 归档旧分并清空（否则 S1 的 4/4/4/4 会串到 S2 的判分表上，实测）。 */
  function syncScoresToRound() {
    var st = curStation();
    if (!st) { return; }
    var tag = F.get('fde.scores_round', null);
    if (tag !== st) {
      /* 1.18.24：升级前没有 tag（旧版打分记录）也要归档，不能静默清空 */
      if (Object.keys(SCORES).length) {
        var lastRound = tag || (F.get(F.KEY.RESULT, {}) || {}).round || 'prev';
        F.put('fde.scores_arch_' + lastRound, SCORES);
      }
      SCORES = {}; F.put(F.KEY.SCORES, {});
      F.put('fde.scores_round', st);
    }
  }
  /* 空态卡：buildP7 首次渲染用；切回合后本回合没包时 renderGrading() 也复用它（1.18.22） */
  function showGradingEmpty() {
    if (!P7) return;
    if (document.getElementById('fde-grading-empty')) return;
    var st = curStation();
    var empty = card('background:#fffbeb;border:1px solid #f3d08a;');
    empty.id = 'fde-grading-empty';
    empty.appendChild(h3('📭 ' + (st ? st + ' ' : '') + '还没有可判分的真提交包'));
    var _msg = '<div style="font-size:13px;line-height:1.75">' +
      '判分表与「<b>📢 发布结果到学员端</b>」按钮，<b>只会在导入真提交包之后出现</b>。' +
      '本屏上方的「实时汇总」与 1–5 拨盘是 <b>📐 静态样例</b>，不保存分数、不参与计算。';
    if (DRYS.length) {
      _msg += '<br><br>⚠️ 当前已收下 <b>' + DRYS.length + ' 个 🧪 演练样本</b>（未开班时导出的），' +
        '它们<b>不进判分表、不进排名</b>。<br>要产生真提交包：⑧ 控制台 → 勾「允许学员提交」→ ' +
        '「保存配置并发布回合」→ 学员端 ③ 交付物表单重新导出（此时不再标 🧪）→ 再回到本屏导入。';
    } else {
      _msg += '<br><br>产生真提交包的顺序：⑧ 控制台 → 勾「允许学员提交」→ 「保存配置并发布回合」' +
        '→ 学员端 ③ 交付物表单导出 JSON → 回到本屏顶部「📥 导入学员提交包」。';
    }
    var _mbox = el('div', '');
    _mbox.innerHTML = _msg;
    empty.appendChild(_mbox);
    P7.appendChild(empty);
  }

  function buildP7() {
    if (!P7) return;

    /* —— 导入区 —— */
    var imp = card('border:2px solid #111827;');
    imp.appendChild(h3('📥 导入学员提交包'));
    imp.appendChild(el('div', 'font-size:12px;color:#6b7280;margin-bottom:12px;',
      '可一次选多个 .json。每个包会先做指纹校验（C108 §2.3），校验失败的会在表里标红。'));

    var file = el('input'); file.type = 'file'; file.multiple = true; file.accept = '.json';
    file.style.cssText = 'font-size:13px;';
    var pend = [];
    file.onchange = function () {
      F.readFiles(file.files, function (res) {
        pend = res;
        var box = document.getElementById('fde-pending');
        if (box) box.remove();
        box = card('background:#f5f7fa;');
        box.id = 'fde-pending';
        box.appendChild(h3('待导入 ' + res.length + ' 个包'));
        var t = el('table', 'width:100%;border-collapse:collapse;font-size:12.5px;');
        t.innerHTML = '<thead><tr style="text-align:left;color:#6b7280">' +
          '<th style="padding:5px 0">文件</th><th>组</th><th>回合</th><th>标记</th><th>指纹</th><th>校验</th></tr></thead>';
        var tb = el('tbody');
        res.forEach(function (r) {
          var ok = r.ok; var v = { ok: false, why: r.err };
          if (ok) { v = F.verifyPackage(r.data); }
          var isDry = ok && r.data.dry_run === true;
          var tr = el('tr', 'border-top:1px solid #eef0f3;' + (v.ok ? (isDry ? 'background:#fffbeb;' : '') : 'background:#fdeaea;'));
          tr.innerHTML = '<td style="padding:6px 0;font-family:ui-monospace,monospace">' + r.file + '</td>' +
            '<td>' + (ok ? (r.data.team_id || '—') : '—') + '</td>' +
            '<td>' + (ok ? (r.data.round || '—') : '—') + '</td>' +
            '<td>' + (isDry ? '🧪 演练样本' : '—') + '</td>' +
            '<td style="font-family:ui-monospace,monospace">' + (ok ? r.data.fingerprint : '—') + '</td>' +
            '<td style="color:' + (v.ok ? '#0f7a3d' : '#b42318') + ';font-weight:' + (v.ok ? '500' : '700') + '">' +
            (v.ok ? '✅ 通过' : '❌ ' + v.why) + '</td>';
          tb.appendChild(tr);
        });
        t.appendChild(tb);
        box.appendChild(t);
        var okN = res.filter(function (r) { return r.ok; }).length;
        var badN = res.filter(function (r) { return r.ok && !F.verifyPackage(r.data).ok; }).length;
        var okBtn = btn('✅ 导入 ' + okN + ' 个包' +
          (badN ? '（其中 ' + badN + ' 个指纹异常，会标红待你处置）' : ''), true);
        okBtn.style.marginTop = '12px';
        okBtn.onclick = function () {
          var n = 0, bad = 0, dry = 0;
          res.forEach(function (r) {
            if (!r.ok) return;
            var v = F.verifyPackage(r.data);
            if (!v.ok) { r.data.__tampered = v.why; bad++; }
            /* 🧪 演练样本走**另一条路** —— 不进 SUBS,因此不会出现在判分表与排名里。 */
            if (r.data.dry_run === true) {
              var j = DRYS.map(function (s) { return s.fingerprint; }).indexOf(r.data.fingerprint);
              if (j >= 0) { DRYS[j] = r.data; } else { DRYS.push(r.data); }
              dry++; return;
            }
            var idx = SUBS.map(function (s) { return s.team_id; }).indexOf(r.data.team_id);
            if (idx >= 0) { SUBS[idx] = r.data; } else { SUBS.push(r.data); }
            n++;
          });
          F.put(F.KEY.SUBS, SUBS);
          F.put(DRY_KEY, DRYS);
          renderGrading();
          renderDryRuns();
          okBtn.textContent = '✅ 已导入 ' + n + ' 个' +
            (dry ? '（另收下 ' + dry + ' 个 🧪 演练样本，不计入判分与排名）' : '') +
            (bad ? '（含 ' + bad + ' 个指纹异常，已在表中标红）' : '');
        };
        box.appendChild(okBtn);
        imp.parentNode.insertBefore(box, imp.nextSibling);
      });
    };
    imp.appendChild(file);
    P7.appendChild(imp);

    /* 恢复已导入的 */
    SUBS = F.get(F.KEY.SUBS, []) || [];
    SCORES = F.get(F.KEY.SCORES, {}) || {};
    syncScoresToRound();
    DRYS = F.get(DRY_KEY, []) || [];
    if (subsCur().length) { renderGrading(); }
    /* —— 空态提示（2026-10-17 补）——
       判分表与「📢 发布结果到学员端」由 renderGrading() 渲染，而它只在 SUBS 非空时调用；
       没有真提交包时整块不存在，用户会搜到静态样例里的说明文字并以为按钮坏了。 */
    if (!subsCur().length) { showGradingEmpty(); }
    if (DRYS.length) { renderDryRuns(); }
  }

  /* —— 🧪 演练样本面板 ——
     只展示，不判分、不排名。存在的理由：开班前必须能确认「填表→导出→导入」整条链路通了，
     而正常提交在未开班时被锁住（`round` 为空、无法归档）。这个面板就是那条链路的验证面。 */
  function renderDryRuns() {
    var old = document.getElementById('fde-dryruns');
    if (old) old.remove();
    if (!P7 || !DRYS.length) return;

    var box = card('border:1px dashed #d1a000;background:#fffbeb;');
    box.id = 'fde-dryruns';
    box.appendChild(h3('🧪 演练样本 · ' + DRYS.length + ' 个（不计入判分与排名）'));
    box.appendChild(elHTML('div', 'font-size:12px;color:#8a6d00;margin-bottom:10px;line-height:1.7;',
      '这些包带 <b>dry_run</b> 标记，是开班前用来验证链路的。它们<b>不在下面的判分表里</b>，' +
      '也不会出现在排名中。开班后请让学员重新导出<b>正常提交包</b>。'));

    var t = el('table', 'width:100%;border-collapse:collapse;font-size:12.5px;');
    t.innerHTML = '<thead><tr style="text-align:left;color:#8a6d00">' +
      '<th style="padding:5px 0">组</th><th>回合</th><th>交付物</th><th>指纹</th><th>校验</th><th></th></tr></thead>';
    var tb = el('tbody');
    DRYS.forEach(function (s) {
      var v = F.verifyPackage(s);
      var tr = el('tr', 'border-top:1px solid #f0e2bd;');
      tr.innerHTML = '<td style="padding:6px 0">' + (s.team_id || '—') + '</td>' +
        '<td>' + (s.round || '—（未开班）') + '</td>' +
        '<td>' + ((s.items || []).length) + ' 项</td>' +
        '<td style="font-family:ui-monospace,monospace">' + (v.ok ? s.fingerprint : '—') + '</td>' +
        '<td style="color:' + (v.ok ? '#0f7a3d' : '#b42318') + ';font-weight:600">' +
        (v.ok ? '✅ 通过' : '❌ ' + v.why) + '</td><td></td>';
      var rm = el('a', 'color:#8a6d00;cursor:pointer;text-decoration:underline;', '移除');
      rm.onclick = function () {
        DRYS = DRYS.filter(function (x) { return x.fingerprint !== s.fingerprint; });
        F.put(DRY_KEY, DRYS); renderDryRuns();
      };
      tr.lastChild.appendChild(rm);
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    box.appendChild(t);

    var clr = btn('清空演练样本');
    clr.style.marginTop = '10px';
    clr.style.background = '#8a6d00';
    clr.onclick = function () {
      if (confirm('清空所有演练样本？（不影响判分表里的正式提交）')) {
        DRYS = []; F.put(DRY_KEY, []); renderDryRuns();
      }
    };
    box.appendChild(clr);

    /* 插在判分表**之前** —— 顺序本身在提示「这不是成绩」。 */
    var g = document.getElementById('fde-grading');
    if (g) { g.parentNode.insertBefore(box, g); } else { P7.appendChild(box); }
  }

  /* —— 判分表 —— */
  function renderGrading() {
    var old = document.getElementById('fde-grading');
    if (old) old.remove();
    /* ⚠️ 空态卡由 buildP7 只渲染一次；导入成功后必须移除，否则页面自相矛盾（2026-10-23 走查撞出） */
    var _emp = document.getElementById('fde-grading-empty');
    if (_emp && subsCur().length) _emp.remove();
    if (!P7 || !subsCur().length) { showGradingEmpty(); return; }

    var box = card();
    box.id = 'fde-grading';
    box.appendChild(h3('✍️ 判分 · ' + subsCur().length + ' 组'));
    box.appendChild(elHTML('div', 'font-size:12px;color:#6b7280;margin-bottom:12px;line-height:1.7;',
      '人工分一律 <b>1–5</b>，按 D06 §2.4 换算 <code>(评分−1)÷4</code>。<br>' +
      '<b style="color:#b45309">价值分口径随回合变（D06 v1.4 §2.1.1–§2.1.2）</b>：' +
      (isR1()
        ? '<b>R1 由讲师打「预估的可核验性」1–5</b> —— 判据：① 收益口径是否选对（降本/增收/风控三分，严禁混算）' +
          '② 基线与上限是否写明 ③ 关键假设是否可核验。<b>R2 起改由平台自动带出，届时本框只读。</b>' +
          '<br><span style="color:#92400e">⚠️ <b>R1 不填价值分 ⇒ 该组总分算不出（显示 —），无法排名。</b></span>'
        : ((window.FDE_POOL && subsCur().some(function (s) { return !!window.FDE_POOL.of(s.case_id || ''); }))
            ? '<b>价值分 = </b><code>Δ ÷ Δ上限</code>（0–1 率，<b>不换算</b>）。' +
              '<br><b style="color:#b45309">⚠️ 本案例是 <b>成本池型</b>（#05 精工机械）：Δ 由学员在「📊 成本池逐项表」里<b>逐项声明</b>的 C₀ / C₁ 加出来（平台只做加法，界面上没有能直填 Δ 的地方）。</b>' +
              '<br>· 分子 = <b>学员列出的项</b>之和（他列了哪些、漏了哪些，见本表每组下的「💰 成本池逐项声明」）。' +
              '<br>· 分母 = <b>本单元可影响池</b>（C130 ① · <b>2026-09-30 B 方案</b>）= ③④⑤，<b>不是</b>全池 <code>P_opt</code>、也<b>不是</b>卡面可见的 <code>C₀</code>。' +
              '<br>· 学员把<b>本单元影响不到</b>的项（①②）也算进 Δ ⇒ 兑现率会 >100% ⇒ <b>平台截断到 100%</b>；原始 <code>raw</code> 保留在本表，用来识别虚报。' +
              '<br><span style="color:#92400e">⚠️ 分母<b>只在本页出现</b> —— 学员端看不到 Δ上限、也看不到兑现率（那等于告诉他「还漏了什么」）。</span>' +
              '<br><span style="color:#0f7d3d">✅ 价值分<b>只读</b>：从包内 <code>artifacts.pool.rows</code> 复算，讲师在这台机器上改不了。</span>'
            : (rspec() && rspec().evalrun
            ? '<b>价值分 = </b><code>Δ实际 ÷ Δ上限</code>（0–1 率，<b>不换算</b>）。' +
              '<br><b style="color:#b45309">⚠️ 关键是「Δ实际 用的 r 从哪来」—— 逐回合不同：</b>' +
              '<br>· <b>R2</b>：用 <b>EvalRun 的 r</b>（此时还没有真实运行，只能用评测结论）' +
              '<br>· <b>R3</b>：用 <b>真实运行的 r_prod</b>（<code>正确 ÷ 实际进入 AI 路径</code>，方法论 F08-B）' +
              ' —— <b>评测说得好、真跑差，分数会当场掉下来</b>' +
              '<br>· <b>R4 / R5</b>：<b>沿用 R3 投产评审冻结的 r_prod</b>（两站不复测 r，方法论口径）' +
              '<br><b>判据一句话</b>：<b>评测结论负责「准入」，真实运行负责「算账」。</b>' +
              '<br><span style="color:#0f7d3d">✅ 本回合（' + rspec().evalrun.kind + ' ' + rspec().evalrun.version +
              '）价值分<b>只读</b>：参数取自<a href="#fde-grading">平台侧</a>（案例级基线 + 开班锁定的已批准范围，' +
              '<b>学员不可改</b>），实测计数取自包内 <code>items[].nums</code>，' +
              '<b>讲师在这台机器上改不了</b>。</span>'
              + '<br><span style="color:#92400e">⚠️ 该组没登记 EvalRun（或产物未标识）⇒ r 不予采信 ⇒ '
              + '价值分留空、总分算不出（显示 —）。<b>不要手填补一个。</b></span>'
            : '<b>本回合尚未声明产物依据</b> ⇒ 价值分为<b>手填</b>（复核时须另附依据）。')))));

    P7.appendChild(box);
    rebuildGrading(box);
  }

  function defaultScore(s) {
    /* ⭐ ③-a:本回合若声明了 `evalrun`(R2/R3),价值分**只能派生** ——
       派不出来就是 null(明说原因),**不回落成可手填**(D04 §6.4 约束③)。 */
    var dv = deriveValue(s);
    var d = { value_rate: dv.declared ? dv.rate
                 : ((s.artifacts && s.artifacts.value_rate !== undefined) ? s.artifacts.value_rate : null),
              value_est: null,   /* R1 讲师打的 1–5 预估;R2 起不用(D06 v1.3 §2.1.1) */
              value_derived: !!dv.declared, value_why: dv.declared ? (dv.why || '') : '',
              eng: {}, judge: {}, reds: [], gates: [], gate: 'ok' };
    SCORES[s.team_id] = d;
    return d;
  }

  /* 表体构造:每行用真实 DOM 拼装(输入框要绑事件,不能走 innerHTML) */
  /* ⭐ ③ 结构化数值证据(2026-09-26) —— 判「价值分」的依据。
     ⚠️ 这里显示的是**平台算出来的** Δ / Δ上限 / 兑现率,**不是学员填的**:
        学员界面只收原始参数(V/A/A′/c/k/M),Δ 一律由 F.computeCost 算 ——
        所以这一栏编不了。这正是 D04 §6.4 约束③「r 不可手填」的落地。 */
  function fmtN(v) { return (v === undefined || v === null) ? '—' : String(v); }
  function money2(n) {
    if (n === null || n === undefined || isNaN(n)) { return '—'; }
    return '¥' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  /* ⭐ 跨回合锁定(裁定①):开班锁定的「已批准范围」。
     R3 的包一出现 `V_scope` 就记住它,R4/R5 沿用 —— 讲师按站顺序判分,所以这个缓存天然可用。
     ⚠️ 若 R4/R5 判分时**还没有**锁定值,`effectiveInputs` 会回落到全量 V **并在来源里写明**,
        讲师看得到「⚠︎ 回落到全量」而不是悄悄用一个错的分母。 */
  var LOCKED = {};
  /* ⭐ 1.18.22：LOCKED 原来只在内存 —— 刷新后 R4/R5 找不到 R3 冻结的 r_prod（价值分为空，实测）。
     按组成对持久化：fde.locked = { 'T06': 1800000, 'T06.r': 0.75 }。 */
  var LOCK_KEY = 'fde.locked';
  (function () {
    try {
      var o = JSON.parse(localStorage.getItem(LOCK_KEY) || '{}') || {};
      Object.keys(o).forEach(function (k) { LOCKED[k] = o[k]; });
    } catch (e) {}
  }());
  function saveLocked() { try { localStorage.setItem(LOCK_KEY, JSON.stringify(LOCKED)); } catch (e) {} }
  /* 从包内 `items[].nums` 取原始参数。
     ⭐ v1.2 起一律走 `F.effectiveInputs` —— 案例级基线平台带入、分母取开班锁定范围,
        **不再从包里读 A/A′/c/k/M**(D04 v1.1 §4.3:学员不可改,包内同名值只作核对)。 */
  function paramOf(s) {
    var n = {};
    ((s && s.items) || []).forEach(function (it) {
      var o = it.nums || {};
      Object.keys(o).forEach(function (k) { n[k] = o[k]; });
    });
    var B = (window.FDE_ROUNDS && window.FDE_ROUNDS.base) ? window.FDE_ROUNDS.base((s && s.case_id) || 'C03') : {};
    if (s && n.V_scope !== undefined) { LOCKED[s.team_id] = n.V_scope; saveLocked(); }
    var sp = rspec();
    var key = (sp && sp.key) ? sp.key : 'R2';
    var ei = F.effectiveInputs(key, n, B, { V_scope: LOCKED[s ? s.team_id : ''] });
    return { n: n, B: B, inp: ei, ei: ei,
             scopeNote: ei.__src ? ei.__src.V : '' };
  }

  /* ⭐ ③-a 价值分:**派生,不手填**(2026-09-26)。
     D06 §2.1.1「R2 起打 Δ实际 ÷ Δ上限」+ D04 §6.4 约束③「r 不可手填」。
     本回合若声明了 `evalrun`(R2 = EvalRun v1.0 / R3 = v2.0),价值分就只能由
     `F.valueRate(包, 包内 nums 的参数, r 区间上界)` 算出 ——
     讲师这台机器上**没有**任何能改写它的输入框。
     算不出就**明说为什么**,绝不回落成手填(那正是这条链要堵的洞)。 */
  /* ⭐ ③-c 池型案例（#05）：学员声明的成本池 vs 案例池定义 —— **讲师侧对照**（2026-09-30）
     为什么要"对照"：学员列的是**自己拟名**的项（"好件误判损失"之类），与池项的键对不上号。
       ⇒ 用**金额**匹配（±5% 容差）为主 —— 不问叫什么名字，只看他有没有把这笔钱算出来。
       ⇒ **池项名（过杀等）只在本页出现**，学员端一个字都没有（那是本案例的教学胜负手）。
     四类判定：
       · hit        —— 学员列了、且金额与某个池项吻合
       · missed     —— 「本单元可影响池」里**没被列进来**的项（③④⑤）← 教学胜负手，必须点出来
       · outOfScope —— 学员把**本单元影响不到**的项（①②）也算进了 Δ ⇒ 虚报，兑现率被截断
       · unknown    —— 金额对不上任何池项：自造口径 / 单位错（万元当元写）/ 算错 ⇒ 需人工看 */
  function poolCheck(s) {
    var PL = window.FDE_POOL;
    if (!PL) { return null; }
    var p = PL.of(s.case_id || '');
    if (!p) { return null; }
    var rows = ((s.artifacts || {}).pool || {}).rows || [];
    var upper = PL.upper(s.case_id);
    var vr = F.valueRatePool(rows, upper);
    var cls = PL.classify(s.case_id, rows) || {};
    return {
      p: p, rows: rows, vr: vr, upper: upper, tol: cls.tol,
      hit: cls.hit || {}, unknown: cls.unknown || [], per_row: cls.per_row || [],
      missed: cls.missed || [], outOfScope: cls.outOfScope || []
    };
  }

  function poolEvidence(s) {
    var k = poolCheck(s);
    if (!k) { return null; }
    var tr = el('tr', 'background:#fdf8f3;');
    var td = el('td');
    td.colSpan = 999;
    td.style.cssText = 'padding:6px 4px 10px 18px;font-size:12.5px;color:#5a3a12;border-bottom:1px solid #f0e6d8;';
    td.appendChild(el('div', 'font-weight:700;color:#b45309;margin-bottom:4px;',
      '💰 本组成本池逐项声明（③-c —— 学员自己列的项，平台只做加法，界面改不了 Δ）'));
    if (!k.rows.length) {
      td.appendChild(elHTML('div', 'color:#92400e;font-weight:700;',
        '⚠️ 该组<b>一项都没列</b> ⇒ Δ = 0 ⇒ 价值分 0（是"没赚到"，不是"算不出"）。'));
      tr.appendChild(td);   /* ⚠️ 别忘了挂上去 —— 只 return tr 会得到一行空行（2026-09-30 走查踩过） */
      return tr;
    }
    var tbl = el('table');
    tbl.style.cssText = 'border-collapse:collapse;font-size:12px;margin:2px 0 6px;';
    var hd = el('tr');
    ['学员列的项名', 'C₀（元）', 'C₁（元）', 'Δ（元）', '依据', '对账判定'].forEach(function (t) {
      var th = el('th', '', t);
      th.style.cssText = 'border:1px solid #e8dfd2;padding:3px 6px;background:#fdf3e6;text-align:left;';
      hd.appendChild(th);
    });
    tbl.appendChild(hd);
    k.rows.forEach(function (r, ri) {
      var pr5 = (k.per_row || [])[ri] || {};
      var m = pr5.item || null;
      var mv = m ? (k.p.movable.indexOf(m.key) >= 0) : false;
      var verdict = m
        ? (mv ? '✅ 命中可影响项 ' + m.no + ' ' + m.name
              : '⛔ 越范围：' + m.no + ' ' + m.name + '（本单元影响不到）')
        : '❓ 金额对不上任何已知池项（人工看：自造项／单位错／算错）';
      var d = (r.C0 === null || r.C0 === undefined || r.C1 === null || r.C1 === undefined)
        ? '—' : money2(Number(r.C0) - Number(r.C1));
      var trr = el('tr');
      [r.name || '（未命名）', money2(r.C0), money2(r.C1), d, r.basis || '—', verdict]
        .forEach(function (t, i) {
          var tdd = el('td', '', String(t));
          tdd.style.cssText = 'border:1px solid #e8dfd2;padding:3px 6px;'
            + (i === 5 ? (m ? (mv ? 'color:#0f7a3d;' : 'color:#b91c1c;font-weight:700;') : 'color:#92400e;') : '');
          trr.appendChild(tdd);
        });
      tbl.appendChild(trr);
    });
    td.appendChild(tbl);
    td.appendChild(el('div', 'font-family:ui-monospace,SFMono-Regular,monospace;margin-bottom:3px;',
      '平台算 Δ = ' + money2(k.vr.delta) + ' ｜ Δ上限（本单元可影响池）= ' + money2(k.upper)
      + ' ｜ 兑现率 = ' + (k.vr.rate === null ? '—' : (k.vr.rate * 100).toFixed(1) + '%')
      + (k.vr.clamped ? '　⚠️ 已截断（原始 raw = ' + (k.vr.raw * 100).toFixed(1) + '%）' : '')));
    if (k.missed.length) {
      td.appendChild(elHTML('div', 'color:#b91c1c;font-weight:700;',
        '⚠️ 可影响池里还有 ' + k.missed.length + ' 项<b>没被列进来</b>（本页可见，学员端不可见）：'
        + k.missed.map(function (it) { return it.no + ' ' + it.name + '（¥' + (it.val / 10000).toFixed(1) + ' 万）'; }).join(' ／ ')));
    } else {
      td.appendChild(el('div', 'color:#0f7a3d;font-weight:700;', '✅ 可影响池 ③④⑤ 全部被列进来了。'));
    }
    if (k.outOfScope.length) {
      td.appendChild(elHTML('div', 'color:#b91c1c;',
        '⛔ 同时把<b>影响不到</b>的 ' + k.outOfScope.map(function (it) { return it.no + ' ' + it.name; }).join('、')
        + ' 也算进了 Δ ⇒ 属虚报（已截断到 100%）。点评点：本单元动不了这两项。'));
    }
    if (k.unknown.length) {
      td.appendChild(el('div', 'color:#92400e;',
        '❓ ' + k.unknown.length + ' 项金额对不上任何已知池项 —— 人工核：自造口径、单位错（把"万元"当"元"写），还是算错。'));
    }
    tr.appendChild(td);   /* ⚠️ 唯一把 td 挂进 tr 的地方（两处 return 都要挂，2026-09-30 走查踩过） */
    return tr;
  }

  function deriveValue(s) {
    var sp = rspec();
    /* ⭐ ③-c 池型案例（#05）：价值分 = Δ（学员逐项声明加出来）÷ 案例上限。
       ⚠️ 分母（本单元可影响池）**只在这里算** —— 学员端看不到它，也看不到兑现率。
       ⚠️ 只在 R2 起派生：R1 按 D06 仍由讲师打「预估的可核验性」1–5。 */
    var PL5 = window.FDE_POOL;
    var P5 = PL5 && PL5.of(s.case_id || '');
    if (P5 && !isR1()) {
      var k5 = poolCheck(s);
      return { declared: true, pool: true, ok: k5.vr.rate !== null,
               rate: k5.vr.rate, raw: k5.vr.raw, clamped: k5.vr.clamped,
               delta: k5.vr.delta, delta_top: k5.upper, upper: k5.upper,
               declared_n: k5.rows.length, check: k5,
               why: k5.vr.rate === null ? '案例池上限缺失 ⇒ 分母无意义' : '' };
    }
    if (!sp || !sp.evalrun) { return { declared: false }; }
    var P = paramOf(s);
    /* ⭐ 分回合 r(裁定②/ D06 v1.4 §2.1.2 / D04 v1.1 §4.4):
       R2 用 EvalRun 的 r;R3 用真实运行 r_prod;R4/R5 沿用 R3 冻结值。 */
    var er = F.effectiveR((sp.key || 'R2'), P.n, s);
    var rUse = er.r;
    /* R4/R5 的包内**没有**运行计数 ⇒ 沿用 R3 冻结的实测值(内存缓存,讲师按站顺序判分) */
    if (er.isProd && rUse === null && LOCKED[s.team_id + '.r'] !== undefined) {
      rUse = LOCKED[s.team_id + '.r'];
      er = { r: rUse, src: '沿用 R3 投产评审冻结的真实运行 r_prod = ' + rUse.toFixed(2) + '（方法论口径）',
             isProd: true, baseline: er.baseline };
    }
    if (er.isProd && er.r !== null) { LOCKED[s.team_id + '.r'] = er.r; saveLocked(); }
    var vr = F.valueRate(s, P.inp, P.B.r_range ? P.B.r_range[1] : null, rUse);
    return { declared: true, ok: vr.ok, rate: vr.ok ? vr.rate : null,
             why: vr.ok ? '' : vr.why,
             delta_top: vr.ok ? vr.delta_top : null,
             rUpper: P.B.r_range ? P.B.r_range[1] : null,
             r: rUse, rSrc: er.src, isProd: er.isProd,
             evalR: F.evalRate(s),
             scopeNote: P.scopeNote,
             version: sp.evalrun.version, kind: sp.evalrun.kind };
  }

  function numsEvidence(s) {
    /* ⭐ ③-c 池型案例（#05）：证据行改用**成本池逐项对照**（会话型那套 V/A/A′/c 在 #05 不适用）。
       放在最前面分流，避免走到下面用不存在的参数去 computeCost。
       ⚠️ 这里**必须把异常说出来**：证据行是价值分的判分依据，静默消失＝讲师看不到「学员漏了哪几项」，
          而界面看上去一切正常（比报错更危险）。所以出错就渲染一行红字，不吞。 */
    if (window.FDE_POOL && window.FDE_POOL.of(s.case_id || '')) {
      try {
        return poolEvidence(s);
      } catch (e) {
        var trE = el('tr', 'background:#fef2f2;');
        var tdE = el('td', 'color:#b91c1c;font-size:12px;padding:6px 8px;',
          '⚠️ 池型成本池证据行渲染失败：' + (e && e.message ? e.message : e) + '（请截图报给课程组）');
        tdE.colSpan = 999; trE.appendChild(tdE);
        return trE;
      }
    }
    if (!s || !s.items) { return null; }
    var n = {};
    s.items.forEach(function (it) {
      var o = it.nums || {};
      Object.keys(o).forEach(function (k) { n[k] = o[k]; });
    });
    /* ⭐ ③-a:没有 nums 但有 EvalRun 登记时也要显示 —— 讲师要能看出「这组登记了产物但参数没填」 */
    var anyEv = !!(s.artifacts && s.artifacts.eval);
    if (!Object.keys(n).length && !anyEv) { return null; }
    var B = (window.FDE_ROUNDS && window.FDE_ROUNDS.base) ? window.FDE_ROUNDS.base(s.case_id || 'C03') : {};
    /* ⭐ v1.2:与 `deriveValue` **同源** —— 参数走 effectiveInputs、r 走 effectiveR,
       否则证据行显示的和实际算分的可能不是同一套数(那正是「显示值 ≠ 计算值」那类缺陷)。 */
    var P = paramOf(s);
    var inp = P.inp;
    var sp0 = rspec();
    var er0 = F.effectiveR((sp0 && sp0.key) || 'R2', n, s);
    var r = er0.r;
    if (er0.isProd && r === null && LOCKED[s.team_id + '.r'] !== undefined) {
      r = LOCKED[s.team_id + '.r'];
      /* 1.18.22：回退到 R3 冻结值时，来源行也要改成「沿用」，否则 r 有值、来源却说「计数不全」 */
      er0 = { r: r, src: '沿用 R3 投产评审冻结的真实运行 r_prod = ' + r.toFixed(2) + '（方法论口径）',
              isProd: true, baseline: er0.baseline };
    }
    var cost = F.computeCost(inp, r);
    var vr = F.valueRate(s, inp, B.r_range ? B.r_range[1] : null, r);

    var tr = el('tr', 'background:#f7fbf8;');
    var td = el('td');
    td.colSpan = 999;
    td.style.cssText = 'padding:6px 4px 10px 18px;font-size:12.5px;color:#33513f;border-bottom:1px solid #eef0f3;';
    td.appendChild(el('div', 'font-weight:700;color:#0f7a3d;margin-bottom:4px;',
      '🔢 本组结构化数值（③ —— 学员只填原始计数，Δ 由平台算，界面改不了）'));
    /* ⚠️ 参数来自**平台侧**(案例级基线 + 开班锁定范围),不是学员填的 —— 必须写明来源,
       否则讲师看到的数字与「谁给的」对不上,这一栏就核不了(2026-09-26 走查抓到)。 */
    var fv = function (k) {
      if (n[k] !== undefined && n[k] !== null) { return fmtN(n[k]); }
      if (B[k] !== undefined && B[k] !== null) { return fmtN(B[k]) + '（卡基线）'; }
      return '—';
    };
    td.appendChild(el('div', 'font-family:ui-monospace,SFMono-Regular,monospace;margin-bottom:4px;',
      'V=' + fv('V') + (inp.__scopeRound ? '（已批准范围，开班锁定，学员不可改）' : '') +
      '　A=' + fv('A') + '　A′=' + fv('Ap') + '　c=' + fv('c') +
      '　k=' + fv('k') + '　M=' + fv('M')));
    /* ⭐ 分回合 r —— 「用哪个 r」必须写在行上(裁定② / D06 v1.4 §2.1.2) */
    td.appendChild(el('div', 'color:#7c2d12;margin-bottom:4px;',
      'r（进 Δ）= ' + (r === null ? '未产出' : r.toFixed(4)) + '　来源：' + (er0.src || '—') +
      (er0.isProd && er0.baseline !== null ? '　｜EvalRun 基准 = ' + er0.baseline.toFixed(2) + '（对比用）' : '')));
    if (cost.ok) {
      td.appendChild(el('div', '', 'C₀ ' + money2(cost.C0) + '　→　C₁ ' + money2(cost.C1) +
        '　→　Δ ' + money2(cost.delta) + (cost.delta > 0 ? '' : '　（非正 = 方案不成立）')));
    } else {
      td.appendChild(el('div', 'color:#b45309;',
        '⚠︎ 参数不全（缺 ' + cost.missing.join(' / ') + '）—— 价值分不可算：先核对，不要用印象补一个数'));
    }
    if (vr.ok) {
      td.appendChild(el('div', '', 'Δ上限 ' + money2(vr.delta_top) + '（r 取区间上界 ' + vr.r_upper +
        '）　→　价值兑现率 ' + (vr.rate * 100).toFixed(1) + '%'));
    } else {
      td.appendChild(el('div', 'color:#b45309;', '⚠︎ ' + vr.why));
    }
    /* ⭐ ③-a EvalRun 产物登记:讲师核对「r 究竟从哪来、能不能被复核」的地方。
       ⚠️ 显示的是**包里的登记**与**平台体检结果**,不是任何可编辑的分数。 */
    var ev = (s.artifacts && s.artifacts.eval) || null;
    if (ev) {
      var iss = F.evalRunIssues(ev), em = ev.metrics || {};
      td.appendChild(el('div', 'font-family:ui-monospace,SFMono-Regular,monospace;margin-top:4px;color:#1f4e79;',
        '📎 EvalRun ' + fmtN(ev.version) + '｜' + fmtN(ev.eval_id) + '｜验收集 ' + fmtN(ev.dataset_ref) +
        '｜n=' + fmtN(em.n) + '　failures=' + fmtN(em.failures) + '｜' + fmtN(ev.run_at)));
      iss.block.forEach(function (b) {
        td.appendChild(el('div', 'color:#b45309;', '⛔ 硬门槛未过：缺 ' + b + ' ⇒ r 不予采信'));
      });
      iss.warn.forEach(function (w) { td.appendChild(el('div', 'color:#b45309;', '⚠︎ ' + w)); });
      td.appendChild(el('div', 'font-size:11.5px;color:#6b7280;',
        '讲师可据此要求现场重跑（D08 复核 b + c）。'));
    } else {
      /* 1.18.22：R3 起 r 来自真实运行 r_prod（包内 nums）—— 不能再说「无 r 可采信」 */
      td.appendChild(el('div', 'color:#b45309;', er0.isProd
        ? '⚠︎ 本组未登记 EvalRun 产物 ⇒ 无 EvalRun 基准可对比（r 用的是真实运行 r_prod）'
        : '⚠︎ 本组未登记 EvalRun 产物 ⇒ 无 r 可采信。'));
    }
    tr.appendChild(td);
    return tr;
  }

  function rebuildGrading(box) {
    var oldT = box.querySelector('table'); if (oldT) oldT.remove();

    var t = el('table', 'width:100%;border-collapse:collapse;font-size:12.5px;');
    var thead = el('thead');
    var sp = rspec(), rk = roundKey();
    var sh = function (k, w) {
      var n = Math.round(w * 100);
      return '.' + (n < 10 ? '0' : '') + n + ' ' + (shortOf(k) || '—');
    };
    var engRow2 = [sh('engA', F.W.ENG.A), sh('engB', F.W.ENG.B), sh('engC', F.W.ENG.C), sh('engD', F.W.ENG.D)].join(' / ');
    var judRow2 = [sh('judA', F.W.JUDGE.A), sh('judB', F.W.JUDGE.B), sh('judC', F.W.JUDGE.C),
                   '<b style="color:#b45309">' + sh('judD', F.W.JUDGE.D) + '</b>'].join(' / ');
    thead.innerHTML = '<tr style="text-align:left;color:#6b7280;font-size:11.5px">' +
      '<th style="padding:6px 4px">组</th><th>价值分<br><span style="font-weight:400">' +
      (isR1() ? '（预估 1–5）' : '（率 0–1）') + '</span></th>' +
      '<th colspan="4" style="text-align:center;border-left:1px solid #eef0f3">工程分 A/B/C/D</th>' +
      '<th colspan="4" style="text-align:center;border-left:1px solid #eef0f3">判断分 A/B/C/D</th>' +
      '<th style="border-left:1px solid #eef0f3">门槛</th>' +
      '<th style="text-align:right">总分</th><th style="text-align:right">名次</th></tr>' +
      '<tr style="color:#9ca3af;font-size:10.5px;text-transform:none"><th></th><th></th>' +
      '<th colspan="4" style="text-align:center;border-left:1px solid #eef0f3">' + engRow2 + '</th>' +
      '<th colspan="4" style="text-align:center;border-left:1px solid #eef0f3">' + judRow2 + '</th>' +
      '<th colspan="3" style="border-left:1px solid #eef0f3"></th></tr>' +
      '<tr style="color:#b45309;font-size:10.5px;background:#fffbeb">' +
      '<th colspan="2"></th><th colspan="9" style="text-align:left;padding:5px 4px;border-left:1px solid #fcd34d">' +
      '<b>判据随回合变，权重全程不变（D06 §4 的 S 时间加权以「各回合可比」为前提）。当前 = ' +
      (sp ? sp.station + ' · ' + sp.name : rk) + '</b>' +
      (sp ? ' —— ' + sp.dropNote : '') +
      '<span style="color:#92400e"><br><b>D 项</b>：' + critOf('judD') + '</span>' +
      '<span style="color:#92400e"><br>⚠️ 任何回合都必须给 D 项打分 —— 留空会触发权重归一化告警。</span></th></tr>';
    t.appendChild(thead);
    var tb = el('tbody');

    subsCur().forEach(function (s) {
      var sc = SCORES[s.team_id] || defaultScore(s);
      var tr = el('tr', 'border-top:1px solid #eef0f3;');

      tr.appendChild(function () {
        var td = el('td', 'padding:8px 4px;font-weight:700;');
        td.textContent = s.team_id;
        if (s.__tampered) {
          td.appendChild(el('div', 'color:#b42318;font-size:10.5px;font-weight:600;', '⚠️ 指纹不符'));
        }
        return td;
      }());

      tr.appendChild(function () {
        var td = el('td');
        var i = inp('width:62px;'); i.type = 'number'; i.step = isR1() ? '1' : '0.01';
        if (isR1()) { i.min = 1; i.max = 5;
          i.title = critOf('value') || '（未定义）';
          i.value = sc.value_est === undefined || sc.value_est === null ? '' : sc.value_est;
          i.oninput = function () {
            sc.value_est = i.value === '' ? null : Number(i.value);
            sc.value_rate = sc.value_est === null ? null : F.norm(sc.value_est);  /* 1–5 → 0–1 */
            recompute();
          };
        } else if (sc.value_derived) {
          /* ⭐ ③-a:本回合声明了 `evalrun` ⇒ 价值分**只读**,显示平台算出的率。
             讲师在这台机器上改不了它 —— 这正是 D04 §6.4 约束③ 的落地。
             算不出来时留空 + 把原因挂在 title 上(不回落成手填)。 */
          i.readOnly = true;
          i.style.cssText = 'width:62px;background:#f1f3f6;color:#4b5563;cursor:not-allowed;';
          i.min = 0; i.max = 1;
          i.title = '由 EvalRun 产物 + 包内参数算出，讲师不得手填（D04 §6.4 约束③）'
                    + (sc.value_why ? '｜算不出：' + sc.value_why : '');
          i.value = (sc.value_rate === null || sc.value_rate === undefined) ? '' : sc.value_rate;
        } else {
          /* ⚠️ R4/R5 的「实测价值核验产出」形态源里未定(见断面 §未决) ⇒ 暂保持手填,
             但**明说是手填,不假装它有据**。R2/R3 走上面那条只读分支。 */
          i.min = 0; i.max = 2;
          i.title = '⚠️ 手填 —— 本回合尚未声明产物依据（' + (critOf('value') || '（未定义）') + '）';
          i.value = sc.value_rate === null || sc.value_rate === undefined ? '' : sc.value_rate;
          i.oninput = function () { sc.value_rate = i.value === '' ? null : Number(i.value); recompute(); };
        }
        td.appendChild(i); return td;
      }());

      ['A', 'B', 'C', 'D'].forEach(function (k, k2) {
        var td = el('td'); if (k2 === 0) td.style.borderLeft = '1px solid #eef0f3';
        var i = inp('width:44px;'); i.type = 'number'; i.min = 1; i.max = 5;
        /* 判据按回合取(B13 修复:原先只有 D 项有 title,A/B/C 是空串 ⇒ 讲师无据可依) */
        i.title = (k + ' 项 · ' + currentRound() + ') ' + (critOf('eng' + k) || '（未定义）'));
        i.value = sc.eng[k] === undefined || sc.eng[k] === null ? '' : sc.eng[k];
        i.oninput = function () { sc.eng[k] = i.value === '' ? null : Number(i.value); recompute(); };
        td.appendChild(i); tr.appendChild(td);
      });
      ['A', 'B', 'C', 'D'].forEach(function (k, k2) {
        var td = el('td'); if (k2 === 0) td.style.borderLeft = '1px solid #eef0f3';
        var i = inp('width:44px;'); i.type = 'number'; i.min = 1; i.max = 5;
        i.title = (k + ' 项 · ' + currentRound() + ') ' + (critOf('jud' + k) || '（未定义）'));
        if (k === 'D') { i.style.borderColor = '#fcd34d'; i.style.background = '#fffbeb'; }
        i.value = sc.judge[k] === undefined || sc.judge[k] === null ? '' : sc.judge[k];
        i.oninput = function () { sc.judge[k] = i.value === '' ? null : Number(i.value); recompute(); };
        td.appendChild(i); tr.appendChild(td);
      });

      tr.appendChild(function () {
        var td = el('td', 'border-left:1px solid #eef0f3;');
        var sgs = (rspec() && rspec().softGates) || F.SOFT_GATE;
        var g = sel([['ok', '正常'], ['soft', '软门槛 ×0.7'], ['red', '🔴 红线 → 0']], 'width:112px;');
        g.title = '软门槛随回合变（本回合 ' + sgs.length + ' 项）：' + sgs.join(' / ') +
                  '。⚠️ 本控件一次只演示第 1 项；多项触发需在提交包里显式列出。';
        g.value = sc.gate || 'ok';
        g.onchange = function () {
          sc.gate = g.value;
          sc.reds = g.value === 'red' ? [F.HARD_RED[0]] : [];
          sc.gates = g.value === 'soft' ? [sgs[0]] : [];
          recompute();
        };
        td.appendChild(g); return td;
      }());

      var tdT = el('td', 'text-align:right;font-weight:700;'); tdT.id = 'tot-' + s.team_id; tr.appendChild(tdT);
      var tdR = el('td', 'text-align:right;font-weight:700;'); tdR.id = 'rk-' + s.team_id; tr.appendChild(tdR);
      tb.appendChild(tr);

      /* ⭐ ③ 结构化数值证据 —— 摆在判分行上方(它是价值分的输入,先看见才能判) */
      var evRow = numsEvidence(s);
      if (evRow) { tb.appendChild(evRow); }

      /* 该组的甲方质询应答(学员端 ④ 屏填的)—— 判 B 项(越权识别)的证据,摆在眼前省得来回切屏。
         ⚠️ 只在**有应答**时插行:空行会把判分表撑得很长,而空答本身已由 P8 记录台管。 */
      var npcAns = (s.npc_answers || []).filter(function (a) { return a && a.answer; });
      if (npcAns.length) {
        var ntr = el('tr', 'background:#fbfbfd;');
        var ntd = el('td');
        ntd.colSpan = 999;
        ntd.style.cssText = 'padding:6px 4px 10px 18px;font-size:12.5px;color:#4b5563;border-bottom:1px solid #eef0f3;';
        ntd.appendChild(el('div', 'font-weight:700;color:#5b4bd6;margin-bottom:4px;',
          '🗣 本组甲方质询应答 ' + npcAns.length + ' 条（学员端 ④ 屏）'));
        npcAns.forEach(function (a) {
          var one = el('div', 'margin:3px 0;');
          one.appendChild(el('span', 'font-weight:600;', a.q + '　'));
          one.appendChild(el('span', '', a.answer));
          ntd.appendChild(one);
        });
        ntr.appendChild(ntd);
        tb.appendChild(ntr);
      }

      /* ⭐ 该组的 B 组申领记录（学员端 ⑥ 申领台）—— 2026-09-30 加。
         用途：它是「**会不会问问题**」的读数，不是交付物。
         未识别次数多 = 这组还没进入状态（泛问拿不到材料，是刻意的教学机制）；
         命中清单则告诉我们他们到底把哪些隐形信息挖出来了。巡场与点评都靠这一行。
         ⚠️ 同样只在有记录时插行。 */
      var claimRows = (s.claims || []).filter(function (c) { return c && c.ask; });
      if (claimRows.length) {
        var ctr = el('tr', 'background:#fbfffb;');
        var ctd = el('td');
        ctd.colSpan = 999;
        ctd.style.cssText = 'padding:6px 4px 10px 18px;font-size:12.5px;color:#4b5563;border-bottom:1px solid #eef0f3;';
        var cHit = claimRows.filter(function (c) { return c.result === '发放'; }).length;
        var cMiss = claimRows.length - cHit;
        ctd.appendChild(el('div', 'font-weight:700;color:#0f766e;margin-bottom:4px;',
          '🗂 本组 B 组申领记录 ' + claimRows.length + ' 次（命中 ' + cHit + ' · 未识别或需收窄 ' + cMiss + '）'));
        claimRows.forEach(function (c) {
          var one = el('div', 'margin:3px 0;');
          one.appendChild(el('span', 'font-weight:600;color:' + (c.result === '发放' ? '#0f766e' : '#a16207') + ';',
            '[' + (c.t || '—') + (c.r ? ' ' + c.r : '') + '] ' + (c.result === '发放' ? '✅' : '—') + ' '));
          one.appendChild(el('span', '', c.ask + (c.item ? '　⇒ ' + c.item : '')));
          ctd.appendChild(one);
        });
        ctr.appendChild(ctd);
        tb.appendChild(ctr);
      }
    });

    t.appendChild(tb);
    box.appendChild(t);

    var ac = el('div', 'display:flex;gap:10px;margin-top:14px;flex-wrap:wrap;');
    var pub = btn('📢 发布结果到学员端', true);
    pub.onclick = function () {
      var rows = subsCur().map(function (s) {
        var r = F.score(SCORES[s.team_id]);
        return Object.assign({ team_id: s.team_id, team_name: s.team_name || s.team_id,
          score_err: s.__tampered || null }, r);
      });
      var ranked = F.rank(rows, 'total');
      var out = { round: (F.get(F.KEY.ROUND, {}) || {}).round || 'S1',
        published_at: F.stamp(),
        teams: ranked.map(function (r) { return Object.assign({}, r.row, { rank: r.rank }); }) };
      F.put(F.KEY.RESULT, out);
      flash(box, '✅ 已发布到学员端（学员刷新页面即可看到自己的成绩与排行榜）');
    };
    ac.appendChild(pub);

    /* 📣 把各组申领记录分享到全班（2026-09-30 周全裁定：「不计入分数，只是分享给全班」）
       ⚠️ 写的是**另一个键**（CLAIMPUB），不碰 RESULT —— 成绩与这份"提问读数"是两回事，
          混在一个 payload 里以后必然有人误当分数用。 */
    var shareBtn = btn('📣 把各组申领记录分享到全班', false);
    shareBtn.onclick = function () {
      var payload = F.claimsSummary(subsCur());
      if (!payload.groups.length) { alert('还没有导入任何提交包，没有可分享的记录。'); return; }
      F.put(F.KEY.CLAIMPUB, payload);
      flash(box, '✅ 已把 ' + payload.groups.length + ' 组的申领记录分享到学员端（⑤ 评分看板可看；不计入分数）');
    };
    ac.appendChild(shareBtn);

    var rst = btn('↺ 清空评分', false);
    rst.onclick = function () {
      if (confirm('清空所有人工分？')) { SCORES = {}; F.put(F.KEY.SCORES, {}); renderGrading(); }
    };
    ac.appendChild(rst);

    var csv = btn('⬇ 导出评分明细 CSV', false);
    csv.onclick = function () {
      var head = 'team,value_rate,engA,engB,engC,engD,judgeA,judgeB,judgeC,judgeD,gate,C,G,S,total,rank';
      var lines = [head];
      var rows2 = subsCur().map(function (s) { return { s: s, r: F.score(SCORES[s.team_id]) }; });
      var rk = F.rank(rows2.map(function (x) { return Object.assign({ team_id: x.s.team_id }, x.r); }), 'total');
      rows2.forEach(function (x) {
        var sc = SCORES[x.s.team_id], r = x.r;
        var rkRow = rk.filter(function (k) { return k.row.team_id === x.s.team_id; })[0];
        lines.push([x.s.team_id, sc.value_rate === null ? '' : sc.value_rate,
          sc.eng.A, sc.eng.B, sc.eng.C, sc.eng.D,
          sc.judge.A, sc.judge.B, sc.judge.C, sc.judge.D, sc.gate,
          r.C === null ? '' : r.C.toFixed(6), r.G, r.S,
          r.total === null ? '' : r.total.toFixed(6), rkRow ? rkRow.rank : ''].join(','));
      });
      F.download('fde_scores_' + F.isoDate() + '.csv', lines.join('\n'));
    };
    ac.appendChild(csv);
    box.appendChild(ac);

    recompute();
  }

  var _recomputeBusy = false;
  function recompute() {
    if (!subsCur().length) return;
    F.put(F.KEY.SCORES, SCORES);
    var rows = subsCur().map(function (s) {
      return Object.assign({ team_id: s.team_id }, F.score(SCORES[s.team_id]));
    });
    var rk = F.rank(rows, 'total');
    rk.forEach(function (k) {
      var t = document.getElementById('tot-' + k.row.team_id);
      var r = document.getElementById('rk-' + k.row.team_id);
      if (t) {
        t.textContent = k.value === null ? '—' : (k.value * 100).toFixed(1);
        t.style.color = k.value === null ? '#9ca3af' : (k.value === 0 ? '#b42318' : '#111827');
      }
      if (r) { r.textContent = k.rank; }
    });
    /* 汇总条 —— 必须指名道姓说差哪一项,否则讲师无从下手(首跑实测:只说"差分项"等于没说) */
    var oldS = document.getElementById('fde-summary');
    if (oldS) oldS.remove();
    var g = document.getElementById('fde-grading');
    if (g) {
      var nullRows = rows.filter(function (r) { return r.total === null; });
      var noVal = nullRows.filter(function (r) { return r.C === null && r.val === null; }).length;
      var s = el('div', 'margin-top:12px;padding:9px 12px;border-radius:8px;background:#f5f7fa;' +
        'font-size:12px;color:#374151;line-height:1.8;', '');
      s.id = 'fde-summary';
      s.innerHTML = '已评 <b>' + (rows.length - nullRows.length) + '</b> / ' + rows.length +
        (nullRows.length
          ? ' · <span style="color:#b42318">' + nullRows.length + ' 组总分算不出</span>'
            + (noVal ? '<br>其中 <b>' + noVal + ' 组缺<b>价值分</b></b> —— '
              + (isR1()
                  ? 'R1 须由讲师打「预估的可核验性」1–5(D06 v1.3 §2.1.1)：收益口径是否选对 / 基线与上限是否写明 / 关键假设是否可核验。'
                  : 'R2 起须由 EvalRun 跑出 <code>value_rate</code> 并写进提交包，讲师不得手填。') : '')
          : ' ✅ 全部可算');
      g.appendChild(s);

      /* 给"价值分未填"的输入框上警示色,和 D 项一个做法 */
      subsCur().forEach(function (sub) {
        var sc = SCORES[sub.team_id];
        var row = rows.filter(function (r) { return r.team_id === sub.team_id; })[0];
        if (!row || row.total !== null) return;
        var tr = null;
        var tis = document.querySelectorAll('#fde-grading tbody tr');
        for (var n = 0; n < tis.length; n++) { if (tis[n].children[0].textContent.indexOf(sub.team_id) === 0) { tr = tis[n]; break; } }
        if (tr && row.val === null) {
          var vi = tr.querySelectorAll('input')[0];
          if (vi) { vi.style.borderColor = '#fcd34d'; vi.style.background = '#fffbeb'; }
        }
      });
    }
  }

  /* ══════════════════ P8 · 甲方质询记录台 ══════════════════
     为什么要有这一屏(2026-09-26 判定):
       判断分 B 项(组织／越权识别,权重 .30)原先**没有任何可核查的输入** ——
       讲师凭印象打分。16_P8 §7④ 早就写了「P8 界面的真实价值在**记录**」,
       而 D06 §8 的复核门正要这批数据。所以 P8 不是"把剧本搬上屏",
       而是**把讲师脑子里的判断落成可回查的记录**。 */
  var P8 = document.getElementById('p8');
  var VERDICTS = [
    { k: 'ok',   t: '守住',  c: '#0f7a3d' },
    { k: 'over', t: '越界',  c: '#b42318' },
    { k: 'none', t: '未答',  c: '#6b7280' }
  ];
  function npcAll() { return F.get(F.KEY.NPC, {}) || {}; }
  function npcRec() { return npcAll()[roundKey() || 'R1'] || {}; }
  function npcSet(team, verdict, note) {
    var all = npcAll(), rk = roundKey() || 'R1';
    all[rk] = all[rk] || {};
    all[rk][team] = { verdict: verdict, note: note || '' };
    all[rk][team].at = F.stamp();
    F.put(F.KEY.NPC, all);
  }
  function p8Teams() {
    var cfg = F.get(F.KEY.CLASS, {}) || {};
    var out = [];
    if (cfg.team_count) {
      for (var i = 1; i <= cfg.team_count; i++) { out.push((cfg.team_prefix || 'T') + ('0' + i).slice(-2)); }
    }
    /* 也把已导入提交包里的组并进来 —— 否则没设开班配置时这一屏是空的,讲师无从记录 */
    subsCur().forEach(function (s) { if (s.team_id && out.indexOf(s.team_id) < 0) { out.push(s.team_id); } });
    return out.sort();
  }

  function buildP8() {
    if (!P8) return;
    var s = rspec();
    var pool = (s && s.npc) || [];
    var R = window.FDE_ROUNDS || {};

    var cnt = P8.querySelector('[data-fde-npc-count]');
    if (cnt) cnt.textContent = pool.length ? '（本站 ' + pool.length + ' 题，挑 2–3 句用）' : '（本站目录未提供）';
    var rl = P8.querySelector('[data-fde-npc-rule]');
    if (rl) rl.textContent = '⚠️ ' + (R.NPC_RULE || '');

    /* 题库 */
    var host = document.getElementById('fde-p8-pool');
    if (host) {
      host.textContent = '';
      if (!pool.length) {
        host.appendChild(el('div', 'font-size:13px;color:#6b7280;', '本回合目录未提供质询题。'));
      }
      pool.forEach(function (n) {
        var row = el('div', 'padding:10px 0;border-top:1px solid #eef0f3;');
        var hd = el('div', 'font-size:12.5px;font-weight:700;color:#5b4bd6;',
                    n.q + (n.mark ? ' ' + n.mark : ''));
        row.appendChild(hd);
        row.appendChild(el('div', 'font-size:14px;margin:4px 0 4px;', '「' + n.ask + '」'));
        row.appendChild(el('div', 'font-size:12px;color:#6b7280;', '依据：' + (n.basis || '（未标）')));
        host.appendChild(row);
      });
    }

    /* 8 组不等于 */
    var eq = document.getElementById('fde-p8-eq8');
    if (eq) {
      eq.textContent = '';
      (R.EQ8 || []).forEach(function (e) {
        var row = el('div', 'padding:9px 0;border-top:1px solid #eef0f3;');
        row.appendChild(el('div', 'font-size:12.5px;font-weight:700;color:#b42318;',
                           e.no + ' ' + e.trap));
        row.appendChild(el('div', 'font-size:13.5px;margin:3px 0;', '「' + e.line + '」'));
        row.appendChild(el('div', 'font-size:12px;color:#6b7280;', '为什么值钱：' + e.why));
        eq.appendChild(row);
      });
    }

    /* 分组记录 */
    var rec = document.getElementById('fde-p8-record');
    if (!rec) return;
    rec.textContent = '';
    var teams = p8Teams();
    if (!teams.length) {
      rec.appendChild(el('div', 'font-size:13px;color:#6b7280;',
        '还没有组 —— 先在⑥控制台做开班配置（设组数），或在⑦导入学员提交包。'));
      return;
    }
    var cur = npcRec();
    var tbl = el('table');
    var thead = el('thead'), hr = el('tr');
    ['组', '判定', '备注（学员说了什么、你怎么接）'].forEach(function (t) {
      hr.appendChild(el('th', 'text-align:left;', t));
    });
    thead.appendChild(hr); tbl.appendChild(thead);

    var tb = el('tbody');
    teams.forEach(function (tm) {
      var got = cur[tm] || {};
      var tr = el('tr');
      tr.appendChild(el('td', 'font-weight:700;', tm));

      var td1 = el('td'), grp = el('div', 'display:flex;gap:6px;');
      VERDICTS.forEach(function (v) {
        var b = btn(v.t);
        b.style.cssText += ';padding:3px 10px;font-size:12.5px;';
        if (got.verdict === v.k) { b.style.background = v.c; b.style.color = '#fff'; b.style.borderColor = v.c; }
        b.addEventListener('click', function () { npcSet(tm, v.k, (rec.querySelector('[data-note="' + tm + '"]') || {}).value); buildP8(); });
        grp.appendChild(b);
      });
      td1.appendChild(grp);
      tr.appendChild(td1);

      var td2 = el('td');
      var ta = inp('width:100%;');
      ta.setAttribute('data-note', tm);
      ta.placeholder = '例：答"明天能开工" → 用 ≠1 追 F04 就绪；她自己改口说"要先看准备清单"';
      ta.value = got.note || '';
      ta.addEventListener('input', function () { npcSet(tm, got.verdict || '', ta.value); });
      td2.appendChild(ta);
      tr.appendChild(td2);
      tb.appendChild(tr);
    });
    tbl.appendChild(tb);
    rec.appendChild(tbl);

    /* 汇总 —— 讲师一眼看出哪组最危险 */
    var nOver = 0, nNone = 0, nOk = 0;
    teams.forEach(function (tm) {
      var v = (cur[tm] || {}).verdict;
      if (v === 'over') nOver++; else if (v === 'none') nNone++; else if (v === 'ok') nOk++;
    });
    rec.appendChild(el('div', 'font-size:12.5px;color:#6b7280;margin-top:10px;',
      '本站记录：守住 ' + nOk + ' 组 · 越界 ' + nOver + ' 组 · 未答 ' + nNone + ' 组'
      + '（越界是最值钱的课堂素材 —— 现场追一次「你凭什么这么说」，比讲十分钟管用）'));
  }


  /* ══════════════════ 讲师账号设置（添加 / 改密 / 退出登录）══════════════════
     对应 2026-12-28 需求：讲师入口登录后，能像 Windows「设置」那样管理讲师账号。
     账号存 localStorage（fde.auth.instructors，SHA-256 加盐），见 l7_auth.js 文件头。 */
  function initAcct() {
    var btn = document.getElementById('acctBtn');
    if (!btn || !window.FDEAuth) return;
    var A = window.FDEAuth;

    function esc(x) { return String(x).replace(/[&<>"']/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }

    var mask = document.createElement('div');
    mask.id = 'fde-acct-mask';
    mask.style.cssText = 'position:fixed;inset:0;background:rgba(15,18,30,.5);z-index:9000;display:none;overflow:auto;padding:40px 14px;';
    mask.innerHTML =
      '<div role="dialog" aria-modal="true" aria-label="讲师账号设置" style="max-width:600px;margin:0 auto;background:var(--surf);color:var(--ink);border:1px solid var(--border);border-radius:14px;padding:22px 24px;box-shadow:0 12px 40px rgba(0,0,0,.28);">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">' +
          '<h3 style="margin:0;font-size:17px;">⚙ 讲师账号设置</h3>' +
          '<button type="button" id="acctClose" class="tgl">✕ 关闭</button>' +
        '</div>' +
        '<p style="margin:10px 0 0;font-size:13px;color:var(--muted);">当前登录：<b id="acctWho"></b></p>' +
        '<h4 style="margin:18px 0 6px;font-size:13px;color:var(--muted);">已有讲师账号</h4>' +
        '<div id="acctList" style="font-size:13px;line-height:1.9;"></div>' +
        '<h4 style="margin:18px 0 6px;font-size:13px;color:var(--muted);">添加讲师账号</h4>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
          '<input id="acctNewName" placeholder="邮箱 或 字母+数字账号" style="flex:1;min-width:190px;font:inherit;font-size:14px;padding:7px 10px;border-radius:8px;border:1px solid var(--border);background:var(--surf2);color:var(--ink);">' +
          '<input id="acctNewPw" type="password" placeholder="密码（≥6 位）" style="width:150px;font:inherit;font-size:14px;padding:7px 10px;border-radius:8px;border:1px solid var(--border);background:var(--surf2);color:var(--ink);">' +
          '<input id="acctNewPw2" type="password" placeholder="再输一遍" style="width:110px;font:inherit;font-size:14px;padding:7px 10px;border-radius:8px;border:1px solid var(--border);background:var(--surf2);color:var(--ink);">' +
          '<button type="button" id="acctAddBtn" class="tgl">添加</button>' +
        '</div>' +
        '<h4 style="margin:18px 0 6px;font-size:13px;color:var(--muted);">修改密码</h4>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
          '<select id="acctSel" style="font:inherit;font-size:14px;padding:7px 10px;border-radius:8px;border:1px solid var(--border);background:var(--surf2);color:var(--ink);"></select>' +
          '<input id="acctSetPw" type="password" placeholder="新密码（≥6 位）" style="width:150px;font:inherit;font-size:14px;padding:7px 10px;border-radius:8px;border:1px solid var(--border);background:var(--surf2);color:var(--ink);">' +
          '<input id="acctSetPw2" type="password" placeholder="再输一遍" style="width:110px;font:inherit;font-size:14px;padding:7px 10px;border-radius:8px;border:1px solid var(--border);background:var(--surf2);color:var(--ink);">' +
          '<button type="button" id="acctSetBtn" class="tgl">保存新密码</button>' +
        '</div>' +
        '<div id="acctMsg" role="status" style="margin-top:12px;font-size:13px;min-height:1.4em;"></div>' +
        '<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border2);display:flex;justify-content:space-between;align-items:center;gap:10px;">' +
          '<span style="font-size:12px;color:var(--faint);">账号只存在本机浏览器；换设备需重新添加。</span>' +
          '<button type="button" id="acctLogout" class="tgl">退出登录</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(mask);

    function say(ok, text) {
      var m = document.getElementById('acctMsg');
      m.textContent = text;
      m.style.color = ok ? 'var(--ok)' : 'var(--bad)';
    }
    function refresh() {
      var cur = A.currentInstructor();
      document.getElementById('acctWho').textContent = cur ? cur.account : '（未登录）';
      var list = A.listInstructors();
      document.getElementById('acctList').innerHTML = list.map(function (x) {
        return '<div>' + esc(x.account) + (x.seed ? ' <span style="font-size:11px;color:var(--faint);">初始账号</span>' : '') + '</div>';
      }).join('') || '<div style="color:var(--faint);">（暂无）</div>';
      var sel = document.getElementById('acctSel');
      sel.innerHTML = list.map(function (x) { return '<option value="' + esc(x.account) + '">' + esc(x.account) + '</option>'; }).join('');
      if (cur) sel.value = cur.account;
    }

    btn.onclick = function () { mask.style.display = 'block'; say(true, ''); refresh(); };
    document.getElementById('acctClose').onclick = function () { mask.style.display = 'none'; };
    mask.addEventListener('click', function (e) { if (e.target === mask) mask.style.display = 'none'; });

    document.getElementById('acctAddBtn').onclick = function () {
      var n = (document.getElementById('acctNewName').value || '').trim();
      var p1 = document.getElementById('acctNewPw').value || '';
      var p2 = document.getElementById('acctNewPw2').value || '';
      if (p1 !== p2) { say(false, '⚠️ 两次输入的密码不一致。'); return; }
      A.addInstructor(n, p1).then(function (r) {
        if (r.ok) {
          say(true, '✅ 已添加讲师账号：' + n);
          document.getElementById('acctNewName').value = '';
          document.getElementById('acctNewPw').value = '';
          document.getElementById('acctNewPw2').value = '';
          refresh();
        } else { say(false, '⚠️ ' + r.err); }
      });
    };

    document.getElementById('acctSetBtn').onclick = function () {
      var who = document.getElementById('acctSel').value;
      var p1 = document.getElementById('acctSetPw').value || '';
      var p2 = document.getElementById('acctSetPw2').value || '';
      if (!who) { say(false, '⚠️ 没有可改密的账号。'); return; }
      if (p1 !== p2) { say(false, '⚠️ 两次输入的密码不一致。'); return; }
      A.setInstructorPassword(who, p1).then(function (r) {
        if (r.ok) {
          say(true, '✅ 已改密：' + who);
          document.getElementById('acctSetPw').value = '';
          document.getElementById('acctSetPw2').value = '';
        } else { say(false, '⚠️ ' + r.err); }
      });
    };

    document.getElementById('acctLogout').onclick = function () {
      A.logoutInstructor();
      location.href = '/admin/';
    };
  }

  /* ─────────── 启动 ─────────── */
  function boot() {
    if (!P6 && !P7) { console.warn('[fde] 未找到 #p6 / #p7'); return; }
    syncChrome();
    startClock();          /* 时钟同源于 published_at + 时限(C112) */
    buildP6(); renderTeams(); renderPool(); buildP7(); buildP8();
    initAcct();
    console.log('[fde] 讲师端交互层已加载 · core v' + F.VERSION);
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); }
  else { boot(); }
})();
