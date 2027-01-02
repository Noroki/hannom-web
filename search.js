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
  const LANG_KEY = 'hannom_lang';
  let lang = (() => {
    try {
      const v = localStorage.getItem(LANG_KEY);
      if (v === 'zh-Hant' || v === 'zh-Hans' || v === 'en') return v;
    } catch {}
    return 'zh-Hant';
  })();
  const I18N = {
    'zh-Hant': {
      brand: '漢喃大典', tabSearch: '查詢', tabTrans: '轉寫',
      heroTitle: '漢喃查詢',
      heroSub: '輸入漢喃字、越南語國語字（有無聲調皆可）或詞語，一次查詢。',
      placeholder: '例如：字、chữ、chữ Nôm、𡗶…',
      searchBtn: '搜尋', tryLabel: '試吓查', shuffle: '↻ 換一批',
      back: '← 返回', more: '顯示更多',
      kChar: '字', kWord: '詞', kAll: '全部',
      mc: '中古', derive: '推導', forms: '異體', example: '詞群', terms: '派生詞',
      rmark: 'R 標記', zone: '準表', note: '備註',
      ety: '詞源', sense: '義項', sensesN: n => '義項（' + n + ' 個）',
      expand: '展開', collapse: '收起', collapseSenses: '收起義項 ▲', expandMore: n => '展開其餘 ' + n + ' 個義項',
      regN: '北', regC: '中', regS: '南',
      zoneVals: { '大寫': '大寫', '小寫': '小寫', '無收': '無收' },
      noGloss: '暫無釋義', estNote: '寫法為推算，僅供參考', estVerifiedNote: '寫法為推算（已核實，暫無成詞出處）',
      ids: '結構 ', notFound: '找不到結果。試吓點上面嘅推介詞或去聲調搜尋。',
      countAll: n => '共 ' + n + ' 個結果。',
      countPart: (k, n, tot) => k + ' ' + n + ' 個結果（全部 ' + tot + '）。',
      themeTip: '切換深／淺色',
      trHeroSub: '自動判斷輸入方向：貼國語字轉喃字，貼喃字反查讀音，亦支援混排。',
      trPlaceholder: '貼越南語國語字（一句或一段），或貼喃字查讀音…',
      trRun: '轉寫／查詢', trCopyNom: '複製喃字', trCopyVi: '複製國語字', trClear: '清空',
      trOptGoogle: '翻譯：Google', trOptMyMemory: '翻譯：MyMemory', trOptOff: '關閉翻譯',
      trHint: '輸入文字後按「轉寫／查詢」（或 Ctrl + Enter）。',
      judge: { SV: 'SV 漢越音', NSV: 'NSV 非漢越音', OC: 'OC 古漢越音', V: 'V 純越詞', '純越詞': 'V 純越詞', '借詞': '借詞', 'N/A': 'N/A 詞源不明', '詞源未明': 'N/A 詞源不明', '非SV': 'NSV 非漢越音', '未定': '未定', '衝突': '衝突' },
      srcLabel: '出處：',
      wSrc: { ex: '字表例詞', ety: 'Wiktionary 詞源', nw: '漢喃詞庫', corpus: '語料實見', auto_ok: '推算（已核實）', auto: '自動推算', c2: '現代漢越／成語（補錄）', rev: '審核補錄', none: '無喃字（原詞／借詞）' },
    },
    'zh-Hans': {
      brand: '汉喃大典', tabSearch: '查询', tabTrans: '转写',
      heroTitle: '汉喃查询',
      heroSub: '输入汉喃字、越南语国语字（有无声调皆可）或词语，一次查询。',
      placeholder: '例如：字、chữ、chữ Nôm、𡗶…',
      searchBtn: '搜索', tryLabel: '试试查', shuffle: '↻ 换一批',
      back: '← 返回', more: '显示更多',
      kChar: '字', kWord: '词', kAll: '全部',
      mc: '中古', derive: '推导', forms: '异体', example: '词群', terms: '派生词',
      rmark: 'R 标记', zone: '准表', note: '备注',
      ety: '词源', sense: '义项', sensesN: n => '义项（' + n + ' 个）',
      expand: '展开', collapse: '收起', collapseSenses: '收起义项 ▲', expandMore: n => '展开其余 ' + n + ' 个义项',
      regN: '北', regC: '中', regS: '南',
      zoneVals: { '大寫': '大写', '小寫': '小写', '無收': '无收' },
      noGloss: '暂无释义', estNote: '写法为推算，仅供参考', estVerifiedNote: '写法为推算（已核实，暂无成词出处）',
      ids: '结构 ', notFound: '找不到结果。试试点击上面的推荐词或去声调搜索。',
      countAll: n => '共 ' + n + ' 个结果。',
      countPart: (k, n, tot) => k + ' ' + n + ' 个结果（全部 ' + tot + '）。',
      themeTip: '切换深／浅色',
      trHeroSub: '自动判断输入方向：粘贴国语字转喃字，粘贴喃字反查读音，也支持混排。',
      trPlaceholder: '粘贴越南语国语字（一句或一段），或粘贴喃字查读音…',
      trRun: '转写／查询', trCopyNom: '复制喃字', trCopyVi: '复制国语字', trClear: '清空',
      trOptGoogle: '翻译：Google', trOptMyMemory: '翻译：MyMemory', trOptOff: '关闭翻译',
      trHint: '输入文字后按“转写／查询”（或 Ctrl + Enter）。',
      judge: { SV: 'SV 汉越音', NSV: 'NSV 非汉越音', OC: 'OC 古汉越音', V: 'V 纯越词', '純越詞': 'V 纯越词', '借詞': '借词', 'N/A': 'N/A 词源不明', '詞源未明': 'N/A 词源不明', '非SV': 'NSV 非汉越音', '未定': '未定', '衝突': '冲突' },
      srcLabel: '出处：',
      wSrc: { ex: '字表例词', ety: 'Wiktionary 词源', nw: '汉喃词库', corpus: '语料实见', auto_ok: '推算（已核实）', auto: '自动推算', c2: '现代汉越／成语（补录）', rev: '审核补录', none: '无喃字（原词／借词）' },
      pos: {
        noun: '名词', verb: '动词', adjective: '形容词', adverb: '副词',
        'proper noun': '专有名词', pronoun: '代词', particle: '助词',
        classifier: '量词', preposition: '介词', interjection: '感叹词',
        conjunction: '连词', prefix: '前缀', suffix: '后缀',
        determiner: '限定词', numeral: '数词', romanization: '罗马化',
        'combining form': '构词成分', letter: '字母',
      },
    },
    en: {
      brand: 'Hán-Nôm Dictionary', tabSearch: 'Search', tabTrans: 'Transliterate',
      heroTitle: 'Hán-Nôm Search',
      heroSub: 'Search by Hán-Nôm character, Quốc ngữ (with or without tones), or word.',
      placeholder: 'e.g. 字, chữ, chữ Nôm, 𡗶…',
      searchBtn: 'Search', tryLabel: 'Try', shuffle: '↻ Shuffle',
      back: '← Back', more: 'Show more',
      kChar: 'Char', kWord: 'Word', kAll: 'All',
      mc: 'MC', derive: 'Derived', forms: 'Variants', example: 'Examples', terms: 'Compounds',
      rmark: 'R mark', zone: 'Table', note: 'Note',
      ety: 'Etymology', sense: 'Sense', sensesN: n => 'Senses (' + n + ')',
      expand: 'Expand', collapse: 'Collapse', collapseSenses: 'Collapse ▲', expandMore: n => 'Show ' + n + ' more senses',
      regN: 'N', regC: 'C', regS: 'S',
      zoneVals: { '大寫': 'UPPER', '小寫': 'lower', '無收': 'none' },
      noGloss: 'No gloss yet', estNote: 'Estimated writing — reference only', estVerifiedNote: 'Estimated writing (verified, no attested compound source yet)',
      ids: 'IDS ', notFound: 'No results found. Try a suggestion above or search without tones.',
      countAll: n => n + ' results.',
      countPart: (k, n, tot) => k + ': ' + n + ' results (' + tot + ' total).',
      themeTip: 'Toggle light/dark theme',
      trHeroSub: 'Auto-detects direction: paste Quốc ngữ for Hán-Nôm, paste Hán-Nôm for readings (mixed text supported).',
      trPlaceholder: 'Paste Vietnamese Quốc ngữ (sentence or paragraph), or Hán-Nôm to look up readings…',
      trRun: 'Convert / Lookup', trCopyNom: 'Copy Hán-Nôm', trCopyVi: 'Copy Quốc ngữ', trClear: 'Clear',
      trOptGoogle: 'Translate: Google', trOptMyMemory: 'Translate: MyMemory', trOptOff: 'Translation off',
      trHint: 'Enter text and click "Convert / Lookup" (or Ctrl + Enter).',
      judge: { SV: 'SV Sino-Vietnamese', NSV: 'NSV Non-SV', OC: 'OC Old Chinese', V: 'V Native', '純越詞': 'V Native', '借詞': 'Loanword', 'N/A': 'N/A Unknown', '詞源未明': 'N/A Unknown', '非SV': 'NSV Non-SV', '未定': 'Undetermined', '衝突': 'Conflict' },
      srcLabel: 'Source: ',
      wSrc: { ex: 'Char table examples', ety: 'Wiktionary etymology', nw: 'Hán-Nôm lexicon', corpus: 'Corpus attested', auto_ok: 'Estimated (verified)', auto: 'Auto-estimated', c2: 'Modern SV / idiom', rev: 'Reviewed entry', none: 'No Nôm (native / loanword)' },
    },
  };
  const tr = k => (I18N[lang] && I18N[lang][k]) || I18N['zh-Hant'][k];
  const judgeLabel = v => (I18N[lang].judge && I18N[lang].judge[v]) || v;
  const posLabel = v => (I18N[lang].pos && I18N[lang].pos[String(v || '').trim().toLowerCase()]) || v;
  function refineJudge(rawJudge, ety) {
    const j = String(rawJudge || '').trim();
    const text = String(ety || '').trim();
    if (!text) return j;
    if (/標示此詞源不完整|此詞源缺失或不完整|詞源不完整／待補/.test(text)) return 'N/A';
    const headClause = text.split(/[。.]|另比較|比較|同源：|Compare\b/i)[0] || text;
    if (/(源自|借自|來自|from)\s*(法語|英語|葡語|日語|俄語|拉丁語|荷蘭語|西班牙語|高棉語|泰語|占語|馬來語|French|English)/i.test(headClause)) {
      return '借詞';
    }
    if (/\bNSV\b|非漢越讀音|非漢越音/.test(headClause)) return 'NSV';
    if (/(源自|派生自|借自|來自|from)\s*[^。.;]{0,16}(上古漢語|古漢越|早期漢越|\bOC\b|Old Chinese|Old Sino-Vietnamese)/i.test(headClause)) {
      return 'OC';
    }
    if (/(源自|來自|from)\s*(原始越語|原始孟高棉|原始越芒|原始南亞語|Proto-Vietic|Proto-Mon-Khmer|Proto-Austroasiatic)/i.test(headClause)) {
      return 'V';
    }
    return j;
  }
  const T2S_FROM = '漢喃國語無聲調詞與查詢轉寫輸入例或試換顯結構異體推導標記準表備註義項詞源展開餘個暫釋僅供參還原數點機譯說為經讀寫來對應間後層長連雙簡繁淺深動處會這進麼裡誰樣說當過學實見門開關問題時發動電書長車馬鳥魚龍風雲雨雪點線面';
  const T2S_TO   = '汉喃国语无声调词与查询转写输入例或试换显结构异体推导标记准表备注义项词源展开余个暂释仅供参还原数点机译说为经读写来对应间后层长连双简繁浅深动处会这进么里谁样说当过学实见门开关问题时发动电书长车马鸟鱼龙风云雨雪点线面';
  const T2S_MAP = new Map();
  for (let i = 0; i < T2S_FROM.length; i++) T2S_MAP.set(T2S_FROM[i], T2S_TO[i]);
  const fmtZh = s => {
    if (!s || lang !== 'zh-Hans') return s || '';
    let out = '';
    for (const c of String(s)) out += T2S_MAP.get(c) || c;
    return out;
  };
  function renderHeadingWithRuby(heading, head, reading, headCls) {
    const h2 = addText(heading, 'h2', headCls || '', '');
    if (reading && head && head !== reading) {
      const ruby = document.createElement('ruby');
      ruby.className = 'head-ruby';
      ruby.appendChild(document.createTextNode(head));
      const rt = document.createElement('rt');
      rt.textContent = reading;
      ruby.appendChild(rt);
      h2.appendChild(ruby);
    } else {
      h2.textContent = head || reading || '';
    }
  }
  function setHanNomRubyTitle(el, text, cls) {
    if (!el) return;
    el.replaceChildren();
    const m = String(text || '').match(/^([漢汉][喃])(.*)$/);
    if (!m || lang === 'en') {
      el.textContent = text;
      return;
    }
    const r1 = document.createElement('ruby');
    r1.className = cls;
    r1.appendChild(document.createTextNode(m[1][0]));
    const rt1 = document.createElement('rt');
    rt1.textContent = 'Hán';
    r1.appendChild(rt1);
    const r2 = document.createElement('ruby');
    r2.className = cls;
    r2.appendChild(document.createTextNode(m[1][1]));
    const rt2 = document.createElement('rt');
    rt2.textContent = 'Nôm';
    r2.appendChild(rt2);
    el.appendChild(r1);
    el.appendChild(r2);
    if (m[2]) el.appendChild(document.createTextNode(m[2]));
  }
  function applyLang() {
    document.documentElement.lang = lang;
    const brand = $('.brand-text');
    if (brand) brand.textContent = tr('brand');
    document.title = tr('brand');
    const tabS = $('#tabSearch');
    if (tabS) tabS.textContent = tr('tabSearch');
    const tabT = $('#tabTrans');
    if (tabT) tabT.textContent = tr('tabTrans');
    const h1 = $('#viewSearch .hero h1');
    setHanNomRubyTitle(h1, tr('heroTitle'), 'hero-ruby');
    const h1t = $('#viewTrans .hero h1');
    setHanNomRubyTitle(h1t, lang === 'zh-Hans' ? '汉喃转写' : (lang === 'en' ? 'Hán-Nôm Transliterate' : '漢喃轉寫'), 'hero-ruby');
    const hpt = $('#viewTrans .hero p');
    if (hpt) hpt.textContent = tr('trHeroSub');
    const tri = $('#trIn');
    if (tri) tri.placeholder = tr('trPlaceholder');
    const btr = $('#btnTr');
    if (btr) btr.textContent = tr('trRun');
    const bcp = $('#btnCopy');
    if (bcp) bcp.textContent = tr('trCopyNom');
    const bcpv = $('#btnCopyVi');
    if (bcpv) bcpv.textContent = tr('trCopyVi');
    const bcl = $('#btnTrClear');
    if (bcl) bcl.textContent = tr('trClear');
    const sel = $('#selTrEngine');
    if (sel) {
      const og = sel.querySelector('option[value="google"]');
      const om = sel.querySelector('option[value="mymemory"]');
      const oo = sel.querySelector('option[value="off"]');
      if (og) og.textContent = tr('trOptGoogle');
      if (om) om.textContent = tr('trOptMyMemory');
      if (oo) oo.textContent = tr('trOptOff');
    }
    const trs = $('#trStatus');
    if (trs && !($('#trOut') && $('#trOut').children.length)) trs.textContent = tr('trHint');
    const hp = $('.hero p');
    if (hp) hp.textContent = tr('heroSub');
    const qi = $('#query');
    if (qi) qi.placeholder = tr('placeholder');
    const sb = $('#searchForm button[type="submit"]');
    if (sb) sb.textContent = tr('searchBtn');
    const sl = $('.suggest-label');
    if (sl) sl.textContent = tr('tryLabel');
    const sh = $('#btnShuffle');
    if (sh) sh.textContent = tr('shuffle');
    const bk = $('#btnBack');
    if (bk) bk.textContent = tr('back');
    const mr = $('#more');
    if (mr) mr.textContent = tr('more');
    const th = $('#btnTheme');
    if (th) { th.title = tr('themeTip'); th.setAttribute('aria-label', tr('themeTip')); }
    document.querySelectorAll('.kind-tab').forEach(btn => {
      const k = btn.dataset.kind;
      btn.textContent = k === '字' ? tr('kChar') : k === '詞' ? tr('kWord') : tr('kAll');
    });
    document.querySelectorAll('.lang-btn').forEach(btn => {
      btn.classList.toggle('on', btn.dataset.lang === lang);
    });
    if (allResults.length) applyKindFilter();
  }
  let loading = null;
  let index = null;
  let pools = { etys: [], forms: [], terms: [] };
  let allResults = [];
  let filteredResults = [];
  let kindFilter = '字';
  let shown = 0;
  let generation = 0;
  const queryHistory = [];
  let activeQuery = '';

  const VI_TONE_OLD_TO_NEW = [
    ['oà', 'òa'], ['oá', 'óa'], ['oả', 'ỏa'], ['oã', 'õa'], ['oạ', 'ọa'],
    ['oè', 'òe'], ['oé', 'óe'], ['oẻ', 'ỏe'], ['oẽ', 'õe'], ['oẹ', 'ọe'],
    ['uỳ', 'ùy'], ['uý', 'úy'], ['uỷ', 'ủy'], ['uỹ', 'ũy'], ['uỵ', 'ụy'],
  ];
  function normViTone(value) {
    let out = String(value || '');
    for (const [o, n] of VI_TONE_OLD_TO_NEW) out = out.replaceAll(n, o);
    return out;
  }
  const norm = value => normViTone(normalizeHannomQuery(value));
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
      const estLevel = Number(estimated) || 0;
      const head = type === '詞' && rawHead
        ? String(rawHead).replace(/\s*※?(?:𡨸|字)翻音\s*/gu, '').trim()
        : rawHead;
      if (type === '詞' && head && reading) {
        const k = norm(reading);
        const cur = wordHeadMap.get(k);
        const rank = v => v === 0 ? 0 : (v === 2 ? 1 : 2);
        if (!cur || rank(estLevel) < rank(cur.estLevel)) {
          wordHeadMap.set(k, { head, est: estLevel === 1, estLevel });
        }
      }
      const sRows = Array.isArray(senseRows) ? senseRows : [];
      const meaning = rawMeaning || (sRows.length ? sRows.map(([, , g, z]) => z ? g + '（' + z + '）' : g).join('；') : '');
      const item = {
        type, head, reading, meaning, example, estimated: estLevel === 1, estLevel,
        judge: judge || '', zone: zone || '', rmark: rmark || '', note: note || '',
        senseRows: sRows,
        etyId: typeof etyId === 'number' ? etyId : -1,
        formsId: typeof formsId === 'number' ? formsId : -1,
        termsId: typeof termsId === 'number' ? termsId : -1,
        etyGroups: Array.isArray(etyGroups) ? etyGroups : null
      };
      const formsArr = item.formsId >= 0 ? (pools.forms[item.formsId] || []) : [];
      item.formsKeys = formsArr.length ? formsArr.map(norm).filter(Boolean) : null;
      item.key = norm(type === '字' ? head : (reading || head));
      item.readingKey = norm(type === '字' ? reading : (reading ? head : ''));
      item.hay = norm([head, reading, example, meaning, formsArr.join(' ')].join(' '));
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
    const useRemote = document.documentElement.hasAttribute('data-data-base');
    const localUrl = 'data/wg_extra/' + sid + '.js?v=20270102ety';
    const primaryUrl = useRemote ? dataUrl('wg_extra/' + sid + '.js?v=20270102ety') : localUrl;
    const load = (src, onFail) => new Promise(resolve => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => (onFail ? onFail().then(resolve) : resolve());
      document.head.appendChild(s);
    });
    const p = load(primaryUrl, useRemote ? () => load(localUrl) : null);
    wgShardPromises.set(sid, p);
    return p;
  }
  function ensureData() {
    if (index) return Promise.resolve(index);
    if (loading) return loading;
    if (document.documentElement.hasAttribute('data-snapshot')) {
      const useRemote = document.documentElement.hasAttribute('data-data-base');
      ensureIds();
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
  function jumpSearch(term, preferredKind) {
    search({ query: term, preferredKind: preferredKind || undefined });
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
  function swapViTone(k) {
    let toNew = k, toOld = k;
    for (const [o, n] of VI_TONE_OLD_TO_NEW) {
      toNew = toNew.replaceAll(o, n);
      toOld = toOld.replaceAll(n, o);
    }
    const out = [k];
    if (toNew !== k) out.push(toNew);
    if (toOld !== k && toOld !== toNew) out.push(toOld);
    return out;
  }
  function wgLookup(store, key) {
    if (!store || !key) return null;
    for (const cand of swapViTone(key)) {
      if (store[cand]) return store[cand];
    }
    return null;
  }
  function wgGlossOf(term) {
    if (!term) return '';
    const k = String(term).toLowerCase().trim();
    const EX = window.HANNOM_WG_EXTRA;
    const W = window.HANNOM_WG;
    const v = wgLookup(EX, k) || wgLookup(W, k) || null;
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
    addBadge(tr('regN'), v[0], v[1]);
    addBadge(tr('regC'), v[2], v[3]);
    addBadge(tr('regS'), v[4], v[5]);
    return row.children.length ? row : null;
  }
  function buildMcRow(head) {
    const M = window.HANNOM_MC;
    if (!M || !head) return null;
    const positions = M[head];
    if (!Array.isArray(positions) || !positions.length) return null;
    const row = document.createElement('div');
    row.className = 'derive-row mc-row';
    addText(row, 'span', 'meta-label', tr('mc'));
    const wrap = addText(row, 'div', 'derive-chips', '');
    for (const pos of positions) {
      const chip = addText(wrap, 'span', 'derive-item', '');
      const m = String(pos).match(/^(\S+)\s+(.+)$/);
      if (m) {
        addText(chip, 'span', 'derive-rd', m[1] + ' ');
        addText(chip, 'span', 'pos-ipa', m[2]);
      } else {
        addText(chip, 'span', 'derive-rd', pos);
      }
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
    addText(row, 'span', 'meta-label', tr('derive'));
    const wrap = addText(row, 'div', 'derive-chips', '');
    for (const [layer, readings] of groups) {
      const chip = addText(wrap, 'span', 'derive-item', '');
      if (layer) addText(chip, 'span', 'derive-layer', layer);
      addText(chip, 'span', 'derive-rd', readings);
    }
    return row;
  }
  let mergedVariants = new Map();
  function charTargetKey(item) {
    if (item.type !== '字') return '';
    const r = item.readingKey;
    if (!r) return '';
    const g = item.etyGroups && item.etyGroups.length > 1
      ? item.etyGroups.map(([e, , s]) => e + ':' + (Array.isArray(s) ? s.map(x => x[0] + '|' + x[1] + '|' + x[2]).join('~') : '')).join(';;')
      : '';
    const s = item.senseRows && item.senseRows.length
      ? item.senseRows.map(x => x[0] + '|' + x[1] + '|' + x[2]).join('~')
      : '';
    if (!g && !s) return '';
    return r + '\u0000' + (g || (item.etyId + ':' + s));
  }
  function canonicalRank(item) {
    const rm = item.rmark === 'ⓗ' ? 0 : item.rmark === 'ⓥ' ? 1 : 2;
    const zn = item.zone === '大寫' ? 0 : item.zone === '小寫' ? 1 : 2;
    return rm * 10 + zn;
  }
  function mergeExampleText(a, b) {
    return Array.from(new Set(
      ((a || '') + ', ' + (b || '')).split(/[,;；]/).map(s => s.trim()).filter(Boolean)
    )).join(', ');
  }
  function dedupeVariantResults(list) {
    const kept = [];
    const byTarget = new Map();
    const posByTarget = new Map();
    const bySameKey = new Map();
    const posBySameKey = new Map();
    const byHeadReading = new Map();
    const emptyChars = [];
    mergedVariants = new Map();
    const richer = (a, b) => {
      const am = a.meaning ? 0 : 1, bm = b.meaning ? 0 : 1;
      if (am !== bm) return am < bm;
      const ae = a.senseRows ? a.senseRows.length : 0, be = b.senseRows ? b.senseRows.length : 0;
      return ae > be;
    };
    for (const item of list) {
      const tk = charTargetKey(item);
      if (!tk) {
        const sk = item.type === '字'
          ? (item.type + '\0' + item.head + '\0' + (item.readingKey || ''))
          : (item.type + '\0' + item.head + '\0' + item.key);
        if (bySameKey.has(sk)) {
          const cur = bySameKey.get(sk);
          let primary = richer(item, cur) ? item : cur;
          const other = primary === item ? cur : item;
          if (primary.type === '字' && other.example) {
            const merged = mergeExampleText(primary.example, other.example);
            if (merged !== (primary.example || '')) {
              primary = Object.assign({}, primary, { example: merged });
              bySameKey.set(sk, primary);
              kept[posBySameKey.get(sk)] = primary;
            }
          } else if (primary !== cur) {
            bySameKey.set(sk, primary);
            kept[posBySameKey.get(sk)] = primary;
          }
          continue;
        }
        bySameKey.set(sk, item);
        const pos = kept.length;
        posBySameKey.set(sk, pos);
        kept.push(item);
        if (item.type === '字') emptyChars.push({ sk, pos });
        continue;
      }
      if (!byTarget.has(tk)) {
        byTarget.set(tk, item);
        const pos = kept.length;
        posByTarget.set(tk, pos);
        kept.push(item);
        const hrk = item.head + '\0' + (item.readingKey || '');
        if (!byHeadReading.has(hrk)) byHeadReading.set(hrk, pos);
        continue;
      }
      const cur = byTarget.get(tk);
      let primary = cur;
      let other = item;
      if (canonicalRank(item) < canonicalRank(cur)) {
        primary = item;
        other = cur;
        const oldExtras = mergedVariants.get(cur) || [];
        mergedVariants.delete(cur);
        byTarget.set(tk, primary);
        const pos = posByTarget.get(tk);
        kept[pos] = primary;
        const hrk = primary.head + '\0' + (primary.readingKey || '');
        byHeadReading.set(hrk, pos);
        const nextExtras = oldExtras.filter(h => h !== primary.head);
        if (nextExtras.length) mergedVariants.set(primary, nextExtras);
      }
      if (other.head && other.head !== primary.head) {
        let extras = mergedVariants.get(primary);
        if (!extras) {
          extras = [];
          mergedVariants.set(primary, extras);
        }
        if (!extras.includes(other.head)) extras.push(other.head);
      }
    }
    const dropPos = new Set();
    for (const { sk, pos } of emptyChars) {
      const emptyItem = bySameKey.get(sk);
      const hrk = emptyItem.head + '\0' + (emptyItem.readingKey || '');
      if (!byHeadReading.has(hrk)) continue;
      const targetPos = byHeadReading.get(hrk);
      const targetItem = kept[targetPos];
      const isEmptySv = emptyItem.judge === 'SV' || emptyItem.zone === '大寫';
      const isTargetSv = targetItem.judge === 'SV' || targetItem.zone === '大寫';
      if (isEmptySv !== isTargetSv) continue;
      if (emptyItem.example) {
        const merged = mergeExampleText(targetItem.example, emptyItem.example);
        if (merged !== (targetItem.example || '')) {
          const oldExtras = mergedVariants.get(targetItem);
          const updated = Object.assign({}, targetItem, { example: merged });
          if (oldExtras) {
            mergedVariants.delete(targetItem);
            mergedVariants.set(updated, oldExtras);
          }
          kept[targetPos] = updated;
        }
      }
      dropPos.add(pos);
    }
    return dropPos.size ? kept.filter((_, idx) => !dropPos.has(idx)) : kept;
  }
  function renderEtyText(parent, cls, text) {
    const incLabel = lang === 'en' ? '(Incomplete etymology)' : lang === 'zh-Hans' ? '（词源不完整）' : '（詞源不完整）';
    const clean = fmtZh(
      String(text || '').trim().replace(/[？?]?\s*Wiktionary\s*標示此詞源不完整[／/]待補。?/g, incLabel)
    );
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
    addText(sum, 'span', 'fold-link', tr('expand'));
    fold.appendChild(sum);
    const full = addText(fold, 'div', cls + ' ety-fold-full', clean + ' ');
    const collapseBtn = addText(full, 'button', 'fold-link fold-btn', tr('collapse'));
    collapseBtn.type = 'button';
    collapseBtn.addEventListener('click', () => { fold.open = false; });
    parent.appendChild(fold);
  }
  function buildCharCard(item) {
    const card = document.createElement('article');
    card.className = 'result detail-card';

    const ety = item.etyId >= 0 ? pools.etys[item.etyId] : '';
    const baseForms = item.formsId >= 0 ? pools.forms[item.formsId] : null;
    const extraForms = mergedVariants.get(item) || null;
    const forms = extraForms && extraForms.length
      ? Array.from(new Set([...(baseForms || []), ...extraForms]))
      : baseForms;
    const terms = item.termsId >= 0 ? pools.terms[item.termsId] : null;
    const hasEtyGroups = item.etyGroups && item.etyGroups.length > 1;

    const heading = addText(card, 'div', 'heading', '');
    addText(heading, 'h2', '', item.head);
    if (item.reading) addText(heading, 'span', 'reading', normViTone(item.reading));
    const displayJudge = refineJudge(item.judge, ety);
    if (displayJudge) {
      const cls = (displayJudge === 'SV' || displayJudge === 'OC') ? 'tag sv'
        : (displayJudge === '非SV' || displayJudge === 'NSV' || displayJudge === 'V') ? 'tag nsv'
        : 'tag warn';
      addText(heading, 'span', cls, judgeLabel(displayJudge));
    }
    const ids = idsOf(item.head);
    if (ids) {
      const idsBadge = addText(heading, 'span', 'ids-badge', tr('ids') + ids);
      idsBadge.title = 'IDS: ' + ids;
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
      const others = list.filter(f => f !== item.head);
      if (!others.length) return;
      const qNorm = norm(activeQuery);
      const matchedOther = qNorm && others.some(f => norm(f) === qNorm);
      const row = addText(parent, 'div', 'card-meta links' + (compact ? ' in-ety' : ''), '');
      addText(row, 'span', 'meta-label', tr('forms'));
      const wrap = addText(row, 'div', 'xinhua-forms', '');
      const mainBtn = addText(wrap, 'button', 'mini-chip' + (matchedOther ? '' : ' self'), item.head);
      mainBtn.type = 'button';
      const mainIds = idsOf(item.head);
      if (mainIds) mainBtn.title = tr('ids') + mainIds;
      mainBtn.addEventListener('click', () => jumpSearch(item.head));
      addText(wrap, 'span', 'var-paren', '（');
      others.forEach((f, idx) => {
        if (idx > 0) addText(wrap, 'span', 'var-sep', '、');
        const btn = addText(wrap, 'button', 'mini-chip' + (qNorm && norm(f) === qNorm ? ' self' : ''), f);
        btn.type = 'button';
        const fIds = idsOf(f);
        if (fIds) btn.title = tr('ids') + fIds;
        btn.addEventListener('click', () => jumpSearch(f));
      });
      addText(wrap, 'span', 'var-paren', '）');
    };
    const renderSenseLine = (parent, [idx, pos, gloss, zh]) => {
      const line = addText(parent, 'div', 'u-gl', '');
      if (idx) addText(line, 'b', 'u-idx', '#' + idx);
      if (pos) addText(line, 'span', 'u-pos', posLabel(pos));
      const z = zh ? fmtZh(zh) : '';
      const txt = addText(line, 'span', 'u-txt', '');
      if (lang === 'en') {
        addText(txt, 'span', 'u-en', gloss);
        if (z) addText(txt, 'span', 'u-zh', '（' + z + '）');
      } else if (z) {
        addText(txt, 'span', 'u-zh-main', z);
        if (gloss && gloss !== zh) addText(txt, 'span', 'u-en-inline', '（' + gloss + '）');
      } else {
        addText(txt, 'span', 'u-en', gloss);
      }
    };
    const renderTermsRow = (parent, list, inBox) => {
      if (!list || !list.length) return;
      const row = addText(parent, 'div', 'card-meta links' + (inBox ? ' in-senses' : ''), '');
      addText(row, 'span', 'meta-label', tr('terms'));
      const wrap = addText(row, 'div', 'mini-chips', '');
      for (const t of list) {
        const hit = wordHeadMap.get(norm(t));
        const btn = addText(wrap, 'button', 'mini-chip word', '');
        if (hit && hit.head) {
          addText(btn, 'span', hit.est ? 'est-nom' : '', hit.head);
          if (hit.estLevel === 1) btn.title = tr('estNote');
          else if (hit.estLevel === 2) btn.title = tr('estVerifiedNote');
          btn.appendChild(document.createTextNode(' (' + t + ')'));
        } else {
          btn.textContent = t;
        }
        btn.type = 'button';
        btn.addEventListener('click', () => jumpSearch(t, '詞'));
      }
    };
    const renderSensesBox = (parent, rows, fallbackMeaning, termsList) => {
      const box = addText(parent, 'div', 'cur-box', '');
      addText(box, 'h3', '', rows.length > 1 ? tr('sensesN')(rows.length) : tr('sense'));
      if (rows.length) {
        const limit = 3;
        rows.slice(0, limit).forEach(r => renderSenseLine(box, r));
        if (rows.length > limit) {
          const rest = rows.slice(limit);
          const fold = document.createElement('details');
          fold.className = 'senses-fold';
          const sum = document.createElement('summary');
          sum.className = 'fold-link senses-fold-sum';
          sum.textContent = tr('expandMore')(rest.length);
          fold.appendChild(sum);
          rest.forEach(r => renderSenseLine(fold, r));
          const foot = addText(fold, 'div', 'senses-fold-foot', '');
          const collapseSensesBtn = addText(foot, 'button', 'fold-link fold-btn', tr('collapseSenses'));
          collapseSensesBtn.type = 'button';
          collapseSensesBtn.addEventListener('click', () => { fold.open = false; });
          box.appendChild(fold);
        }
      } else if (fallbackMeaning) {
        addText(box, 'div', 'u-gl', fallbackMeaning);
      } else {
        addText(box, 'p', 'note', '暫無釋義');
      }
      renderTermsRow(box, termsList, true);
    };

    if (item.rmark || item.zone) {
      const metaRow = addText(card, 'div', 'kv-inline', '');
      if (item.rmark) {
        const s = addText(metaRow, 'span', 'kv-inline-item', '');
        addText(s, 'span', 'meta-label', tr('rmark'));
        addText(s, 'span', 'kv-inline-val', item.rmark);
      }
      if (item.zone) {
        const s = addText(metaRow, 'span', 'kv-inline-item', '');
        addText(s, 'span', 'meta-label', tr('zone'));
        addText(s, 'span', 'kv-inline-val', (tr('zoneVals') && tr('zoneVals')[item.zone]) || item.zone);
      }
    }

    if (hasEtyGroups) {
      const formIds = new Set(item.etyGroups.map(g => g[1]));
      const sharedForms = formIds.size === 1 && forms && forms.length;
      if (sharedForms) renderForms(card, forms, false);
      else if (extraForms && extraForms.length) renderForms(card, extraForms, false);
      const hasPerEtyTerms = item.etyGroups.some(g => g.length >= 4);
      item.etyGroups.forEach((g, gi) => {
        const [gEtyId, gFormsId, gSenses, gTermsId] = g;
        const wrap = addText(card, 'div', 'ety-wrap', '');
        const headRow = addText(wrap, 'div', 'ety-wrap-h', '');
        addText(headRow, 'span', 'ety-n', tr('ety') + ' ' + (gi + 1));
        const gEty = gEtyId >= 0 ? pools.etys[gEtyId] : '';
        if (gEty) renderEtyText(headRow, 'ety-wrap-t', gEty);
        if (!sharedForms && gFormsId >= 0) renderForms(wrap, pools.forms[gFormsId], true);
        const gTerms = (hasPerEtyTerms && gTermsId >= 0) ? pools.terms[gTermsId] : null;
        renderSensesBox(wrap, Array.isArray(gSenses) ? gSenses : [], '', gTerms);
      });
      if (!hasPerEtyTerms && terms && terms.length) {
        const termsBox = addText(card, 'div', 'cur-box terms-box', '');
        renderTermsRow(termsBox, terms, false);
      }
    } else {
      renderForms(card, forms, false);
      if (ety) {
        const etyEl = addText(card, 'div', 'card-meta', '');
        addText(etyEl, 'span', 'meta-label', tr('ety'));
        renderEtyText(etyEl, 'meta-body', ety);
      }
      renderSensesBox(card, item.senseRows, item.meaning, terms);
    }

    const cleanExample = item.example
      ? item.example.replace(/\s*※(?:𡨸|字)翻音\s*/gu, ' ').replace(/\s+,/g, ',').replace(/\s{2,}/g, ' ').trim()
      : '';
    if (cleanExample) {
      const exParts = cleanExample.split(/[,;；]/).map(s => s.trim()).filter(Boolean);
      const row = addText(card, 'div', 'card-meta links', '');
      addText(row, 'span', 'meta-label', tr('example'));
      const wrap = addText(row, 'div', 'mini-chips', '');
      for (const p of exParts) {
        const m = p.match(/^([\u2E80-\u2FFF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFE00-\uFE0F\u{20000}-\u{3347F}\u{E0100}-\u{E01EF}]+)\s+(.+)$/u);
        const label = m ? m[1] + ' (' + m[2] + ')' : p;
        const target = m ? m[2] : p;
        const btn = addText(wrap, 'button', 'mini-chip word', label);
        btn.type = 'button';
        btn.addEventListener('click', () => jumpSearch(target, '詞'));
      }
    }
    if (item.note) {
      const dlBot = addText(card, 'dl', 'kv', '');
      addKv(dlBot, tr('note'), fmtZh(item.note));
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
    addText(heading, 'h2', item.estimated ? 'est-nom' : '', item.head);
    if (item.reading) addText(heading, 'span', 'reading', item.reading);
    addText(heading, 'span', 'kind word', tr('kWord'));
    const meaningBox = addText(card, 'div', 'word-meaning', '');
    const key = String(item.reading || item.head || '').toLowerCase().trim();
    const renderWordGloss = () => {
      meaningBox.replaceChildren();
      const EX = window.HANNOM_WG_EXTRA;
      const W = window.HANNOM_WG;
      const ex = (key && wgLookup(EX, key)) || null;
      const wg = (key && wgLookup(W, key)) || null;
      const zh = fmtZh((ex && ex[0]) || item.meaning || (wg && wg[0]) || '');
      const orig = (ex && ex[1]) || (wg && wg[1]) || '';
      if (lang === 'en') {
        if (orig && zh && orig !== zh) {
          addText(meaningBox, 'p', 'meaning u-en', orig);
          addText(meaningBox, 'p', 'meaning-en', zh);
        } else if (orig || zh) {
          addText(meaningBox, 'p', 'meaning u-en', orig || zh);
        } else {
          addText(meaningBox, 'p', 'note', tr('noGloss'));
        }
      } else if (zh && orig && orig !== zh) {
        addText(meaningBox, 'p', 'meaning', zh);
        addText(meaningBox, 'p', 'meaning-en', orig);
      } else if (zh || orig) {
        addText(meaningBox, 'p', 'meaning', zh || orig);
      } else {
        addText(meaningBox, 'p', 'note', tr('noGloss'));
      }
      const ez = (ex && ex[2]) || '';
      const eo = (ex && ex[3]) || '';
      const rawEty = lang === 'en' ? (eo || ez) : (ez || eo);
      if (rawEty) {
        const parts = String(rawEty).split('\n').map(s => s.trim()).filter(Boolean);
        parts.forEach((part, idx) => {
          const etyEl = addText(meaningBox, 'div', 'card-meta word-ety', '');
          addText(etyEl, 'span', 'meta-label', parts.length > 1 ? tr('ety') + ' ' + (idx + 1) : tr('ety'));
          renderEtyText(etyEl, 'meta-body', part);
        });
      }
    };
    renderWordGloss();
    if (key) {
      if (!window.HANNOM_WG) ensureWg().then(renderWordGloss);
      if (!wgLookup(window.HANNOM_WG_EXTRA, key)) {
        Promise.all(swapViTone(key).map(cand => ensureWgExtraFor(cand))).then(renderWordGloss);
      }
    }
    const wSrcMap = tr('wSrc') || {};
    const srcCode = !item.reading ? 'none' : (item.judge || '');
    const srcText = wSrcMap[srcCode] || '';
    if (item.estLevel === 1) {
      addText(card, 'p', 'note', srcText ? tr('estNote') + ' · ' + tr('srcLabel') + srcText : tr('estNote'));
    } else if (item.estLevel === 2) {
      addText(card, 'p', 'note', srcText ? tr('estVerifiedNote') + ' · ' + tr('srcLabel') + srcText : tr('estVerifiedNote'));
    } else if (srcText) {
      addText(card, 'p', 'note', tr('srcLabel') + srcText);
    }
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
      $('#status').textContent = tr('notFound');
      $('#more').hidden = true;
      return;
    }
    const kindLabel = kindFilter === '字' ? tr('kChar') : kindFilter === '詞' ? tr('kWord') : tr('kAll');
    $('#status').textContent = kindFilter === 'all'
      ? tr('countAll')(filteredResults.length.toLocaleString())
      : tr('countPart')(kindLabel, filteredResults.length.toLocaleString(), total.toLocaleString());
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
    const raw = (options && typeof options.query === 'string' ? options.query : $('#query').value).trim();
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
      // 混排例句（喃字夾數字，例如「𠬠晉平1.000公斤 một tấn…」）：抽返漢喃部分對照條目字頭，
      // 咁就唔使改 example 拆分都可以搵返對應詞卡
      const qHan = q.replace(/[^\u2E80-\u2FFF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFE00-\uFE0F\u{20000}-\u{3347F}\u{E0100}-\u{E01EF}]/gu, '');
      const hanQuery = qHan && qHan !== q ? qHan : '';
      allResults = all.filter(item =>
        item.hay.includes(q) || item.foldedHay.includes(folded) ||
        (hanQuery && (item.key === hanQuery || item.readingKey === hanQuery || (item.formsKeys && item.formsKeys.includes(hanQuery))))
      );
      allResults.sort((a, b) => {
        const score = item => item.key === q ? 0 :
          (item.formsKeys && item.formsKeys.includes(q)) ? 1 :
          item.readingKey === q ? 2 :
          (hanQuery && (item.key === hanQuery || item.readingKey === hanQuery)) ? 2 :
          item.key.startsWith(q) || item.readingKey.startsWith(q) ? 3 :
          item.foldedKey === folded ? 4 : item.foldedReading === folded ? 5 :
          item.foldedKey.startsWith(folded) || item.foldedReading.startsWith(folded) ? 6 : 7;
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
      allResults = dedupeVariantResults(allResults);
      // 搜尋唔自動改使用者揀咗嘅字／詞／全部 filter；只有明確指定 preferredKind（例句／複合詞跳轉）先切
      const preferred = options && options.preferredKind;
      if (preferred && allResults.some(item => item.type === preferred)) {
        kindFilter = preferred;
      }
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
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      lang = btn.dataset.lang;
      try { localStorage.setItem(LANG_KEY, lang); } catch {}
      applyLang();
    });
  });
  function prefetchRareFonts() {
    if (!document.documentElement.hasAttribute('data-snapshot')) return;
    if (navigator.connection && navigator.connection.saveData) return;
    const base = 'https://cdn.jsdelivr.net/gh/Noroki/hannom-web@main/fonts/';
    const files = [
      'mn-ext-00.woff2', 'mn-ext-01.woff2', 'mn-ext-02.woff2',
      'mn-ext-03.woff2', 'mn-ext-04.woff2', 'mn-ext-05.woff2',
      'jg-sip-00.woff2', 'jg-sip-01.woff2', 'jg-sip-02.woff2',
      'jg-sip-03.woff2', 'jg-sip-04.woff2', 'jg-sip-05.woff2',
      'jg-sip-06.woff2', 'jg-tip-00.woff2'
    ];
    let i = 0;
    const nextBatch = () => {
      const batch = files.slice(i, i + 3);
      if (!batch.length) return;
      i += batch.length;
      Promise.all(batch.map(f =>
        fetch(base + f, { cache: 'force-cache', mode: 'cors', credentials: 'omit' }).catch(() => {})
      )).then(() => {
        const ric = window.requestIdleCallback || (fn => setTimeout(fn, 250));
        ric(nextBatch, { timeout: 2000 });
      });
    };
    const start = () => {
      const ric = window.requestIdleCallback || (fn => setTimeout(fn, 1500));
      ric(nextBatch, { timeout: 3000 });
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
  }
  function registerServiceWorker() {
    if (!document.documentElement.hasAttribute('data-snapshot')) return;
    if (!('serviceWorker' in navigator)) return;
    const isSecure = location.protocol === 'https:' ||
                     location.hostname === 'localhost' ||
                     location.hostname === '127.0.0.1';
    if (!isSecure) return;
    const register = () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }
  syncThemeButton();
  applyLang();
  renderSuggestions();
  prefetchRareFonts();
  registerServiceWorker();
  const params = new URLSearchParams(location.search);
  const initialTab = params.get('tab');
  const initial = params.get('q');
  if (initialTab === 'trans') setTab('trans');
  if (initial) { $('#query').value = initial; search({ fromHistory: true }); }
})();
