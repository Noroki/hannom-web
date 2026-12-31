'use strict';
function normalizeHannomQuery(value) {
  return String(value || '').toLowerCase()
    .replace(/[\u2000-\u200b\u202f\u205f\u3000]/g, ' ')
    .replace(/[,、;；.。·・()（）\[\]【】]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

function buildHannomSearchEntries(H, words, fixes, translations) {
  const resolver = createHannomResolver(H, () => fixes, normalizeHannomQuery);
  resolver.computeDup();
  const entries = [];
  const etys = [];
  const etyMap = new Map();
  const formsPool = [];
  const formsMap = new Map();
  const termsPool = [];
  const termsMap = new Map();

  function intern(value, pool, map, keyFn) {
    if (!value || (Array.isArray(value) && !value.length)) return -1;
    const key = keyFn ? keyFn(value) : value;
    if (map.has(key)) return map.get(key);
    const id = pool.length;
    pool.push(value);
    map.set(key, id);
    return id;
  }

  function translated(gloss) {
    const parts = gloss.trim().split('//');
    const isHan = c => {
      const n = c.codePointAt(0);
      return (n >= 0x3400 && n <= 0x9fff) || (n >= 0x20000 && n <= 0x3ffff);
    };
    if (parts.every(part => part.length && Array.from(part).every(isHan))) return '';
    return translations[gloss] || '';
  }

  for (const row of H.rows) {
    const effective = resolver.eff(row);
    const units = effective && !effective.na
      ? (effective.us && effective.us.length ? effective.us : (effective.u ? [effective.u] : []))
      : [];
    const seen = new Set();
    const senseRows = [];
    const formsSet = new Set();
    const termsSet = new Set();
    const groupMap = new Map();
    const groupOrder = [];
    let ety = '';

    for (const u of units) {
      const gloss = String(u[2] || '').trim();
      const uEty = String(u[3] || '').trim();
      const uEno = u[7] == null ? '' : String(u[7]);
      const gKey = uEno + '\u0000' + uEty;
      if (!groupMap.has(gKey)) {
        const g = { ety: uEty, formsSet: new Set(), senseRows: [], seen: new Set() };
        groupMap.set(gKey, g);
        groupOrder.push(g);
      }
      const grp = groupMap.get(gKey);
      if (gloss && !seen.has(gloss)) {
        seen.add(gloss);
        senseRows.push([
          typeof u[0] === 'number' ? u[0] + 1 : 0,
          String(u[1] || '').trim(),
          gloss,
          translated(gloss)
        ]);
      }
      if (gloss && !grp.seen.has(gloss)) {
        grp.seen.add(gloss);
        grp.senseRows.push([
          typeof u[0] === 'number' ? u[0] + 1 : 0,
          String(u[1] || '').trim(),
          gloss,
          translated(gloss)
        ]);
      }
      if (!ety && uEty) ety = uEty;
      if (Array.isArray(u[4])) {
        for (const f of u[4]) {
          const s = String(f || '').trim();
          if (s) {
            formsSet.add(s);
            grp.formsSet.add(s);
          }
        }
      }
      if (Array.isArray(u[6])) {
        for (const t of u[6]) {
          const s = String(t || '').trim();
          if (s && termsSet.size < 8) termsSet.add(s);
        }
      }
    }

    const head = String(row[0] || '');
    const reading = String(row[1] || '');
    const example = String(row[2] || '')
      .replace(/[\u2000-\u200b\u202f\u205f\u3000]/g, ' ')
      .replace(/\s*※(?:𡨸|字)翻音\s*/gu, ' ')
      .replace(/\s+,/g, ',')
      .replace(/\s{2,}/g, ' ')
      .trim();
    const judge = String(row[5] || '').trim();
    const zone = String(row[3] || '').trim();
    const rmark = String(row[4] || '').trim();
    const note = String(row[6] || '').trim();
    const etyId = intern(ety, etys, etyMap);
    const formsList = Array.from(formsSet);
    const formsId = intern(formsList, formsPool, formsMap, a => a.join('\u0000'));
    const termsList = Array.from(termsSet);
    const termsId = intern(termsList, termsPool, termsMap, a => a.join('\u0000'));

    const distinctEtys = new Set(groupOrder.map(g => g.ety).filter(Boolean));
    const entry = [
      '字', head, reading, '', example, 0,
      judge, zone, rmark, note, senseRows, etyId, formsId, termsId
    ];
    if (distinctEtys.size > 1) {
      const etyGroups = groupOrder
        .filter(g => g.ety || g.senseRows.length)
        .map(g => [
          intern(g.ety, etys, etyMap),
          intern(Array.from(g.formsSet), formsPool, formsMap, a => a.join('\u0000')),
          g.senseRows
        ]);
      entry.push(etyGroups);
    }
    entries.push(entry);
  }

  for (const row of words) {
    const reading = String(row[0] || ''), head = String(row[2] || '');
    entries.push([
      '詞', head || reading, head ? reading : '', String(row[3] || '').trim(), '',
      head && row[5] === 'auto' ? 1 : 0
    ]);
  }

  return { entries, etys, forms: formsPool, terms: termsPool };
}
