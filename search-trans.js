'use strict';
(() => {
  const $ = sel => document.querySelector(sel);
  const HAN = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]|[\u{20000}-\u{3FFFF}]/u;
  const TRIM = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;
  const PREF_KEY = 'hannom_public_pref_v1';
  let LEX = null;
  let BASE_PREF = {};
  let USER_PREF = {};
  let PREF = {};
  let lexLoading = null;

  function loadUserPref() {
    try {
      const raw = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
      return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    } catch (err) {
      return {};
    }
  }

  function saveUserPref(key, nom) {
    if (nom == null) delete USER_PREF[key];
    else USER_PREF[key] = nom;
    PREF = Object.assign({}, BASE_PREF, USER_PREF);
    try {
      if (Object.keys(USER_PREF).length) localStorage.setItem(PREF_KEY, JSON.stringify(USER_PREF));
      else localStorage.removeItem(PREF_KEY);
    } catch (err) {}
  }
  let linesBlocks = [];
  let flatBlocks = [];
  let activeIndex = -1;
  let generation = 0;
  let zhGeneration = 0;
  let lastViLines = [];
  const zhCache = new Map();

  function addEl(parent, tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text != null) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  function ensureLex() {
    if (LEX) return Promise.resolve(LEX);
    if (lexLoading) return lexLoading;
    const api = window.HANNOM_PUBLIC_SEARCH;
    const loader = api.loadScript;
    const useRemote = document.documentElement.hasAttribute('data-data-base');
    lexLoading = Promise.all([
      loader(useRemote ? api.dataUrl('lex.js') : 'data/lex.js?v=1557d546781fdbe8', 'HANNOM_LEX'),
      loader(useRemote ? api.dataUrl('pref.js') : 'data/pref.js?v=e6e1bcd10943adff', 'HANNOM_PREF')
    ]).then(() => {
      LEX = window.HANNOM_LEX;
      BASE_PREF = Object.assign({}, LEX.pref || {}, window.HANNOM_PREF || {});
      USER_PREF = loadUserPref();
      PREF = Object.assign({}, BASE_PREF, USER_PREF);
      return LEX;
    }).catch(err => {
      lexLoading = null;
      throw err;
    });
    return lexLoading;
  }

  function tokenize(text) {
    const out = [];
    const re = /(\s+|[\p{L}\p{N}]+|[^\s\p{L}\p{N}]+)/gu;
    let m;
    while ((m = re.exec(text))) out.push(m[0]);
    return out;
  }

  function isPunct(t) { return !/[\p{L}\p{N}]/u.test(t); }

  function sylCands(syl) {
    const out = (LEX.words[syl] || []).slice();
    const seen = new Set(out.map(x => x[0]));
    for (const it of (LEX.reads[syl] || [])) {
      const ch = Array.isArray(it) ? it[0] : it;
      const lvl = Array.isArray(it) ? it[1] : 2;
      if (!seen.has(ch)) { out.push([ch, lvl]); seen.add(ch); }
    }
    return out;
  }

  function getPref(key, syls) {
    return PREF[key] ||
      PREF[syls.join(' ')] ||
      (syls.length === 1 ? PREF[syls[0]] : null) || null;
  }

  function candScore(n, syls, candsLvl) {
    let s = (LEX.fwd[n] || 0) * 100;
    const chars = Array.from(n);
    for (let k = 0; k < chars.length; k++) {
      s += (LEX.fch[chars[k]] || 0) + (LEX.cs[chars[k] + '\t' + (syls[k] || '')] || 0) * 50;
    }
    s += Math.max(0, 4 - (candsLvl[n] || 2)) * 400;
    for (const sy of syls) if (LEX.va[n + '\t' + sy]) s -= 6000;
    return s;
  }

  function rankCands(cands, syls, key) {
    const p = getPref(key || syls.join(' '), syls);
    const candsLvl = {};
    for (const [n, l] of cands) candsLvl[n] = l;
    return cands.map(([n, lvl]) => ({
      n, lvl, s: candScore(n, syls, candsLvl), pref: n === p,
      va: syls.some(sy => LEX.va[n + '\t' + sy])
    })).sort((a, b) => (b.pref - a.pref) || (b.s - a.s));
  }

  function isNear(rk) {
    if (!rk || rk.length < 2) return false;
    const f = n => (LEX.fch[n] || LEX.fwd[n] || 0);
    const a = f(rk[0].n), b = f(rk[1].n);
    if (b <= 0) return false;
    const hi = Math.max(a, b);
    return Math.abs(a - b) <= Math.max(20, hi * 0.35);
  }

  function buildBlocks(text) {
    const toks = tokenize(text);
    const res = [];
    let i = 0;
    const maxw = Math.min(LEX.maxw || 8, 8);
    while (i < toks.length) {
      const t = toks[i];
      if (/^\s+$/.test(t) || isPunct(t)) {
        res.push({ t: 'p', raw: t, txt: t });
        i++;
        continue;
      }
      let best = null;
      for (let n = Math.min(maxw, toks.length - i); n >= 1; n--) {
        const idx = [];
        let ok = true;
        for (let k = 0, j = i; k < n && j < toks.length; j++) {
          if (/^\s+$/.test(toks[j])) continue;
          if (isPunct(toks[j])) { ok = false; break; }
          idx.push(j);
          k++;
        }
        if (!ok || idx.length !== n) continue;
        const syls = idx.map(j => toks[j].replace(TRIM, '').toLowerCase());
        const key = syls.join(' ');
        const c = n === 1 ? sylCands(key) : LEX.words[key];
        if (c && c.length) { best = { idx, syls, key, cands: c }; break; }
      }
      if (best) {
        const ranked = rankCands(best.cands, best.syls, best.key);
        const nom = ranked[0] ? ranked[0].n : '';
        res.push({ t: 'w', syls: best.syls, key: best.key, cands: best.cands, nom, near: isNear(ranked) });
        i = best.idx[best.idx.length - 1] + 1;
        continue;
      }
      const syl = t.replace(TRIM, '').toLowerCase();
      const c = sylCands(syl);
      if (c && c.length) {
        const ranked = rankCands(c, [syl], syl);
        res.push({ t: 'w', syls: [syl], key: syl, cands: c, nom: ranked[0] ? ranked[0].n : '', near: isNear(ranked) });
      } else {
        res.push({ t: 'none', raw: t, txt: t, syls: [syl], key: syl, cands: [] });
      }
      i++;
    }
    return res;
  }

  function reverseLine(line) {
    const cs = Array.from(line);
    const out = [];
    let i = 0;
    while (i < cs.length) {
      if (!HAN.test(cs[i])) {
        out.push({ t: 'p', raw: cs[i] });
        i++;
        continue;
      }
      let hit = null;
      const maxn = Math.min(6, cs.length - i);
      for (let n = maxn; n >= 1; n--) {
        const seg = cs.slice(i, i + n);
        if (!seg.every(c => HAN.test(c))) continue;
        const q = seg.join('');
        const v = LEX.rev[q];
        if (v && v.length) { hit = { q, v }; i += n; break; }
      }
      if (hit) {
        const seen = new Set();
        const reads = [];
        for (const r of hit.v.slice().sort((a, b) => (a === a.toLowerCase() ? 0 : 1) - (b === b.toLowerCase() ? 0 : 1))) {
          const k = r.toLowerCase();
          if (!seen.has(k)) { seen.add(k); reads.push(k); }
        }
        out.push({ t: 'r', nom: hit.q, reads });
      } else {
        out.push({ t: 'r', nom: cs[i], reads: [] });
        i++;
      }
    }
    return out;
  }

  function splitHanRuns(line) {
    const out = [];
    let cur = '';
    let mode = null;
    const flush = () => { if (cur) { out.push({ han: mode === 'han', s: cur }); cur = ''; } };
    for (const c of Array.from(line)) {
      let m;
      if (HAN.test(c)) m = 'han';
      else if (/^\s$/.test(c)) m = mode || 'vi';
      else m = 'vi';
      if (mode && m !== mode) flush();
      mode = m;
      cur += c;
    }
    flush();
    return out;
  }

  function closePanel() {
    $('#trPanel').hidden = true;
    activeIndex = -1;
    $('#trOut').querySelectorAll('.w.on').forEach(el => el.classList.remove('on'));
  }

  function openForwardPanel(gi) {
    const b = flatBlocks[gi];
    if (!b || b.t !== 'w') return;
    activeIndex = gi;
    $('#trOut').querySelectorAll('.w.on').forEach(el => el.classList.remove('on'));
    const activeEl = $('#trOut').querySelector('.w[data-k="' + gi + '"]');
    if (activeEl) activeEl.classList.add('on');

    const panel = $('#trPanel');
    panel.replaceChildren();
    const head = addEl(panel, 'div', 'pn-h');
    addEl(head, 'b', '', b.syls.join(' '));
    const ranked = rankCands(b.cands, b.syls, b.key);
    const hasCustom = Object.prototype.hasOwnProperty.call(USER_PREF, b.key);
    addEl(head, 'span', 'hint', ranked.length + ' 個候選（選字會記住喺本機瀏覽器）');
    if (hasCustom) {
      const resetBtn = addEl(head, 'button', 'mini', '恢復預設');
      resetBtn.type = 'button';
      resetBtn.addEventListener('click', () => {
        saveUserPref(b.key, null);
        const reranked = rankCands(b.cands, b.syls, b.key);
        const topNom = reranked[0] ? reranked[0].n : b.nom;
        for (const x of flatBlocks) {
          if (x.t === 'w' && x.key === b.key) x.nom = topNom;
        }
        $('#trOut').querySelectorAll('.w[data-k]').forEach(el => {
          const x = flatBlocks[+el.dataset.k];
          if (x && x.key === b.key) {
            const chEl = el.querySelector('.ch');
            if (chEl) chEl.textContent = x.nom;
          }
        });
        openForwardPanel(gi);
      });
    }
    const closeBtn = addEl(head, 'button', 'pn-close', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '關閉');
    closeBtn.addEventListener('click', closePanel);

    const list = addEl(panel, 'div', 'pn-list');
    const shown = ranked.slice(0, 30);
    for (const r of shown) {
      const btn = addEl(list, 'button', 'cand' + (r.n === b.nom ? ' on' : ''));
      btn.type = 'button';
      const top = addEl(btn, 'span', 'c-top');
      addEl(top, 'span', 'c-nom', r.n);
      const meta = addEl(top, 'span', 'c-meta');
      const one = Array.from(r.n).length === 1;
      if (LEX.fwd[r.n]) addEl(meta, 'span', '', '詞頻 ' + LEX.fwd[r.n]);
      addEl(meta, 'span', '', one ? '字頻 ' + (LEX.fch[r.n] || 0) : '共現 ' + (LEX.cs[Array.from(r.n)[0] + '\t' + (b.syls[0] || '')] || 0));
      if (hasCustom && USER_PREF[b.key] === r.n) addEl(meta, 'span', 'pill ok', '自訂');
      else if (r.pref) addEl(meta, 'span', 'pill ok', '預設');
      if (r.va) addEl(meta, 'span', 'pill bad', '異體');
      if (r.lvl === 3) addEl(meta, 'span', 'pill', '無收');
      const gloss = (one ? '' : LEX.gloss[r.n]) || LEX.gloss[b.key] || '';
      if (gloss) addEl(btn, 'span', 'c-def', gloss);
      btn.addEventListener('click', () => {
        saveUserPref(b.key, r.n);
        for (const x of flatBlocks) {
          if (x.t === 'w' && x.key === b.key) x.nom = r.n;
        }
        $('#trOut').querySelectorAll('.w[data-k]').forEach(el => {
          const x = flatBlocks[+el.dataset.k];
          if (x && x.key === b.key) {
            const chEl = el.querySelector('.ch');
            if (chEl) chEl.textContent = r.n;
          }
        });
        openForwardPanel(gi);
      });
    }
    if (ranked.length > shown.length) addEl(list, 'p', 'hint', '…另有 ' + (ranked.length - shown.length) + ' 個候選');
    panel.hidden = false;
  }

  function openReversePanel(gi) {
    const b = flatBlocks[gi];
    if (!b || b.t !== 'r') return;
    activeIndex = gi;
    $('#trOut').querySelectorAll('.w.on').forEach(el => el.classList.remove('on'));
    const activeEl = $('#trOut').querySelector('.w[data-r="' + gi + '"]');
    if (activeEl) activeEl.classList.add('on');

    const panel = $('#trPanel');
    panel.replaceChildren();
    const head = addEl(panel, 'div', 'pn-h');
    addEl(head, 'b', '', b.nom);
    addEl(head, 'span', 'hint', b.reads.length ? b.reads.join(' / ') : '詞庫無此串');
    const closeBtn = addEl(head, 'button', 'pn-close', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '關閉');
    closeBtn.addEventListener('click', closePanel);

    const list = addEl(panel, 'div', 'pn-list');
    for (const ch of Array.from(b.nom)) {
      const row = addEl(list, 'div', 'rvrow');
      addEl(row, 'span', 'rv-ch', ch);
      const reads = (LEX.rev[ch] || []).slice(0, 6);
      addEl(row, 'span', 'rv-rd', reads.length ? reads.join(' / ') : '暫無讀音');
      const jump = addEl(row, 'button', 'mini', '查詢');
      jump.type = 'button';
      jump.addEventListener('click', () => window.HANNOM_PUBLIC_SEARCH.searchFor(ch));
    }
    panel.hidden = false;
  }

  function appendBlock(row, b, prev, next) {
    if (b.t === 'p') {
      if (/^\s+$/.test(b.raw)) {
        const isP = x => x && x.t === 'p' && !/^\s+$/.test(x.raw);
        if (isP(prev) || isP(next)) return;
        row.appendChild(document.createTextNode(b.raw));
        return;
      }
      const pz = String(b.raw).trim();
      if (pz) addEl(row, 'span', 'punct', pz);
      return;
    }
    const gi = flatBlocks.length;
    flatBlocks.push(b);
    if (b.t === 'none') {
      const el = addEl(row, 'span', 'w none', b.txt);
      el.title = '詞表無此詞';
      return;
    }
    if (b.t === 'r') {
      const el = addEl(row, 'button', 'w rev');
      el.type = 'button';
      el.dataset.r = String(gi);
      addEl(el, 'span', 'ch', b.nom);
      addEl(el, 'span', 'sy', b.reads.length ? b.reads.join(' / ') : '?');
      el.addEventListener('click', () => openReversePanel(gi));
      return;
    }
    const cls = 'w' + (b.cands.length > 1 ? ' multi' : '') + (b.near ? ' near' : '');
    const el = addEl(row, 'button', cls);
    el.type = 'button';
    el.dataset.k = String(gi);
    addEl(el, 'span', 'ch', b.nom);
    addEl(el, 'span', 'sy', b.syls.join(' '));
    el.addEventListener('click', () => openForwardPanel(gi));
  }

  async function translateText(text, engine) {
    const q = String(text || '').trim();
    if (!q) return '';
    const key = engine + '|' + q;
    if (zhCache.has(key)) return zhCache.get(key);
    let out = '';
    if (engine === 'mymemory') {
      const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(q) + '&langpair=vi|zh-TW';
      const resp = await fetch(url);
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const data = await resp.json();
      out = (data && data.responseData && data.responseData.translatedText) || '';
      if (!out) throw new Error((data && data.responseDetails) || '空回覆');
      out = out.replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
    } else {
      const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=vi&tl=zh-TW&dt=t&q=' + encodeURIComponent(q);
      const resp = await fetch(url, { cache: 'force-cache' });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const data = await resp.json();
      out = ((data && data[0]) || []).map(x => x[0] || '').join('').trim();
    }
    zhCache.set(key, out);
    return out;
  }

  function renderZhLines(viLines) {
    const engine = $('#selTrEngine') ? $('#selTrEngine').value : 'google';
    const myZhGen = ++zhGeneration;
    const boxes = Array.from($('#trOut').querySelectorAll('.zhline'));
    boxes.forEach((box, i) => {
      const raw = (viLines[i] || '').trim();
      if (!raw || engine === 'off') {
        box.textContent = '';
        box.hidden = true;
        return;
      }
      box.hidden = false;
      box.className = 'zhline';
      box.textContent = '翻譯中…';
      translateText(raw, engine).then(z => {
        if (myZhGen !== zhGeneration) return;
        box.className = 'zhline ok';
        box.textContent = z || '（空）';
      }).catch(err => {
        if (myZhGen !== zhGeneration) return;
        box.className = 'zhline err';
        box.textContent = '翻譯失敗（' + err.message + '）';
      });
    });
  }

  async function run() {
    const text = $('#trIn').value;
    const myGen = ++generation;
    zhGeneration++;
    closePanel();
    $('#trOut').replaceChildren();
    linesBlocks = [];
    flatBlocks = [];
    lastViLines = [];
    if (!text.trim()) {
      $('#trStatus').textContent = '請先輸入國語字或喃字。';
      return;
    }
    $('#trStatus').textContent = '正在載入詞庫…';
    try {
      await ensureLex();
      if (myGen !== generation) return;
    } catch (err) {
      if (myGen === generation) $('#trStatus').textContent = '詞庫載入失敗：' + err.message + '；請重試。';
      return;
    }

    const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    const out = $('#trOut');
    let hasForward = false;
    let wordCount = 0;

    for (const ln of lines) {
      const group = addEl(out, 'div', 'sent-group');
      const row = addEl(group, 'div', 'sent');
      const hasHan = HAN.test(ln);
      const hasNonHan = Array.from(ln).some(c => /\p{L}/u.test(c) && !HAN.test(c));
      let bs;
      if (hasHan && hasNonHan) {
        bs = [];
        for (const seg of splitHanRuns(ln)) {
          if (seg.han) bs.push(...reverseLine(seg.s));
          else {
            hasForward = true;
            bs.push(...buildBlocks(seg.s));
          }
        }
      } else if (hasHan) {
        bs = reverseLine(ln);
      } else {
        hasForward = true;
        bs = buildBlocks(ln);
      }
      linesBlocks.push(bs);
      let viLine = '';
      if (hasHan && !hasNonHan) {
        viLine = bs.map(b => b.t === 'r' ? (b.reads[0] || '') : b.raw).join(' ')
          .replace(/\s+([,.;:!?…])/g, '$1').trim();
      } else if (hasHan && hasNonHan) {
        viLine = bs.map(b => {
          if (b.t === 'r') return b.reads[0] || '';
          if (b.t === 'w') return b.syls.join(' ');
          if (b.t === 'none') return b.txt || '';
          return b.raw || '';
        }).join(' ').replace(/\s+([,.;:!?…])/g, '$1').replace(/\s{2,}/g, ' ').trim();
      } else {
        viLine = ln.trim();
      }
      lastViLines.push(viLine);
      for (let k = 0; k < bs.length; k++) {
        const b = bs[k];
        if (b.t === 'w' || b.t === 'r') wordCount++;
        appendBlock(row, b, bs[k - 1], bs[k + 1]);
      }
      const zhBox = addEl(group, 'div', 'zhline');
      zhBox.hidden = true;
    }

    if (hasForward) {
      const legend = addEl(out, 'div', 'tr-legend');
      const g = addEl(legend, 'span');
      addEl(g, 'i');
      g.appendChild(document.createTextNode('多於一個候選'));
      const n = addEl(legend, 'span');
      addEl(n, 'i', 'near');
      n.appendChild(document.createTextNode('候選頻率接近'));
    }
    $('#trStatus').textContent = '共 ' + wordCount + ' 個詞塊' + (lines.length > 1 ? '・' + lines.length + ' 行' : '') + '，點詞塊可看候選或讀音。';
    renderZhLines(lastViLines);
  }

  function copyTextValue(text, okMsg) {
    const done = () => { $('#trStatus').textContent = okMsg; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function copyNom() {
    if (!linesBlocks.length) {
      $('#trStatus').textContent = '尚未有轉寫結果可複製。';
      return;
    }
    const text = linesBlocks.map(bs => {
      let s = '';
      for (const b of bs) {
        if (b.t === 'w' || b.t === 'r') s += b.nom || '';
        else if (b.t === 'none') s += b.txt || '';
        else if (b.t === 'p' && !/^\s+$/.test(b.raw)) s += String(b.raw).trim();
      }
      return s;
    }).join('\n');
    copyTextValue(text, '已複製喃字。');
  }

  function copyVi() {
    if (!lastViLines.length) {
      $('#trStatus').textContent = '尚未有結果可複製。';
      return;
    }
    copyTextValue(lastViLines.join('\n'), '已複製國語字。');
  }

  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); }
    catch (err) { $('#trStatus').textContent = '複製失敗，請手動選取。'; }
    ta.remove();
  }

  function clearAll() {
    generation++;
    zhGeneration++;
    $('#trIn').value = '';
    $('#trOut').replaceChildren();
    linesBlocks = [];
    flatBlocks = [];
    lastViLines = [];
    closePanel();
    $('#trStatus').textContent = '輸入文字後按「轉寫／查詢」。';
    $('#trIn').focus();
  }

  $('#btnTr').addEventListener('click', run);
  $('#btnCopy').addEventListener('click', copyNom);
  if ($('#btnCopyVi')) $('#btnCopyVi').addEventListener('click', copyVi);
  $('#btnTrClear').addEventListener('click', clearAll);
  if ($('#selTrEngine')) {
    $('#selTrEngine').addEventListener('change', () => {
      if (lastViLines.length) renderZhLines(lastViLines);
    });
  }
  $('#trIn').addEventListener('keydown', ev => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
      ev.preventDefault();
      run();
    }
  });
})();
