// 販売データを数える部分。Claude には計算させず、ここで数えた結果だけを渡す（画面のグラフも同じ関数を使う）。
// 期間のずらし方・手帳の前年版との対応は、販売アプリ（ranking / supplier-ranking）と同じ。
const Engine = (() => {
  const DAY = 864e5, D = {};                       // D.own / D.maker = {base,last,stores,products,rates,day,store,prod,qty,amt}
  const ms = s => Date.parse(s), iso = t => new Date(t).toISOString().slice(0, 10);
  const add = (s, n) => iso(ms(s) + n * DAY);
  const shiftY = (s, n) => iso(ms(String(+s.slice(0, 4) - n) + s.slice(4)) || ms(String(+s.slice(0, 4) - n) + '-02-28'));
  const kata = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[\u3041-\u3096]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60)).replace(/\s+/g, ' ').trim();
  const syn = {};
  function setDict(groups) { for (const g of groups || []) { const n = [...new Set(g.map(kata))].filter(Boolean); for (const w of n) (syn[w] = syn[w] || new Set([w])), n.forEach(x => syn[w].add(x)); } }

  function load(key, meta, products, csv) {
    const n = meta.rows, d = D[key] = { ...meta, products, day: new Int32Array(n), store: new Uint8Array(n), prod: new Uint16Array(n), qty: new Int32Array(n), amt: new Int32Array(n) };
    let p = csv.indexOf('\n') + 1, i = 0, day = 0;
    while (p < csv.length) {
      const e = csv.indexOf('\n', p), f = csv.slice(p, e < 0 ? undefined : e).split(','); if (f[0] !== '') day = +f[0];
      d.day[i] = day; d.store[i] = f[1]; d.prod[i] = f[2]; d.qty[i] = f[3]; d.amt[i] = f[4]; i++; if (e < 0) break; p = e + 1;
    }
    if (i !== n) throw new Error('販売データを最後まで読み込めませんでした');
    d.byCode = {}; products.forEach((x, j) => { x.k = kata([x.c, x.n, x.cat, x.g, x.m, x.f, x.tag].join(' ')); (d.byCode[x.c] = d.byCode[x.c] || []).push(j); });
    d.first = new Int32Array(products.length).fill(1e9); for (let k = 0; k < n; k++) if (d.qty[k] > 0 && d.day[k] < d.first[d.prod[k]]) d.first[d.prod[k]] = d.day[k];
    // 前年版の品番 → 今年の商品
    d.next = {}; products.forEach((x, j) => (x.prev || []).forEach(c => (d.next[c] = d.next[c] || []).push(j)));
    return d;
  }

  const LABEL = { store: '店舗', group: '大分類', category: 'カテゴリ', maker: 'メーカー', format: '手帳・カレンダーの種類', product: '商品', price: '価格帯', month: '月', week: '週', day: '日', weekday: '曜日' };
  const BAND = [500, 1000, 1500, 2000, 3000, 5000, 10000], band = v => { const i = BAND.findIndex(x => v < x); return i === 0 ? '500円未満' : i < 0 ? '10,000円以上' : `${BAND[i - 1].toLocaleString()}〜${(BAND[i] - 1).toLocaleString()}円`; };
  const TIME = ['month', 'week', 'day'];
  const isEdition = c => /^\d{4}年.*(ダイアリー|カレンダー)/.test(c);
  const nextYearCat = c => String(+c.slice(0, 4) + 1) + c.slice(4);
  const list = v => v == null || v === '' ? [] : Array.isArray(v) ? v.map(String) : [String(v)];
  const alts = w => [...(syn[kata(w)] || [kata(w)])];

  const TOP = kata('大分類:');                    // 「大分類:ファッション」のように書くと、必ず大分類として絞る（同じ名前のカテゴリがあるとき用）
  function matcher(d, o) {
    const cats = list(o.categories).map(kata), mk = list(o.makers).map(kata), codes = list(o.codes).map(kata);
    const mx = new Set(d.products.map(p => kata(p.m)));
    const words = list(o.words).filter(Boolean).map(alts), not = list(o.exclude).filter(Boolean).map(alts);
    const bad = cats.filter(c => !d.products.some(p => TOP + kata(p.g) === c || kata(p.cat).includes(c) || kata(p.g).includes(c) || kata(p.f).includes(c)));
    if (bad.length) throw new Error('そのカテゴリはありません: ' + bad.join('、') + '。カテゴリの一覧から選んでください');
    // 名前がぴったり同じ分類があればそれだけ（「ノート」で「バーチカルノート」を拾わない）。無いときだけ、一部が同じ分類を探す（「手帳 1月始まり」など）
    // 同じ名前が2段階にあるとき（「その他」）は カテゴリ → 大分類 → 種類 の順で1つに決める
    const lv = {}; for (const q of cats) if (q.startsWith(TOP)) lv[q] = 1; else for (const [i, f] of ['cat', 'g', 'f'].entries()) if (!(q in lv) && d.products.some(p => kata(p[f]) === q)) lv[q] = i;
    const ff = /^\d{4}-\d\d-\d\d$/.test(o.first_sold_from || '') ? (ms(o.first_sold_from) - ms(d.base)) / DAY : null;
    return d.products.map((p, j) => {
      const c = [kata(p.cat), kata(p.g), kata(p.f)];
      return (ff == null || d.first[j] >= ff) && (!cats.length || cats.some(q => q in lv ? c[lv[q]] === q.replace(TOP, '') : c.some(x => x && x.includes(q)))) && (!mk.length || mk.some(m => mx.has(m) ? kata(p.m) === m : kata(p.m).includes(m))) &&
        (!codes.length || codes.includes(kata(p.c))) && (!o._names || o._names.includes(p.n.normalize('NFKC'))) && words.every(a => a.some(w => p.k.includes(w))) && !not.some(a => a.some(w => p.k.includes(w)));
    });
  }
  function period(d, o) {
    const ok = s => /^\d{4}-\d\d-\d\d$/.test(s || '') && !isNaN(ms(s));
    let to = ok(o.to) ? o.to : d.last, from = ok(o.from) ? o.from : add(shiftY(to, 1), 1);
    if (to > d.last && !o._future) to = d.last; if (from < d.base) from = d.base;
    if (from > to) throw new Error(`期間が正しくありません。データは ${d.base}〜${d.last} です`);
    return { from, to, days: Math.round((ms(to) - ms(from)) / DAY) + 1 };
  }
  function comparePeriod(p, mode) {
    if (mode === 'prev_year') return { from: shiftY(p.from, 1), to: shiftY(p.to, 1) };
    if (mode === 'prev_2year') return { from: shiftY(p.from, 2), to: shiftY(p.to, 2) };
    if (mode === 'prev_period') return { from: add(p.from, -p.days), to: add(p.from, -1) };
    return null;
  }

  // 集計。group_by は1〜2個。compare: prev_year（1年前の同じ期間。手帳・カレンダーは前年版）/ prev_period（直前の同じ日数）/ none
  function query(o) {
    o = o || {}; const key = o.data === 'maker' ? 'maker' : 'own', d = D[key]; if (!d) throw new Error('データを読み込み中です');
    const dims = list(o.group_by).filter(x => LABEL[x]).slice(0, 2), P = period(d, o), mode = o.compare || 'none', C = comparePeriod(P, mode);
    if (list(o.group_by).some(x => !LABEL[x])) throw new Error('group_by に使えるのは ' + Object.keys(LABEL).join(', '));
    if (key === 'own' && dims.includes('maker')) throw new Error('自社データにメーカーの区別はありません');
    const inP = matcher(d, o), wantS = list(o.stores).map(kata), inS = d.stores.map(s => !wantS.length || wantS.some(w => kata(s).includes(w)));
    if (!inS.some(Boolean)) throw new Error('その店舗はありません。店舗: ' + d.stores.join('、'));
    const editions = mode === 'prev_year', prodDim = dims.includes('product');
    const b0 = ms(d.base), a1 = (ms(P.from) - b0) / DAY, a2 = (ms(P.to) - b0) / DAY, c1 = C ? (ms(C.from) - b0) / DAY : 1, c2 = C ? (ms(C.to) - b0) / DAY : 0;
    const G = new Map(), T = { qty: 0, amount: 0, prev_qty: 0, prev_amount: 0, cost: 0 }, dayKey = {};
    const span = C ? Math.round((ms(P.from) - ms(C.from)) / DAY) : 0;
    const timeKey = (dim, day, prev) => {
      const ck = dim + (prev ? 'p' : 'c') + day; if (ck in dayKey) return dayKey[ck];
      let t = iso(b0 + day * DAY); if (prev) t = mode === 'prev_period' ? add(t, span) : shiftY(t, mode === 'prev_2year' ? -2 : -1);
      return dayKey[ck] = dim === 'month' ? t.slice(0, 7) : dim === 'week' ? add(t, -((new Date(ms(t)).getUTCDay() + 6) % 7)) : dim === 'day' ? t : null;
    };
    const wd = day => '月火水木金土日'[(new Date(b0 + day * DAY).getUTCDay() + 6) % 7];
    const val = (dim, i, prod, prev) => {
      const p = d.products[prod];
      switch (dim) {
        case 'store': return d.stores[d.store[i]];
        case 'group': return p.g; case 'maker': return p.m; case 'format': return p.f || '（手帳・カレンダー以外）';
        case 'category': return prev && editions && isEdition(p.cat) ? nextYearCat(p.cat) : p.cat;
        case 'product': return prod;
        case 'price': return band(p.p); case 'weekday': return wd(d.day[i]);
        default: return timeKey(dim, d.day[i], prev);
      }
    };
    const put = (i, prod, prev) => {
      const ks = dims.map(x => val(x, i, prod, prev)), k = ks.join('\t');
      let g = G.get(k); if (!g) G.set(k, g = { ks, qty: 0, amount: 0, prev_qty: 0, prev_amount: 0 });
      if (o.by_store && !prev) { const s = d.stores[d.store[i]]; (g.s = g.s || {})[s] = (g.s[s] || 0) + d.qty[i]; }
      if (prev) { g.prev_qty += d.qty[i]; g.prev_amount += d.amt[i]; } else { g.qty += d.qty[i]; g.amount += d.amt[i]; }
    };
    for (let i = 0; i < d.day.length; i++) {
      const t = d.day[i], cur = t >= a1 && t <= a2, prv = t >= c1 && t <= c2; if (!cur && !prv) continue;
      const j = d.prod[i]; if (!inS[d.store[i]]) continue;
      if (cur && inP[j]) { T.qty += d.qty[i]; T.amount += d.amt[i]; if (d.rates) T.cost += d.amt[i] * (d.rates[d.products[j].m] || 0); if (dims.length) put(i, j, false); }
      if (prv) {
        const p = d.products[j];
        if (prodDim && editions && isEdition(p.cat)) {
          // 手帳・カレンダーは、前年版の販売を「今年のどの商品と比べるか」に付け替える（アプリの前期と同じ）
          for (const n of d.next[p.c] || []) if (inP[n] && d.products[n].cat === nextYearCat(p.cat)) put(i, n, true);
        } else if (inP[j] && dims.length) put(i, j, true);
        if (editions && isEdition(p.cat) ? matchPrevEdition(d, inP, j) : inP[j]) { T.prev_qty += d.qty[i]; T.prev_amount += d.amt[i]; if (!prodDim && dims.length && !inP[j]) put(i, j, true); }
      }
    }
    let rows = [...G.values()];
    if (prodDim && editions && !o._future) rows = rows.filter(r => { const p = d.products[r.ks[dims.indexOf('product')]]; return r.qty || !isEdition(p.cat); });
    const met = o.metric === 'amount' ? 'amount' : 'qty', pm = 'prev_' + met, time = dims.length && TIME.includes(dims[0]);
    const min = +o.min_qty || 0; if (min) rows = rows.filter(r => Math.max(r.qty, r.prev_qty) >= min);
    const sort = o.sort || (time ? 'label' : 'top'), pct = (a, b) => b > 0 ? Math.round((a - b) / b * 1000) / 10 : null;
    const by = { top: (a, b) => b[met] - a[met], up: (a, b) => (b[met] - b[pm]) - (a[met] - a[pm]), down: (a, b) => (a[met] - a[pm]) - (b[met] - b[pm]), label: (a, b) => String(a.ks[0]) < String(b.ks[0]) ? -1 : String(a.ks[0]) > String(b.ks[0]) ? 1 : b[met] - a[met] }[sort];
    if (!by) throw new Error('sort は top / up / down / label のどれかです');
    rows.sort(by); if (dims[0] === 'price') { const lo = r => /未満/.test(r.ks[0]) ? 0 : parseInt(r.ks[0].replace(/,/g, '')); rows.sort((a, b) => lo(a) - lo(b)); }
    if (dims[0] === 'weekday') rows.sort((a, b) => '月火水木金土日'.indexOf(a.ks[0]) - '月火水木金土日'.indexOf(b.ks[0]));
    const all = rows.length, lim = o._all ? 1e9 : Math.min(Math.max(+o.limit || (time ? 60 : 20), 1), 80); rows = rows.slice(0, lim);
    const out = rows.map(r => {
      const x = {}; dims.forEach((dim, k) => {
        if (dim !== 'product') { x[LABEL[dim]] = r.ks[k]; return; }
        const p = d.products[r.ks[k]]; x['品番'] = p.c; x['商品名'] = p.n.normalize('NFKC'); x['分類'] = p.cat; x['上代'] = p.p; if (p.m) x['メーカー'] = p.m;
        if (p.so) x['欠品日'] = p.so; if (editions && p.prev) x['比べた前年版'] = p.prev.length ? p.prev.join('・') : 'なし（新しいデザイン）';
      });
      x['個数'] = r.qty; x['金額'] = r.amount; x['構成比%'] = T[met] ? Math.round(r[met] / T[met] * 1000) / 10 : 0;
      if (r.s) x['店舗別の個数'] = Object.entries(r.s).sort((a, b) => b[1] - a[1]).map(([s, q]) => `${s} ${q}`).join('、');
      if (prodDim && !(TIME.includes(dims[0]))) x['最初に売れた日'] = iso(b0 + d.first[r.ks[dims.indexOf('product')]] * DAY);
      if (C) { x['比較の個数'] = r.prev_qty; x['比較の金額'] = r.prev_amount; x['個数の差'] = r.qty - r.prev_qty; x['増減%'] = pct(r[met], r[pm]); }
      return x;
    });
    const total = { 個数: T.qty, 金額: T.amount }; if (d.rates) total['仕入金額（概算）'] = Math.round(T.cost);
    if (C) Object.assign(total, { 比較の個数: T.prev_qty, 比較の金額: T.prev_amount, '個数の増減%': pct(T.qty, T.prev_qty), '金額の増減%': pct(T.amount, T.prev_amount) });
    return {
      条件: { データ: key === 'own' ? '自社商品' : '仕入れ（メーカー）商品', 期間: `${P.from}〜${P.to}（${P.days}日間）`, ...(C && { 比較: `${C.from}〜${C.to}` + (editions ? '（1年前。手帳・カレンダーは前年版と比較）' : mode === 'prev_2year' ? '（2年前）' : '（直前の同じ日数）') }),
        店舗: wantS.length ? d.stores.filter((_, i) => inS[i]).join('、') : 'すべて', ...cond(o) },
      ...(C && ms(C.from) < b0 && { 注意: `比べる期間の一部は、データが始まる ${d.base} より前です` }),
      合計: total, 件数: `${all}件中 上位${out.length}件`, 行: out, _: { dims, met, key, sort },
    };
  }
  // 絞り込みが「2027年 1月始まり」のように年版を指すとき、比べる側（2026年版）は絞り込みに入らないので、翌年版が対象なら含める
  function matchPrevEdition(d, inP, j) { const p = d.products[j]; if (p.nx === undefined) p.nx = (d.next[p.c] || []); d.catSel = d.catSel || new WeakMap(); let m = d.catSel.get(inP); if (!m) { m = {}; d.products.forEach((x, i) => { if (inP[i]) m[x.cat] = (m[x.cat] || 0) + 1; else m['!' + x.cat] = 1; }); d.catSel.set(inP, m); }
    const nc = nextYearCat(p.cat); if (m[nc] && !m['!' + nc]) return true;                 // 翌年版のカテゴリ全部が対象 → 前年版も全部
    if (m[nc]) return p.nx.some(n => inP[n] && d.products[n].cat === nc);                     // 一部だけが対象 → 対応する商品だけ
    return inP[j] && !d.products.some(x => x.cat === nc); }
  function cond(o) { const r = {}; for (const [k, l] of [['categories', '分類'], ['makers', 'メーカー'], ['words', '検索語'], ['exclude', '除いた語'], ['codes', '品番'], ['first_sold_from', 'この日以降に売れ始めた商品']]) if (list(o[k]).length) r[l] = list(o[k]).join('、'); return r; }

  function find(o) {
    const key = o.data === 'maker' ? 'maker' : 'own', d = D[key], ok = matcher(d, o), S = new Map(), end = (ms(d.last) - ms(d.base)) / DAY;
    for (let i = 0; i < d.day.length; i++) { const j = d.prod[i]; if (!ok[j]) continue; let s = S.get(j); if (!s) S.set(j, s = { a: d.day[i], b: 0, q: 0, y: 0, m: 0 }); const t = d.day[i], q = d.qty[i]; s.b = t; s.q += q; if (t > end - 365) s.y += q; if (t > end - 28) s.m += q; }
    const b0 = ms(d.base), rows = [...S].sort((a, b) => b[1].y - a[1].y || b[1].q - a[1].q), lim = Math.min(+o.limit || 20, 60);
    return { 条件: { データ: key === 'own' ? '自社商品' : '仕入れ（メーカー）商品', 期間: `全期間（〜${d.last}）`, ...cond(o) }, 件数: `${rows.length}件中 ${Math.min(lim, rows.length)}件（直近1年の個数順）`,
      行: rows.slice(0, lim).map(([j, s]) => { const p = d.products[j]; return { 品番: p.c, 商品名: p.n.normalize('NFKC'), 分類: p.cat, ...(p.m && { メーカー: p.m }), 上代: p.p, 発売からの個数: s.q, 直近1年の個数: s.y, 直近28日の個数: s.m, 最初に売れた日: iso(b0 + s.a * DAY), 最後に売れた日: iso(b0 + s.b * DAY), ...(p.so && { 欠品日: p.so }), ...(p.prev && { 前年版の品番: p.prev.join('・') || 'なし' }) }; }), _: { dims: ['product'], met: 'qty', key, sort: 'find' } };
  }
  // これからの見込み：去年の同じ時期（これから先の days 日）の個数 × いまの勢い（直近28日 ÷ 去年の同じ28日）。
  // 去年の28日が20個未満のものは勢いが当てにならないので、対象全体の勢いを使う。勢いは 0.3〜3 倍に収める
  function forecast(o) {
    const key = o.data === 'maker' ? 'maker' : 'own', d = D[key], days = Math.min(Math.max(Math.round(+o.days) || 90, 7), 180), dim = ['group', 'category', 'maker', 'format', 'product', 'store'].includes(o.group_by) ? o.group_by : 'category';
    const f = { ...o, group_by: dim, compare: 'prev_year', metric: 'qty', sort: 'top', _all: 1, by_store: false };
    const N = query({ ...f, _future: 1, from: add(d.last, 1), to: add(d.last, days) }), R = query({ ...f, _future: 1, from: add(d.last, -27), to: d.last });
    const id = x => dim === 'product' ? PID(x) : x[LABEL[dim]], now = new Map(R.行.map(x => [id(x), x])), clip = v => Math.min(3, Math.max(.3, v)), pace = R.合計.比較の個数 >= 20 ? clip(R.合計.個数 / R.合計.比較の個数) : 1;
    let rows = N.行.filter(x => x.比較の個数 > 0).map(x => { const n = now.get(id(x)), a = n ? n.個数 : 0, b = n ? n.比較の個数 : 0, own = b >= 20, k = own ? clip(a / b) : pace; const { 個数, 金額, '構成比%': _1, 比較の個数, 比較の金額, 個数の差, '増減%': _2, ...base } = x; return { ...base, [`去年の同じ${days}日間の個数`]: 比較の個数, 直近28日の個数: a, 去年の同じ28日の個数: b, 勢い倍率: Math.round(k * 100) / 100, 勢いの元: own ? 'この行' : '対象全体', 見込みの個数: Math.round(比較の個数 * k) }; }).sort((a, b) => b.見込みの個数 - a.見込みの個数);
    const n = rows.length, lim = o._all ? 1e9 : Math.min(+o.limit || 20, 60);
    return { 条件: { ...N.条件, 期間: `${add(d.last, 1)}〜${add(d.last, days)}（これから${days}日間）`, 比較: `去年の同じ時期 ${shiftY(add(d.last, 1), 1)}〜${shiftY(add(d.last, days), 1)}（手帳・カレンダーは前年版）` }, 注意: '見込み＝去年の同じ時期の個数 × 勢い倍率（直近28日 ÷ 去年の同じ28日）。欠品・値下げ・新商品は考えに入れていない目安',
      全体: { 去年の同じ時期の個数: N.合計.比較の個数, 直近28日の個数: R.合計.個数, 去年の同じ28日の個数: R.合計.比較の個数, 全体の勢い倍率: Math.round(pace * 100) / 100 }, 件数: `${n}件中 上位${Math.min(lim, n)}件（見込みの多い順）`, 行: rows.slice(0, lim), _: { dims: [dim], met: 'qty', key, sort: 'forecast' } };
  }
  // 仕入れ商品の額縁は、色がちがっても同じ商品番号で出る。商品どうしを照らすときは名前まで見る
  function PID(x) { return [x.品番, x.分類, x.商品名].join('\t'); }
  // 急に伸びた商品：直近 days 日の個数が、その前の8週間のペースから見込まれる数より大きく上回った商品。
  // 見込み＝前8週間の1日平均 × days × 分類全体の伸び（季節で分類ごと増えた分を差し引くため）。伸びの大きさは 差 ÷ √見込み で比べる（少ない個数のぶれを拾わない）
  function spikes(o) {
    const key = o.data === 'maker' ? 'maker' : 'own', d = D[key], days = Math.min(Math.max(Math.round(+o.days) || 14, 7), 42), to = period(d, { to: o.to }).to, from = add(to, 1 - days), b1 = add(from, -56), b2 = add(from, -1), fresh = add(from, -21);
    if (b1 < d.base) throw new Error('比べる前の8週間のデータがありません');
    const f = { ...o, from, to, group_by: 'product', _all: 1, first_sold_from: undefined }, now = query({ ...f, compare: 'prev_year', by_store: true }), base = query({ ...f, from: b1, to: b2, compare: 'prev_year' });
    const all = { data: key, stores: o.stores, _all: 1, group_by: 'category' }, cn = query({ ...all, from, to }), cb = new Map(query({ ...all, from: b1, to: b2 }).行.map(x => [x.カテゴリ, x.個数])), grow = {}, clip = v => Math.min(4, Math.max(.5, v)), sum = q => q.行.reduce((a, x) => a + x.個数, 0);
    const tb = [...cb.values()].reduce((a, x) => a + x, 0), tot = tb ? clip(sum(cn) / tb * 56 / days) : 1;
    for (const x of cn.行) { const b = cb.get(x.カテゴリ) || 0; grow[x.カテゴリ] = b >= 40 ? clip(x.個数 / b * 56 / days) : tot; }
    const id = PID, bm = new Map(base.行.map(x => [id(x), x])), rows = [];
    for (const x of now.行) {
      const B = bm.get(id(x)) || {}, b = B.個数 || 0, isNew = x.最初に売れた日 >= fresh, exp = b / 56 * days * grow[x.分類], z = (x.個数 - exp) / Math.sqrt(exp + 1);
      if (x.個数 < 8 || x.個数 < exp * 1.8 || z < 2.5 || (isNew && !o.include_new) || /ギフトラッピング|福袋/.test(x.商品名)) continue;
      // 去年も同じ時期に、その前の8週間のペースの1.8倍以上に増えていれば、毎年の動き（季節）とみて順番を下げる
      const y = x.比較の個数 || 0, season = y >= 5 && y >= (B.比較の個数 || 0) / 56 * days * 1.8;
      rows.push({ x, b, exp, z: season ? z / 2 : z, isNew, season });
    }
    rows.sort((a, b) => b.z - a.z); const n = rows.length, lim = Math.min(+o.limit || 12, 30), b0 = ms(d.base);
    const out = rows.slice(0, lim).map(({ x, b, exp, isNew, season }) => {
      // いつ伸びたか（いちばん多い日）と、1日・1店への偏り（まとめ買いの見分け用）
      const byDay = {}, a1 = (ms(from) - b0) / DAY, a2 = (ms(to) - b0) / DAY, ws = list(o.stores).map(kata);
      const own = new Set((d.byCode[x.品番] || []).filter(j => d.products[j].cat === x.分類 && d.products[j].n.normalize('NFKC') === x.商品名));
      for (let i = 0; i < d.day.length; i++) if (d.day[i] >= a1 && d.day[i] <= a2 && own.has(d.prod[i]) && (!ws.length || ws.some(w => kata(d.stores[d.store[i]]).includes(w)))) byDay[d.day[i]] = (byDay[d.day[i]] || 0) + d.qty[i];
      const [pd, pq] = Object.entries(byDay).sort((p, q) => q[1] - p[1])[0];
      return { 品番: x.品番, 商品名: x.商品名, 分類: x.分類, ...(x.メーカー && { メーカー: x.メーカー }), [`直近${days}日の個数`]: x.個数, ふだんの見込み: Math.round(exp * 10) / 10, ...(exp >= 1 && { 何倍か: Math.round(x.個数 / exp * 10) / 10 }), 前の8週間の個数: b, 去年の同じ時期の個数: x.比較の個数 || 0, いちばん売れた日: iso(b0 + pd * DAY), その日の個数: pq, 店舗別の個数: x.店舗別の個数, 去年もこの時期に増えたか: season ? 'はい' : 'いいえ', ...(isNew && { 新商品: 'はい' }), ...(x.欠品日 && { 欠品日: x.欠品日 }) };
    });
    return { 条件: { データ: now.条件.データ, 期間: `${from}〜${to}（${days}日間）`, 比較: `${b1}〜${b2}（その前の8週間のペース。分類全体の伸びを差し引く）`, 店舗: now.条件.店舗, ...cond({ ...o, first_sold_from: undefined }) }, 注意: '日付は出荷日（注文はその1〜3日前）。1日に集中しているものは、まとめ買いやセールの影響かもしれない', 件数: `急に伸びた商品 ${n}件のうち${out.length}件（伸びの大きい順）`, 行: out, _: { dims: ['product'], met: 'qty', key, sort: 'spike', days, from, to, z: rows.slice(0, lim).map(r => r.z) } };
  }
  // ネットで探すときの言葉。色・柄・サイズまで入れると当たらないので、シリーズ名＋商品の種類に縮め、カタカナ読みも足す
  // 「suvanto Book Cover lintu gray」→ suvanto ブックカバー／スヴァント ブックカバー／suvanto Book Cover／…　motif は柄（lintu＝鳥）
  const JA = /[ぁ-んァ-ヶ一-龠]/, KIND_EN = /^(cover|mug|cup|glass|plate|bowl|light|lamp|stand|bag|tote|pouch|case|bottle|pad|frame|vase|card|cards|set|box|clock|hook|tray|stamp|sticker|wallet|poster|panel)$/i,
    FORM = /^(手帳|ダイアリー|カレンダー|\d{4}年.*|.*月始まり|卓上|壁掛け|新書判.*|[AB]\d.*|コンパクト.*|マンスリー|ウィークリー|ロングウィークリー|デイリー|レフト|ブロック|バーチカル.*|リフィル|フルカラー|.*販路限定|.*タイプ|.*スタンド付き|.*点セット|\(?[SML]{1,2}\)?)$/,
    COLOR = /^(dark|light|sand|pale|dusty|smoky|gr[ae]y|black|white|blue|red|pink|green|yellow|beige|brown|navy|ivory|purple|orange|mint|gold|silver|clear|オフ?ホワイト|ブラック|ホワイト|グレー|ブルー|レッド|ピンク|グリーン|イエロー|ベージュ|ブラウン|ネイビー|アイボリー|パープル|オレンジ|シルバー|ゴールド|クリア|[黒白赤青緑黄茶紺])$/i;
  const kana = w => alts(w).filter(x => /^[ァ-ヶー・]+$/.test(x) && x !== kata(w));
  function keywords(name, cat, maker) {
    const t = name.normalize('NFKC').replace(/[（(][^)）]*[)）]|「[^」]*」|【[^】]*】/g, ' ').split(/\s+/).filter(Boolean), ed = isEdition(cat || '');
    const kind = ed ? (/カレンダー/.test(cat) ? 'カレンダー' : '手帳') : /^(その他|紙製品|生活雑貨|食器|ケース類|スタンプ|デスクトップ)/.test(cat || 'その他') ? '' : cat.split(/[・／]/)[0].replace(/類$/, ''), w = t.filter(x => !FORM.test(x));
    let cut = w.findIndex((x, i) => JA.test(x) && (i > 0 || !JA.test(w[1] || '')) || KIND_EN.test(x) && i > 0 && !KIND_EN.test(w[i + 1] || '')); if (ed) cut = kind === 'カレンダー' ? 2 : /^(break|bird|the)$/i.test(w[0]) ? 2 : 0; if (cut < 0) cut = Math.min(w.length, 3) - 1;
    const base = w.slice(0, cut + 1).filter(x => ed || !COLOR.test(x)), motif = w.slice(cut + 1).filter(x => !COLOR.test(x) && !/^([a-z&]|in|et|and|of|the|\d.*)$/i.test(x)).slice(0, 2);
    // ブランド・シリーズの名前＝商品の種類の語より前
    const body = base.slice(0, base.findIndex(x => JA.test(x) || KIND_EN.test(x)) < 0 ? 9 : Math.max(1, base.findIndex(x => JA.test(x) || KIND_EN.test(x)))), en2 = body.length > 1 && /^(book|bulb|neon|card|memo|mug|tote|spray)$/i.test(body[body.length - 1]) ? body.slice(0, -1) : body, brand = en2.join(' ');
    const noun = base.slice(en2.length).filter(x => JA.test(x)).join(' ') || kind, rd = JA.test(brand) ? [] : en2.length === 1 ? kana(en2[0]).slice(0, 2) : en2.every(x => kana(x).length) ? [en2.map(x => kana(x)[0]).join('')] : [], j = (...a) => a.filter(Boolean).reduce((s, x) => !s || (' ' + x + ' ').includes(' ' + s + ' ') ? x : (' ' + s + ' ').includes(' ' + x + ' ') ? s : s + ' ' + x, '');
    const same = kind && noun && !noun.includes(kind) && !kind.includes(noun) ? [j(brand, kind)] : [];
    const mk = motif.flatMap(m => [...kana(m), m]);
    // Point のようにどこにでもある名前は、柄を足さないと別の物ばかり当たる
    const main = [...new Set([...(!noun ? [base.join(' ')] : []), ...(/^point$/i.test(brand) && mk.length ? [j(mk[0], noun), j(brand, motif[0], noun)] : []), j(brand, noun), ...rd.slice(0, 2).map(r => j(r, noun)), ...(ed ? [] : [base.join(' ')]), ...same])].filter(Boolean);
    return { main: main.slice(0, 5), brand: [...new Set([brand, ...rd])].filter(Boolean), kind: kind || noun, motif: motif.flatMap(m => [m, ...kana(m)]).slice(0, 4), maker: maker || '' };
  }
  // 売れ方の形から、どう広まったかの手がかりを出す。投稿がネット検索に出なくても、楽天だけ・店全体は増えていない・数日続く、などの形は販売記録に残る
  // シリーズ全体（色・柄ちがいを含む）の日ごとの個数を、その日の店全体の個数 × ふだんのシリーズの割合（直前8週間）と比べ、大きく上回った日を「急に売れた時期」とする
  const isRakuten = s => /楽天|ROOM/i.test(s);
  function signs(o) {
    const key = o.data === 'maker' ? 'maker' : 'own', d = D[key], to = o.to && o.to < d.last ? o.to : d.last, base = keywords(o.name, o.category, o.maker).main[0];
    const mine = new Set(); d.products.forEach((p, j) => { if (p.cat === o.category && (!o.maker || p.m === o.maker) && keywords(p.n, p.cat, p.m).main[0] === base) mine.add(j); });
    const b0 = ms(d.base), t1 = (ms(to) - b0) / DAY, t0 = Math.max(0, t1 - 365), rk = d.stores.map(isRakuten), zero = () => ({ s: 0, r: 0, t: 0, tr: 0, v: {} }), days = {};
    for (let i = 0; i < d.day.length; i++) { const t = d.day[i]; if (t < t0 - 56 || t > t1) continue; const x = days[t] = days[t] || zero(), R = rk[d.store[i]], q = d.qty[i], m = mine.has(d.prod[i]); x.t += q; if (R) x.tr += q; if (m) { x.s += q; if (R) x.r += q; x.v[d.prod[i]] = (x.v[d.prod[i]] || 0) + q; } }
    const ts = Object.keys(days).map(Number).sort((a, b) => a - b), usual = t => { const u = zero(); for (const k of ts) if (k < t && k >= t - 56) { u.s += days[k].s; u.r += days[k].r; u.t += days[k].t; u.tr += days[k].tr; } const n = ts.filter(k => k < t && k >= t - 56).length || 1; return { ...u, n }; };
    const hot = []; for (const t of ts) { if (t < t0) continue; const x = days[t], u = usual(t), e = u.t ? x.t * u.s / u.t : 0; if (x.s >= 8 && x.s >= e * 2.2 && (x.s - e) / Math.sqrt(e + 1) >= 4) hot.push({ t, e }); }
    const runs = []; for (const h of hot) { const l = runs.at(-1); if (l && h.t - l.at(-1).t <= 5) l.push(h); else runs.push([h]); }
    const out = runs.map(r => {
      const a = r[0].t, b = r.at(-1).t, u = usual(a), in_ = ts.filter(t => t >= a && t <= b), g = zero(); let e = 0, top = 0, topDay = a; for (const t of in_) { const x = days[t]; g.s += x.s; g.r += x.r; g.t += x.t; g.tr += x.tr; e += u.t ? x.t * u.s / u.t : 0; if (x.s > top) top = x.s, topDay = t; for (const j in x.v) g.v[j] = (g.v[j] || 0) + x.v[j]; }
      const pc = (p, q) => q ? Math.round(p / q * 100) : 0, f = r[0].t, fx = days[f], shop = u.t ? fx.t / (u.t / u.n) : 1, eR = u.tr ? fx.tr * u.r / u.tr : 0, eO = u.t - u.tr ? (fx.t - fx.tr) * (u.s - u.r) / (u.t - u.tr) : 0, xR = fx.r - eR, xO = fx.s - fx.r - eO, jumpR = fx.r >= 5 && fx.r >= eR * 1.8 && xR >= (xR + xO) * .2, jumpO = fx.s - fx.r >= 5 && fx.s - fx.r >= eO * 1.8 && xO >= (xR + xO) * .2, kinds = Object.values(g.v).filter(q => q >= 3).length, big = Math.max(...Object.values(g.v));
      const fresh = u.s < 5, type = fresh ? '売れ始めたばかり' : jumpR && !jumpO ? (pc(u.r, u.s) >= 95 ? '楽天で急に売れた形' : '楽天の中で広まった形') : jumpO && !jumpR ? '楽天以外の店から広まった形' : jumpR && jumpO ? '店の外で話題になった形' : '少しずつ伸びた形', form = type + { 売: '。発売や再入荷の直後で、ふだんの数がまだ無い', 楽天の: '。楽天の店だけが先に伸びた。楽天ROOM、楽天のランキングや特集、アフィリエイトでの紹介に多い', 楽天で: '。楽天ROOMなど楽天の中での紹介のほか、楽天の検索やセールの影響も考えられる', 楽天以: '。その店の特集やおすすめ、広告の影響に多い', 店: '。楽天もほかの店も同時に伸びた。SNS、テレビ、ニュースで広まったときに多い', 少: '' }[['売', '楽天の', '楽天で', '楽天以', '店', '少'].find(k => type.startsWith(k))];
      const note = [type === '楽天で急に売れた形' && 'ふだんから、ほぼ楽天だけで売れている商品なので、楽天に集中したことだけでは決め手にならない', in_.length === 1 && big >= g.s * .7 && '1日だけ、ほぼ1種類なので、まとめ買いの可能性もある', shop >= 1.8 && `同じ日は店全体もふだんの${Math.round(shop * 10) / 10}倍なので、セールや休み明けの出荷の影響もある`, shop < 1.3 && '同じ日の店全体の個数はふだんと変わらないので、セールでは説明しにくい', kinds >= 3 && `${kinds}種類の色・柄が同時に伸びたので、シリーズ全体が注目された`].filter(Boolean);
      return { 始まった日: iso(b0 + a * DAY), 終わった日: iso(b0 + b * DAY), 出荷日の数: in_.length, 個数: g.s, ふだんの見込み: Math.round(e * 10) / 10, いちばん売れた日: iso(b0 + topDay * DAY), その日の個数: top, '楽天の店の割合%': pc(g.r, g.s), 'ふだんの楽天の割合%': pc(u.r, u.s), 初日の店全体は何倍か: Math.round(shop * 10) / 10, 型: type, 広まり方の手がかり: form, 補足: note.join('。') };
    }).reverse();
    return { 条件: { データ: key === 'maker' ? '仕入れ（メーカー）商品' : '自社商品', シリーズ: `${base}（${mine.size}種類）`, 期間: `${iso(b0 + t0 * DAY)}〜${to}`, 比較: 'その日の店全体の個数 × ふだんのシリーズの割合（直前8週間）', 店舗: 'すべて' }, 注意: '日付は出荷日（注文はその1〜3日前。休み明けは数日分がまとまる）。広まり方は、売れ方の形からの推測', 件数: `急に売れた時期 ${out.length}回（新しい順）`, 行: out.slice(0, 8), _: { dims: ['day'], met: 'qty', key, sort: 'sign', head: `${base}　急に売れた時期（この1年、シリーズ全体）` } };
  }
  const catalog = key => { const m = {}; for (const p of D[key].products) (m[p.g] = m[p.g] || new Set()).add(p.cat); return Object.entries(m).map(([g, s]) => { const c = [...s].filter(x => !isEdition(x) || +x.slice(0, 4) >= +D[key].last.slice(0, 4) - 1); return g + ': ' + c.join('、'); }).join('\n'); };
  return { D, load, setDict, query, find, forecast, spikes, signs, keywords, catalog, shiftY, add, iso, LABEL };
})();
if (typeof module !== 'undefined') module.exports = Engine;
