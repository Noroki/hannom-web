'use strict';
(() => {
  const $ = sel => document.querySelector(sel);
  const scripts = new Map();
  const pageSize = 30;
  const SUGGEST_POOL = [
    '字', '喃', 'chữ Nôm', 'Việt Nam', '愛', '山', '水', '風', '月', '花',
    'nước', 'người', 'trời', 'đất', 'nhà', 'trăng', 'yêu', 'mộng', 'tình', 'xuân',
    'học', 'thơ', 'đường', 'sông', 'mưa', 'biển', 'nắng', 'lòng', 'bạn', 'quê',
    '𡨸', '𡗶', '𡐙', '𣈜', '𣇞', '𫡠', '𢠩', '𦓡', '𡮣', '𠓺'
  ];
  const JUDGE_LABEL = { SV: 'SV 漢越音', NSV: 'NSV 非漢越音', OC: 'OC 古漢越音', V: 'V 純越詞', '純越詞': 'V 純越詞', '借詞': '借詞', 'N/A': 'N/A 詞源不明', '詞源未明': 'N/A 詞源不明', '非SV': 'NSV 非漢越音', '未定': '未定', '衝突': '衝突' };
  let loading = null;
  let index = null;
  let pools = { etys: [], forms: [], terms: [] };
  let allResults = [];
  let filteredResults = [];
  let kindFilter = 'all';
  let shown = 0;
  let generation = 0;
  const queryHistory = [];
  let activeQuery = '';

  const norm = normalizeHannomQuery;
  function fold(value) {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  }
  function loadScript(src, globalName) {
    if (scripts.has(src)) return scripts.get(src);
    const script = document.createElement('script');
    script.src = src;
    const promise = new Promise((resolve, reject) => {
      script.onload = () => {
        if (typeof window[globalName] === 'undefined') reject(new Error(src + ' 資料不完整'));
        else resolve();
      };
      script.onerror = () => reject(new Error(src + ' 載入失敗'));
      document.head.appendChild(script);
    }).catch(err => {
      scripts.delete(src);
      script.remove();
      throw err;
    });
    scripts.set(src, promise);
    return promise;
  }
  function isDark() {
    const t = document.documentElement.getAttribute('data-theme');
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  function syncThemeButton() {
    const btn = $('#btnTheme');
    if (!btn) return;
    btn.textContent = isDark() ? '☀' : '☾';
  }
  function toggleTheme() {
    const next = isDark() ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    syncThemeButton();
  }
  function renderSuggestions() {
    const box = $('#suggestChips');
    if (!box) return;
    const pool = SUGGEST_POOL.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    const picks = pool.slice(0, 7);
    const frag = document.createDocumentFragment();
    for (const term of picks) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = term;
      btn.addEventListener('click', () => {
        $('#query').value = term;
        search();
      });
      frag.appendChild(btn);
    }
    box.replaceChildren(frag);
  }
  async function currentFixes(H) {
    if (location.protocol === 'file:' || document.documentElement.hasAttribute('data-snapshot')) {
      return H.fixes || {};
    }
    try {
      const response = await fetch('api/state', { cache: 'no-store' });
      if (response.status === 404 || response.status === 405) {
        return H.fixes || {};
      }
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      if (!data || !data.fixes || typeof data.fixes !== 'object' || Array.isArray(data.fixes)) {
        throw new Error('資料格式不正確');
      }
      return Object.assign({}, H.fixes || {}, data.fixes);
    } catch (err) {
      return H.fixes || {};
    }
  }
  let wordHeadMap = new Map();
  function prepareIndex(payload) {
    const entries = Array.isArray(payload) ? payload : (payload.entries || []);
    pools = Array.isArray(payload)
      ? { etys: [], forms: [], terms: [] }
      : { etys: payload.etys || [], forms: payload.forms || [], terms: payload.terms || [] };
    wordHeadMap = new Map();
    const result = entries.map(row => {
      const [type, rawHead, reading, rawMeaning, example, estimated, judge, zone, rmark, note, senseRows, etyId, formsId, termsId, etyGroups] = row;
      const head = type === '詞' && rawHead
        ? String(rawHead).replace(/\s*※?(?:𡨸|字)翻音\s*/gu, '').trim()
        : rawHead;
      if (type === '詞' && head && reading) {
        const k = norm(reading);
        const cur = wordHeadMap.get(k);
        if (!cur || (cur.est && !estimated)) {
          wordHeadMap.set(k, { head, est: !!estimated });
        }
      }
      const sRows = Array.isArray(senseRows) ? senseRows : [];
      const meaning = rawMeaning || (sRows.length ? sRows.map(([, , g, z]) => z ? g + '（' + z + '）' : g).join('；') : '');
      const item = {
        type, head, reading, meaning, example, estimated: !!estimated,
        judge: judge || '', zone: zone || '', rmark: rmark || '', note: note || '',
        senseRows: sRows,
        etyId: typeof etyId === 'number' ? etyId : -1,
        formsId: typeof formsId === 'number' ? formsId : -1,
        termsId: typeof termsId === 'number' ? termsId : -1,
        etyGroups: Array.isArray(etyGroups) ? etyGroups : null
      };
      item.key = norm(type === '字' ? head : (reading || head));
      item.readingKey = norm(type === '字' ? reading : (reading ? head : ''));
      item.hay = norm([head, reading, example, meaning].join(' '));
      item.foldedKey = fold(item.key);
      item.foldedReading = fold(item.readingKey);
      item.foldedHay = fold(item.hay);
      return item;
    });
    return result;
  }
  function dataUrl(name) {
    const base = document.documentElement.getAttribute('data-data-base') || 'data/';
    return (base.endsWith('/') ? base : base + '/') + name;
  }
  const auxPromises = {};
  function auxUrl(name, localVer) {
    const isSnap = document.documentElement.hasAttribute('data-snapshot');
    const useRemote = document.documentElement.hasAttribute('data-data-base');
    return isSnap
      ? (useRemote ? dataUrl(name) : 'data/' + name + '?v=' + localVer)
      : 'data/' + name + '?v=' + localVer;
  }
  function loadAux(name, globalName, snapVer, localVer) {
    if (window[globalName]) return Promise.resolve();
    if (auxPromises[name]) return auxPromises[name];
    const isSnap = document.documentElement.hasAttribute('data-snapshot');
    const u = auxUrl(name, isSnap ? snapVer : localVer);
    auxPromises[name] = loadScript(u, globalName).catch(() => {});
    return auxPromises[name];
  }
  const ensurePos = () => loadAux('pos.js', 'HANNOM_POS', '44b642c184c09d49', '20261206d');
  const ensureIds = () => loadAux('ids.js', 'HANNOM_IDS', 'df4a8c4f33bdb6b9', '20261201b');
  const ensureWg = () => loadAux('wg.js', 'HANNOM_WG', '441f5325bf175d0e', '20261201c');
  const ensureDerive = () => loadAux('derive.js', 'HANNOM_DERIVE', 'c3dcfa28c7fb49c3', '20261206d');
  const wgShardPromises = new Map();
  function wgShardId(key) {
    let h = 0;
    for (const c of key) h = (h + c.codePointAt(0)) & 31;
    return h.toString(16).padStart(2, '0');
  }
  function ensureWgExtraFor(key) {
    if (!key) return Promise.resolve();
    if (window.HANNOM_WG_EXTRA && window.HANNOM_WG_EXTRA[key]) return Promise.resolve();
    const sid = wgShardId(key);
    if (wgShardPromises.has(sid)) return wgShardPromises.get(sid);
    const p = new Promise(resolve => {
      const s = document.createElement('script');
      s.src = 'data/wg_extra/' + sid + '.js?v=20270101';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => resolve();
      document.head.appendChild(s);
    });
    wgShardPromises.set(sid, p);
    return p;
  }
  function ensureData() {
    if (index) return Promise.resolve(index);
    if (loading) return loading;
    if (document.documentElement.hasAttribute('data-snapshot')) {
      const useRemote = document.documentElement.hasAttribute('data-data-base');
      loading = loadScript(
        useRemote ? dataUrl('search.js') : 'data/search.js?v=caa28b1089bc480f',
        'HANNOM_PUBLIC_DATA'
      ).then(() => {
        index = prepareIndex(window.HANNOM_PUBLIC_DATA);
        return index;
      }).catch(err => { loading = null; throw err; });
      return loading;
    }
    loading = Promise.all([
      loadScript('data/hannom.js?v=20261231etyfix', 'HANNOM'),
      loadScript('data/auto_fix.js?v=20261222leakfix', 'HANNOM_AUTOFIX'),
      loadScript('data/words.js?v=20261214ansyl', 'HANNOM_WORDS'),
      loadScript('data/zh.js?v=20261231glossfix', 'HANNOM_GZH'),
      loadScript('data/pos.js?v=20261206d', 'HANNOM_POS').catch(() => {}),
      loadScript('data/ids.js?v=20261201b', 'HANNOM_IDS').catch(() => {}),
      loadScript('data/wg.js?v=20261201c', 'HANNOM_WG').catch(() => {}),
      loadScript('data/derive.js?v=20261206d', 'HANNOM_DERIVE').catch(() => {}),
      loadScript('resolver.js?v=20270101', 'createHannomResolver')
    ]).then(async () => {
      const H = window.HANNOM;
      const fixes = await currentFixes(H);
      index = prepareIndex(buildHannomSearchEntries(H, window.HANNOM_WORDS, fixes, window.HANNOM_GZH));
      return index;
    }).catch(err => { loading = null; throw err; });
    return loading;
  }
  function addText(parent, tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = value;
    parent.appendChild(element);
    return element;
  }
  function addKv(dl, key, value) {
    if (!value) return;
    addText(dl, 'dt', '', key);
    addText(dl, 'dd', '', value);
  }
  function copyText(text, btn) {
    const flash = () => {
      const prev = btn.textContent;
      btn.textContent = '已複製';
      setTimeout(() => { btn.textContent = prev; }, 1200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(flash, () => fallbackCopy(text, flash));
    } else {
      fallbackCopy(text, flash);
    }
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (err) {}
    ta.remove();
  }
  function setTab(name) {
    const isTrans = name === 'trans';
    $('#tabSearch').classList.toggle('on', !isTrans);
    $('#tabSearch').setAttribute('aria-selected', String(!isTrans));
    $('#tabTrans').classList.toggle('on', isTrans);
    $('#tabTrans').setAttribute('aria-selected', String(isTrans));
    $('#viewSearch').hidden = isTrans;
    $('#viewTrans').hidden = !isTrans;
    const url = new URL(location.href);
    if (isTrans) url.searchParams.set('tab', 'trans');
    else url.searchParams.delete('tab');
    history.replaceState(null, '', url.href);
  }
  function updateBackButton() {
    const btn = $('#btnBack');
    if (btn) btn.hidden = queryHistory.length === 0;
  }
  function jumpSearch(term) {
    $('#query').value = term;
    search();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function posEntryOf(reading) {
    const P = window.HANNOM_POS;
    if (!P || !reading) return null;
    return P[String(reading).toLowerCase()] || null;
  }
  function idsOf(head) {
    const I = window.HANNOM_IDS;
    if (!I || !head) return '';
    return I[head] || '';
  }
  function wgGlossOf(term) {
    if (!term) return '';
    const k = String(term).toLowerCase().trim();
    const EX = window.HANNOM_WG_EXTRA;
    const W = window.HANNOM_WG;
    const v = (EX && EX[k]) || (W && W[k]) || null;
    if (!v) return '';
    const raw = v[0] || v[1] || '';
    if (!raw) return '';
    const first = String(raw).split(/[；;]/)[0].trim();
    return first.length > 28 ? first.slice(0, 28) + '…' : first;
  }
  function buildPosRow(reading) {
    const v = posEntryOf(reading);
    if (!v) return null;
    const row = document.createElement('div');
    row.className = 'pos-row';
    const addBadge = (region, pos, ipa) => {
      if (!ipa) return;
      const item = addText(row, 'span', 'pos-item', '');
      addText(item, 'span', 'pos-reg', region);
      if (pos) addText(item, 'span', 'pos-code', pos);
      addText(item, 'span', 'pos-ipa', ipa);
    };
    addBadge('北', v[0], v[1]);
    addBadge('中', v[2], v[3]);
    addBadge('南', v[4], v[5]);
    return row.children.length ? row : null;
  }
  function buildMcRow(head) {
    const M = window.HANNOM_MC;
    if (!M || !head) return null;
    const positions = M[head];
    if (!Array.isArray(positions) || !positions.length) return null;
    const row = document.createElement('div');
    row.className = 'derive-row mc-row';
    addText(row, 'span', 'meta-label', '中古');
    const wrap = addText(row, 'div', 'derive-chips', '');
    for (const pos of positions) {
      const chip = addText(wrap, 'span', 'derive-item', '');
      addText(chip, 'span', 'derive-rd', pos);
    }
    return row;
  }
  function buildDeriveRow(head) {
    const D = window.HANNOM_DERIVE;
    if (!D || !head) return null;
    const groups = D[head];
    if (!Array.isArray(groups) || !groups.length) return null;
    const row = document.createElement('div');
    row.className = 'derive-row';
    addText(row, 'span', 'meta-label', '推導');
    const wrap = addText(row, 'div', 'derive-chips', '');
    for (const [layer, readings] of groups) {
      const chip = addText(wrap, 'span', 'derive-item', '');
      if (layer) addText(chip, 'span', 'derive-layer', layer);
      addText(chip, 'span', 'derive-rd', readings);
    }
    return row;
  }
  function buildCharCard(item) {
    const card = document.createElement('article');
    card.className = 'result detail-card';

    const ety = item.etyId >= 0 ? pools.etys[item.etyId] : '';
    const forms = item.formsId >= 0 ? pools.forms[item.formsId] : null;
    const terms = item.termsId >= 0 ? pools.terms[item.termsId] : null;
    const hasEtyGroups = item.etyGroups && item.etyGroups.length > 1;

    const heading = addText(card, 'div', 'heading', '');
    addText(heading, 'h2', '', item.head);
    if (item.reading) addText(heading, 'span', 'reading', item.reading);
    if (item.judge) {
      const cls = item.judge === 'SV' ? 'tag sv' : (item.judge === '非SV' || item.judge === 'NSV') ? 'tag nsv' : 'tag warn';
      addText(heading, 'span', cls, JUDGE_LABEL[item.judge] || item.judge);
    }
    const ids = idsOf(item.head);
    if (ids) {
      const idsBadge = addText(heading, 'span', 'ids-badge', '結構 ' + ids);
      idsBadge.title = '表意文字描述序列 (IDS)：' + ids;
    }

    const auxSlot = addText(card, 'div', 'aux-slot', '');
    const posRow = buildPosRow(item.reading);
    if (posRow) auxSlot.appendChild(posRow);
    const mcRow = buildMcRow(item.head);
    if (mcRow) auxSlot.appendChild(mcRow);
    const deriveRow = buildDeriveRow(item.head);
    if (deriveRow) auxSlot.appendChild(deriveRow);

    const renderForms = (parent, list, compact) => {
      if (!list || !list.length) return;
      const row = addText(parent, 'div', 'card-meta links' + (compact ? ' in-ety' : ''), '');
      addText(row, 'span', 'meta-label', '異體');
      const wrap = addText(row, 'div', 'mini-chips', '');
      const ordered = list.includes(item.head)
        ? [item.head, ...list.filter(f => f !== item.head)]
        : list;
      for (const f of ordered) {
        const btn = addText(wrap, 'button', 'mini-chip' + (f === item.head ? ' self' : ''), f);
        btn.type = 'button';
        const fIds = idsOf(f);
        if (fIds) btn.title = '結構 ' + fIds;
        btn.addEventListener('click', () => jumpSearch(f));
      }
    };
    const renderEtyText = (parent, cls, text) => {
      const clean = String(text || '').trim();
      if (!clean) return;
      if (clean.length <= 120) {
        addText(parent, 'span', cls, clean);
        return;
      }
      const fold = document.createElement('details');
      fold.className = 'ety-fold';
      const sum = document.createElement('summary');
      sum.className = cls + ' ety-fold-sum';
      sum.textContent = clean.slice(0, 100) + '… ';
      addText(sum, 'span', 'fold-link', '展開');
      fold.appendChild(sum);
      const full = addText(fold, 'div', cls + ' ety-fold-full', clean + ' ');
      const collapseBtn = addText(full, 'button', 'fold-link fold-btn', '收起');
      collapseBtn.type = 'button';
      collapseBtn.addEventListener('click', () => { fold.open = false; });
      parent.appendChild(fold);
    };
    const renderSenseLine = (parent, [idx, pos, gloss, zh]) => {
      const line = addText(parent, 'div', 'u-gl', '');
      if (idx) addText(line, 'b', 'u-idx', '#' + idx);
      if (pos) addText(line, 'span', 'u-pos', pos);
      const txt = addText(line, 'span', 'u-txt', gloss);
      if (zh) addText(txt, 'span', 'u-zh', '（' + zh + '）');
    };
    const renderSensesBox = (parent, rows, fallbackMeaning) => {
      const box = addText(parent, 'div', 'cur-box', '');
      addText(box, 'h3', '', rows.length > 1 ? '義項（' + rows.length + ' 個）' : '義項');
      if (rows.length) {
        const limit = 3;
        rows.slice(0, limit).forEach(r => renderSenseLine(box, r));
        if (rows.length > limit) {
          const rest = rows.slice(limit);
          const fold = document.createElement('details');
          fold.className = 'senses-fold';
          const sum = document.createElement('summary');
          sum.className = 'fold-link senses-fold-sum';
          sum.textContent = '展開其餘 ' + rest.length + ' 個義項';
          fold.appendChild(sum);
          rest.forEach(r => renderSenseLine(fold, r));
          const foot = addText(fold, 'div', 'senses-fold-foot', '');
          const collapseSensesBtn = addText(foot, 'button', 'fold-link fold-btn', '收起義項 ▲');
          collapseSensesBtn.type = 'button';
          collapseSensesBtn.addEventListener('click', () => { fold.open = false; });
          box.appendChild(fold);
        }
      } else if (fallbackMeaning) {
        addText(box, 'div', 'u-gl', fallbackMeaning);
      } else {
        addText(box, 'p', 'note', '暫無釋義');
      }
    };

    if (item.rmark || item.zone) {
      const metaRow = addText(card, 'div', 'kv-inline', '');
      if (item.rmark) {
        const s = addText(metaRow, 'span', 'kv-inline-item', '');
        addText(s, 'span', 'meta-label', 'R 標記');
        addText(s, 'span', 'kv-inline-val', item.rmark);
      }
      if (item.zone) {
        const s = addText(metaRow, 'span', 'kv-inline-item', '');
        addText(s, 'span', 'meta-label', '準表');
        addText(s, 'span', 'kv-inline-val', item.zone);
      }
    }

    if (hasEtyGroups) {
      const formIds = new Set(item.etyGroups.map(g => g[1]));
      const sharedForms = formIds.size === 1 && forms && forms.length;
      if (sharedForms) renderForms(card, forms, false);
      item.etyGroups.forEach(([gEtyId, gFormsId, gSenses], gi) => {
        const wrap = addText(card, 'div', 'ety-wrap', '');
        const headRow = addText(wrap, 'div', 'ety-wrap-h', '');
        addText(headRow, 'span', 'ety-n', '詞源 ' + (gi + 1));
        const gEty = gEtyId >= 0 ? pools.etys[gEtyId] : '';
        if (gEty) renderEtyText(headRow, 'ety-wrap-t', gEty);
        if (!sharedForms && gFormsId >= 0) renderForms(wrap, pools.forms[gFormsId], true);
        renderSensesBox(wrap, Array.isArray(gSenses) ? gSenses : [], '');
      });
    } else {
      renderForms(card, forms, false);
      if (ety) {
        const etyEl = addText(card, 'div', 'card-meta', '');
        addText(etyEl, 'span', 'meta-label', '詞源');
        renderEtyText(etyEl, 'meta-body', ety);
      }
      renderSensesBox(card, item.senseRows, item.meaning);
    }

    const cleanExample = item.example
      ? item.example.replace(/\s*※(?:𡨸|字)翻音\s*/gu, ' ').replace(/\s+,/g, ',').replace(/\s{2,}/g, ' ').trim()
      : '';
    if (cleanExample) {
      const exParts = cleanExample.split(/[,;；]/).map(s => s.trim()).filter(Boolean);
      const row = addText(card, 'div', 'card-meta links', '');
      addText(row, 'span', 'meta-label', '詞群');
      const wrap = addText(row, 'div', 'mini-chips', '');
      for (const p of exParts) {
        const m = p.match(/^([\u2E80-\u2FFF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u{20000}-\u{3347F}]+)\s+(.+)$/u);
        const label = m ? m[1] + ' (' + m[2] + ')' : p;
        const target = m ? m[2] : p;
        const btn = addText(wrap, 'button', 'mini-chip word', label);
        btn.type = 'button';
        btn.addEventListener('click', () => jumpSearch(target));
      }
    }
    if (item.note) {
      const dlBot = addText(card, 'dl', 'kv', '');
      addKv(dlBot, '備註', item.note);
    }

    if (terms && terms.length) {
      const row = addText(card, 'div', 'card-meta links', '');
      addText(row, 'span', 'meta-label', '派生詞');
      const wrap = addText(row, 'div', 'mini-chips', '');
      for (const t of terms) {
        const hit = wordHeadMap.get(norm(t));
        const label = hit && hit.head ? hit.head + ' (' + t + ')' : t;
        const btn = addText(wrap, 'button', 'mini-chip word', label);
        btn.type = 'button';
        btn.addEventListener('click', () => jumpSearch(t));
      }
    }

    if (!window.HANNOM_POS) {
      ensurePos().then(() => {
        if (!auxSlot.querySelector('.pos-row')) {
          const p = buildPosRow(item.reading);
          if (p) auxSlot.prepend(p);
        }
      });
    }
    if (!window.HANNOM_DERIVE || !window.HANNOM_MC) {
      ensureDerive().then(() => {
        if (!auxSlot.querySelector('.mc-row')) {
          const m = buildMcRow(item.head);
          if (m) auxSlot.appendChild(m);
        }
        if (!auxSlot.querySelector('.derive-row:not(.mc-row)')) {
          const d = buildDeriveRow(item.head);
          if (d) auxSlot.appendChild(d);
        }
      });
    }
    if (!window.HANNOM_IDS) {
      ensureIds().then(() => {
        if (!heading.querySelector('.ids-badge')) {
          const newIds = idsOf(item.head);
          if (newIds) {
            const b = document.createElement('span');
            b.className = 'ids-badge';
            b.textContent = '結構 ' + newIds;
            b.title = '表意文字描述序列 (IDS)：' + newIds;
            heading.appendChild(b);
          }
        }
      });
    }

    return card;
  }
  function buildWordCard(item) {
    const card = document.createElement('article');
    card.className = 'result word-card';
    const heading = addText(card, 'div', 'heading', '');
    addText(heading, 'h2', '', item.head);
    if (item.reading) addText(heading, 'span', 'reading', item.reading);
    addText(heading, 'span', 'kind word', '詞');
    const meaningBox = addText(card, 'div', 'word-meaning', '');
    const key = String(item.reading || item.head || '').toLowerCase().trim();
    const renderWordGloss = () => {
      meaningBox.replaceChildren();
      const EX = window.HANNOM_WG_EXTRA;
      const W = window.HANNOM_WG;
      const ex = (EX && key && EX[key]) || null;
      const wg = (W && key && W[key]) || null;
      const zh = (ex && ex[0]) || item.meaning || (wg && wg[0]) || '';
      const orig = (ex && ex[1]) || (wg && wg[1]) || '';
      if (zh && orig && orig !== zh) {
        addText(meaningBox, 'p', 'meaning', zh);
        addText(meaningBox, 'p', 'meaning-en', orig);
      } else if (zh || orig) {
        addText(meaningBox, 'p', 'meaning', zh || orig);
      } else {
        addText(meaningBox, 'p', 'note', '暫無釋義');
      }
    };
    renderWordGloss();
    if (key) {
      if (!window.HANNOM_WG) ensureWg().then(renderWordGloss);
      if (!(window.HANNOM_WG_EXTRA && window.HANNOM_WG_EXTRA[key])) {
        ensureWgExtraFor(key).then(renderWordGloss);
      }
    }
    if (item.estimated) addText(card, 'p', 'note', '寫法為推算，僅供參考');
    return card;
  }
  function applyKindFilter() {
    filteredResults = kindFilter === 'all'
      ? allResults
      : allResults.filter(item => item.type === kindFilter);
    shown = 0;
    $('#results').replaceChildren();
    document.querySelectorAll('.kind-tab').forEach(btn => {
      btn.classList.toggle('on', btn.dataset.kind === kindFilter);
    });
    const total = allResults.length;
    if (!total) {
      $('#status').textContent = '找不到結果。試吓點上面嘅推介詞或去聲調搜尋。';
      $('#more').hidden = true;
      return;
    }
    const label = kindFilter === 'all' ? '共 ' : kindFilter + ' ';
    $('#status').textContent = label + filteredResults.length.toLocaleString() + ' 個結果' +
      (kindFilter !== 'all' ? '（全部 ' + total.toLocaleString() + '）' : '') + '。';
    renderMore();
  }
  function renderMore() {
    const fragment = document.createDocumentFragment();
    for (const item of filteredResults.slice(shown, shown + pageSize)) {
      fragment.appendChild(item.type === '字' ? buildCharCard(item) : buildWordCard(item));
    }
    shown = Math.min(shown + pageSize, filteredResults.length);
    $('#results').appendChild(fragment);
    $('#more').hidden = shown >= filteredResults.length;
  }
  async function search(options) {
    const fromHistory = options && options.fromHistory;
    const raw = $('#query').value.trim();
    const q = norm(raw);
    const run = ++generation;
    $('#results').replaceChildren();
    $('#more').hidden = true;
    const url = new URL(location.href);
    if (q) url.searchParams.set('q', raw);
    else url.searchParams.delete('q');
    if (!fromHistory) {
      if (activeQuery && activeQuery !== raw) queryHistory.push(activeQuery);
      if (url.href !== location.href) history.pushState({ q: raw, tab: 'search' }, '', url.href);
      else history.replaceState({ q: raw, tab: 'search' }, '', url.href);
    }
    activeQuery = raw;
    updateBackButton();
    if (!q) {
      $('#resultBar').hidden = true;
      $('#idleStatus').hidden = false;
      $('#idleStatus').textContent = '請輸入字或詞。';
      return;
    }
    $('#resultBar').hidden = true;
    $('#idleStatus').hidden = false;
    $('#idleStatus').textContent = '正在載入資料…';
    try {
      const all = await ensureData();
      if (run !== generation) return;
      const folded = fold(q);
      allResults = all.filter(item => item.hay.includes(q) || item.foldedHay.includes(folded));
      allResults.sort((a, b) => {
        const score = item => item.key === q ? 0 : item.readingKey === q ? 1 :
          item.key.startsWith(q) || item.readingKey.startsWith(q) ? 2 :
          item.foldedKey === folded ? 3 : item.foldedReading === folded ? 4 :
          item.foldedKey.startsWith(folded) || item.foldedReading.startsWith(folded) ? 5 : 6;
        const hasContent = item => {
          if (item.type === '字') {
            if (item.rmark === '×') return 2;
            const hasSenses = item.senseRows.length > 0 || (item.etyGroups && item.etyGroups.some(g => Array.isArray(g[2]) && g[2].length));
            return (hasSenses || item.meaning) ? 0 : 1;
          }
          const EX = window.HANNOM_WG_EXTRA;
          const k = String(item.reading || item.head || '').toLowerCase().trim();
          const hasWg = EX && k && EX[k] && (EX[k][0] || EX[k][1]);
          return (item.meaning || hasWg) ? 0 : 1;
        };
        return score(a) - score(b) || hasContent(a) - hasContent(b);
      });
      kindFilter = 'all';
      $('#idleStatus').hidden = true;
      $('#resultBar').hidden = false;
      applyKindFilter();
    } catch (err) {
      if (run === generation) {
        $('#resultBar').hidden = true;
        $('#idleStatus').hidden = false;
        $('#idleStatus').textContent = '資料載入失敗：' + err.message + '；請再搜尋一次重試。';
      }
    }
  }
  window.HANNOM_PUBLIC_SEARCH = {
    loadScript,
    dataUrl,
    searchFor(text) {
      setTab('search');
      jumpSearch(text);
    }
  };
  $('#tabSearch').addEventListener('click', () => setTab('search'));
  $('#tabTrans').addEventListener('click', () => setTab('trans'));
  $('#btnTheme').addEventListener('click', toggleTheme);
  $('#btnShuffle').addEventListener('click', renderSuggestions);
  $('#btnBack').addEventListener('click', () => {
    if (!queryHistory.length) return;
    const prev = queryHistory.pop();
    updateBackButton();
    $('#query').value = prev;
    search({ fromHistory: true });
    const url = new URL(location.href);
    if (prev) url.searchParams.set('q', prev);
    else url.searchParams.delete('q');
    history.replaceState({ q: prev, tab: 'search' }, '', url.href);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  window.addEventListener('popstate', () => {
    const p = new URLSearchParams(location.search);
    setTab(p.get('tab') === 'trans' ? 'trans' : 'search');
    const q = p.get('q') || '';
    $('#query').value = q;
    if (q) search({ fromHistory: true });
    else {
      activeQuery = '';
      $('#results').replaceChildren();
      $('#resultBar').hidden = true;
      $('#idleStatus').hidden = true;
      updateBackButton();
    }
  });
  $('#searchForm').addEventListener('submit', ev => { ev.preventDefault(); search(); });
  $('#more').addEventListener('click', renderMore);
  document.querySelectorAll('.kind-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      kindFilter = btn.dataset.kind;
      applyKindFilter();
    });
  });
  syncThemeButton();
  renderSuggestions();
  const params = new URLSearchParams(location.search);
  const initialTab = params.get('tab');
  const initial = params.get('q');
  if (initialTab === 'trans') setTab('trans');
  if (initial) { $('#query').value = initial; search({ fromHistory: true }); }
})();
