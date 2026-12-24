/* EmailCheck site — language toggle + live tool widgets.
   The widgets call the real EmailCheck API at emailcheck-api.pages.dev. */
(function () {
  var API = 'https://emailcheck-api.pages.dev';

  /* ---------- language ---------- */
  var root = document.documentElement;
  function setLang(l) {
    root.setAttribute('data-lang', l);
    root.setAttribute('lang', l === 'zh' ? 'zh-CN' : 'en');
    try { localStorage.setItem('ec-lang', l); } catch (e) {}
  }
  var saved = null;
  try { saved = localStorage.getItem('ec-lang'); } catch (e) {}
  if (saved === 'zh' || saved === 'en') setLang(saved);
  document.querySelectorAll('[data-setlang]').forEach(function (b) {
    b.addEventListener('click', function () {
      setLang(root.getAttribute('data-lang') === 'zh' ? 'en' : 'zh');
    });
  });
  function lang() { return root.getAttribute('data-lang') === 'zh' ? 'zh' : 'en'; }
  var T = {
    en: { valid: 'Valid', risky: 'Risky', invalid: 'Invalid', unknown: 'Unknown', score: 'Health score', suggestion: 'Did you mean',
      why: 'Why', next: 'What to do',
      rSyntax: 'Not a valid address format', rDomain: 'Domain does not exist', rMx: 'No MX records',
      rNullMx: 'Null MX — the domain declares it accepts no mail',
      rTypo: 'Likely typo of the suggested address', rDisposable: 'Disposable (throwaway) domain',
      rRole: 'Role account', rCatchall: 'Catch-all risk possible', rOk: 'MX found; no risk signals',
      rUnknown: 'Check could not be completed (e.g. DNS timeout)',
      gValid: 'Passed the format and domain checks — can continue. Mailbox existence is not guaranteed.',
      gRisky: 'Review first: fix any typo, segment role/disposable addresses, keep out of a first cold send.',
      gInvalid: 'Format or domain check clearly failed — correct it first and do not send until it passes. Do not delete by default; a corrected address may be fine.',
      gUnknown: 'Retry later. Keep it out of this send, but do not remove it on this result alone.',
      syntax: 'Syntax', domain: 'Domain exists', mx: 'MX found', disposable: 'Disposable domain',
      role: 'Role account', free: 'Free provider', catchall: 'Catch-all risk', age: 'Domain age (days)',
      yes: 'yes', no: 'no', checking: 'Checking…', check: 'Check this address',
      failed: 'The check did not complete. The API may be unreachable from this browser right now — try again in a moment, or run the same check from the RapidAPI listing.' },
    zh: { valid: '有效', risky: '有风险', invalid: '无效', unknown: '未知', score: '健康分', suggestion: '你是不是指',
      why: '原因', next: '下一步',
      rSyntax: '地址格式不合法', rDomain: '域名不存在', rMx: '无 MX 记录',
      rNullMx: 'Null MX——该域名声明不接收邮件',
      rTypo: '疑似拼错（见建议地址）', rDisposable: '一次性域名',
      rRole: '角色账号', rCatchall: 'catch-all 风险为 possible', rOk: '有 MX；无风险信号',
      rUnknown: '检查没能完成（如 DNS 超时）',
      gValid: '通过格式和域名检查，可以继续。不保证邮箱本身存在。',
      gRisky: '先复核：改拼错、角色/一次性地址分段、别放进首次冷发。',
      gInvalid: '格式或域名检查明确失败——先纠正、通过前暂不发送。不要默认删除，改对了可能就能用。',
      gUnknown: '稍后重试。这次先别发，但不要凭这个结果就移除。',
      syntax: '格式', domain: '域名存在', mx: '有 MX 记录', disposable: '一次性域名',
      role: '角色账号', free: '免费邮箱服务商', catchall: 'Catch-all 风险', age: '域名年龄（天）',
      yes: '是', no: '否', checking: '检查中…', check: '检查这个地址',
      failed: '这次检查没跑完。当前浏览器可能连不上 API——稍后再试，或去 RapidAPI 产品页里跑同样的检查。' }
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function displayVerdict(d) {
    var c = d.checks || {}, sig = (d.signals || []).join(' ');
    if (/timeout|timed_out|dns_(error|failure|unavailable)|servfail|temporar|lookup_failed|check_unavailable/i.test(sig)) return 'unknown';
    if (c.syntax === true && c.domainExists === undefined && c.mxFound === undefined) return 'unknown';
    return (d.verdict || 'invalid').toLowerCase();
  }
  function reasons(d, t) {
    var c = d.checks || {}, parts = [];
    if (c.syntax === false) parts.push(t.rSyntax);
    if (c.domainExists === false) parts.push(t.rDomain);
    if (c.nullMx) parts.push(t.rNullMx);
    else if (c.mxFound === false && c.domainExists !== false && c.syntax !== false) parts.push(t.rMx);
    if (d.suggestion) parts.push(t.rTypo);
    if (c.disposable) parts.push(t.rDisposable);
    if (c.roleAccount) parts.push(t.rRole);
    if (d.catchAllRisk === 'possible') parts.push(t.rCatchall);
    if (displayVerdict(d) === 'unknown') parts.push(t.rUnknown);
    if (!parts.length) parts.push(t.rOk);
    return parts.join('; ');
  }
  function guide(v, t) {
    return v === 'valid' ? t.gValid : v === 'risky' ? t.gRisky : v === 'unknown' ? t.gUnknown : t.gInvalid;
  }

  /* ---------- single check ---------- */
  var form = document.getElementById('ec-form');
  if (form) {
    var input = document.getElementById('ec-email');
    var btn = document.getElementById('ec-btn');
    var box = document.getElementById('ec-result');
    var err = document.getElementById('ec-error');
    document.querySelectorAll('[data-sample]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        input.value = chip.getAttribute('data-sample');
        form.requestSubmit();
      });
    });
    var singleVersion = 0;
    input.addEventListener('input', function () {
      singleVersion++; box.className = 'result'; box.innerHTML = ''; err.className = 'err';
    });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var email = input.value.trim();
      if (!email) return;
      var t = T[lang()];
      var myVersion = singleVersion;
      btn.disabled = true; btn.textContent = t.checking;
      err.className = 'err'; box.className = 'result'; box.innerHTML = '';
      fetch(API + '/validate?email=' + encodeURIComponent(email))
        .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
        .then(function (d) {
          if (myVersion !== singleVersion) return; // address changed mid-check
          var v = displayVerdict(d);
          var c = d.checks || {};
          var rows = [
            [t.why, esc(reasons(d, t))],
            [t.next, esc(guide(v, t))],
            [t.score, esc(d.score) + ' / 100'],
            [t.syntax, c.syntax ? t.yes : t.no],
            [t.domain, c.domainExists ? t.yes : t.no],
            [t.mx, c.mxFound ? t.yes : t.no],
            [t.disposable, c.disposable ? t.yes : t.no],
            [t.role, c.roleAccount ? t.yes : t.no],
            [t.free, c.freeProvider ? t.yes : t.no],
            [t.catchall, esc(d.catchAllRisk)],
            [t.age, d.domainAgeDays == null ? '—' : esc(d.domainAgeDays)]
          ];
          if (d.suggestion) rows.unshift([t.suggestion, esc(d.suggestion)]);
          box.innerHTML =
            '<span class="stamp ' + esc(v) + '">' + esc(t[v] || v) + '</span>' +
            '<div class="kv">' + rows.map(function (r) {
              return '<div>' + r[0] + ': <b>' + r[1] + '</b></div>';
            }).join('') + '</div>' +
            '<p class="note">' + esc(d.note || '') + '</p>';
          box.className = 'result on';
        })
        .catch(function () { if (myVersion === singleVersion) { err.textContent = T[lang()].failed; err.className = 'err on'; } })
        .finally(function () { btn.disabled = false; btn.textContent = T[lang()].check; });
    });
  }

  /* ---------- batch check ---------- */
  var bform = document.getElementById('ecb-form');
  if (bform) {
    var binput = document.getElementById('ecb-input');
    var bbtn = document.getElementById('ecb-btn');
    var bbox = document.getElementById('ecb-result');
    var berr = document.getElementById('ecb-error');
    var batchVersion = 0;
    binput.addEventListener('input', function () {
      batchVersion++; bbox.className = 'result'; bbox.innerHTML = ''; berr.className = 'err';
    });
    bform.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var emails = binput.value.split(/[\s,;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (!emails.length) return;
      var seen = {}, deduped = [];
      emails.forEach(function (e) { var k = e.toLowerCase(); if (!seen[k]) { seen[k] = 1; deduped.push(e); } });
      emails = deduped;
      if (emails.length > 100) emails = emails.slice(0, 100);
      var myVersion = batchVersion;
      bbtn.disabled = true;
      berr.className = 'err'; bbox.className = 'result'; bbox.innerHTML = '';
      fetch(API + '/validate/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emails: emails })
      })
        .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
        .then(function (d) {
          if (myVersion !== batchVersion) return; // list changed mid-check
          var res = d.results || [];
          var c = { valid: 0, risky: 0, invalid: 0, disposable: 0, typoLikely: 0 };
          res.forEach(function (r) {
            if (c.hasOwnProperty(r.verdict)) c[r.verdict]++;
            if (r.checks && r.checks.disposable) c.disposable++;
            if (r.typoLikely) c.typoLikely++;
          });
          var head = '<div class="kv">' +
            '<div>Total: <b>' + res.length + '</b></div>' +
            '<div>Valid: <b>' + c.valid + '</b></div>' +
            '<div>Risky: <b>' + c.risky + '</b></div>' +
            '<div>Invalid: <b>' + c.invalid + '</b></div>' +
            '<div>Disposable: <b>' + c.disposable + '</b></div>' +
            '<div>Likely typos: <b>' + c.typoLikely + '</b></div></div>';
          var rows = res.map(function (r) {
            return '<div>' + esc(r.email) + ' → <b>' + esc(r.verdict) + '</b> (' + esc(r.score) + ')' +
              (r.suggestion ? ' · ' + esc(T[lang()].suggestion) + ': ' + esc(r.suggestion) : '') + '</div>';
          }).join('');
          bbox.innerHTML = head + '<div class="kv" style="grid-template-columns:1fr">' + rows + '</div>' +
            '<p class="note">' + esc(d.note || '') + '</p>';
          bbox.className = 'result on';
        })
        .catch(function () { if (myVersion === batchVersion) { berr.textContent = T[lang()].failed; berr.className = 'err on'; } })
        .finally(function () { bbtn.disabled = false; });
    });
  }
})();

/* Tool Tasting newsletter link in the shared footer. */
(function () { function add() { var f = document.querySelector('footer'); if (!f || f.querySelector('a[href="https://buttondown.com/tool-tasting"]')) return; var s = document.createElement('span'); s.innerHTML = ' &middot; <a href="https://buttondown.com/tool-tasting">Tool Tasting newsletter</a>'; f.appendChild(s); } if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add(); })();
