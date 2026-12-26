// AI分析ページ（claude.ai のアーティファクト）に載せるデータを作る。
//   node ai-analysis/build-data.js <出力フォルダ>
// 両アプリ（ranking・supplier-ranking）を実際に開いて、アプリと同じ決まりでカテゴリ・前年版の対応・品番の読み替えをした結果を書き出す。
// 出力はリポジトリに入れない（data.js から毎回作れるため）。playwright が要る。
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.resolve(process.argv[2] || path.join(__dirname, 'out'));

const own = () => {
  const names = [], idx = {}, stores = [], rows = [];
  const groupOf = c => (CAT_GROUPS.find(g => g.match(c)) || MACRO_GROUPS.find(m => m.cats.includes(c)) || { name: 'その他' }).name;
  const agg = {};
  const sid = s => { let i = stores.indexOf(s); if (i < 0) i = stores.push(s) - 1; return i; };
  for (const [day, bs] of Object.entries(PRELOADED.by_store).sort((a, b) => a[0] < b[0] ? -1 : 1))
    for (const [st, cats] of Object.entries(bs)) for (const [rc, cd] of Object.entries(cats)) for (const [raw, qa] of Object.entries(cd)) {
      const r = resolveCatOf(rc, raw); if (!r) continue;
      const k = r.code + '\t' + r.cat;               // まれに同じ品番が2つのカテゴリに入るため、組で1商品とする
      if (!(k in idx)) idx[k] = names.push([r.code, r.cat]) - 1;
      rows.push([day, sid(st), idx[k], qa[0], qa[1]]);
      const a = (agg[r.cat] = agg[r.cat] || {}); const e = a[r.code] = a[r.code] || [0, 0]; e[0] += qa[0]; e[1] += qa[1];
    }
  // 手帳・カレンダーの「前年版のどの品番と比べるか」（アプリの calcEditionPrev と同じ照合。全期間の販売で判定）
  aggPrev = agg; aggPrev2 = {};
  const ed = calcEditionPrev(Object.entries(agg).flatMap(([c, v]) => isYearGroupCat(c) ? Object.keys(v).map(code => ({ code, yc: c })) : [])).codes;
  const products = names.map(([code, cat]) => {
    const p = DATA.products[code] || ['', 0], t = getCatType(cat);
    return { c: code, n: p[0], p: p[1], cat, g: groupOf(cat), f: t === '手帳' ? getDiaryFormat(code) : t === 'カレンダー' ? getCalendarFormat(code, p[0]) : '',
      prev: isYearGroupCat(cat) ? ed[code] || [] : null, so: t ? STOCKOUT[code] || '' : '', tag: CODE_SEARCH_TAGS[code] || '' };
  });
  return { stores: stores.map(UI.storeName), products, rows, last: Object.keys(PRELOADED.by_store).sort().pop() };
};
const maker = () => {
  const names = [], idx = {}, stores = [], rows = [];
  const mg = {}; for (const m of MACRO_GROUPS) for (const c of m.cats) mg[c] = mg[c] || m.name;
  for (const [day, st, pid, q, a] of [...ALL_RECORDS].sort((x, y) => x[0] < y[0] ? -1 : 1)) {
    const p = ALL_PRODUCTS[pid]; if (!p) continue;
    if (!(pid in idx)) idx[pid] = names.push(p) - 1;
    let s = stores.indexOf(st); if (s < 0) s = stores.push(st) - 1;
    rows.push([day, s, idx[pid], q, a]);
  }
  return { stores: stores.map(UI.storeName), rows, last: PRELOADED.date_to, rates: ALL_MAKERS,
    products: names.map(p => ({ c: dispCode(p[3]), n: p[1] + (p[2] ? ' ' + p[2] : ''), p: p[4], cat: p[5], g: mg[p[5]] || p[5], m: p[0], prev: null, tag: p[6] || '' })) };
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch(), meta = {};
  for (const [key, dir, fn] of [['own', 'ranking', own], ['maker', 'supplier-ranking', maker]]) {
    const pg = await b.newPage(); pg.setDefaultTimeout(120000);
    await pg.goto('file://' + path.join(ROOT, dir, 'index.html'));
    await pg.waitForFunction(() => !document.getElementById('boot'));
    const d = await pg.evaluate(fn); await pg.close();
    const base = Date.parse(d.rows[0][0]);
    // 1行＝日（最初の日からの日数）,店舗,商品,個数,金額。日が同じなら空欄にして軽くする
    let last = -1;
    const csv = 'day,store,product,qty,amount\n' + d.rows.map(([day, s, p, q, a]) => { const n = (Date.parse(day) - base) / 864e5, o = n === last ? '' : n; last = n; return `${o},${s},${p},${q},${a}`; }).join('\n') + '\n';
    fs.writeFileSync(path.join(OUT, key + '.csv'), csv);
    fs.writeFileSync(path.join(OUT, key + '-products.json'), '[\n' + d.products.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
    meta[key] = { base: d.rows[0][0], last: d.last, stores: d.stores, rates: d.rates, rows: d.rows.length, qty: d.rows.reduce((t, r) => t + r[3], 0), amount: d.rows.reduce((t, r) => t + r[4], 0) };
    console.log(key, meta[key].rows, '行', d.products.length, '商品', meta[key].qty, '個', '〜' + d.last, (csv.length / 1e6).toFixed(1) + 'MB');
  }
  fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta));
  fs.copyFileSync(path.join(ROOT, 'supplier-ranking', 'search-dict.js'), path.join(OUT, 'search-dict.js'));
  fs.copyFileSync(path.join(__dirname, 'page', 'engine.js'), path.join(OUT, 'engine.js'));
  fs.copyFileSync(path.join(__dirname, 'page', 'index.html'), path.join(OUT, 'index.html'));
  await b.close();
})();
