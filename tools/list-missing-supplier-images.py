#!/usr/bin/env python3
"""仕入れ商品アプリ（supplier-ranking）で画像が登録されていない商品を、楽天の商品管理番号で一覧にする

  python3 tools/list-missing-supplier-images.py --from 2026-10-21 [--to 2026-10-26] [-o 出力.csv]

販売データを取り込んだら、取り込んだ期間を指定して実行する（2026-10-27 ユーザー指示）。
- 標準出力の最後の行が、RMS の「CSVファイルダウンロード」→「商品管理番号で絞り込む」にそのまま貼れる
  コンマ区切りの商品管理番号（その期間の個数の多い順）。これを取り込みの報告に書き、CSV も渡す
- 画像の有無は supplier-ranking/image-index.js で判定する。商品番号はアプリと同じく normalizeApjCode と
  MERGE_CODE_RULES で読み替えてから見る（まとめ先の商品に画像があれば対象外）
- 楽天の商品管理番号は supplier-ranking/index.html の rakutenCodeBase と同じ規則で求める。ただし apj- の商品は、
  apj- の後ろの最初の区切りまで（例: apj-nlf22_31-ブラック-0020248626 → nlf22_31）。色などの選択肢が無い単品
  （バリエーション名が空）は商品番号そのもの（例: sh-305119、rft-GBA-62203）
- **番号の確かさ（2026-12-22）**: 販売データには楽天の商品管理番号が無く、上の規則は商品番号から作っているだけなので外れることがある
  （rft-FPC-61647 の実際の番号は rft-fpc61647 だった）。supplier-ranking/rakuten-pages.json（画像ZIPに入っている実際の番号の記録）と
  照らして、各行に [確認済み・…] / [型は確認済み] / [未確認・…] を出す。未確認の番号は、報告に必ず「未確認」と書く
- CSV は UTF-8（BOM 付き）。Excel でそのまま開ける
"""
import argparse, collections, csv, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, 'supplier-ranking')

# supplier-ranking/index.html の APJ_CODE_FIXUPS・MERGE_CODE_RULES と同じ（変えるときはそろえる）
APJ_CODE_FIXUPS = {'apj-wf61_91': 'apj-wf61_91_1'}
MERGE_CODE_RULES = [
    (re.compile(r'^apj-af00_00', re.I), 'apj-af00_00'),
    (re.compile(r'^(made2(WH|BK)|af-made\d(BK|SV|GD|WH))$', re.I), 'apj-af00_00'),
    (re.compile(r'^apj-wf00_00', re.I), 'apj-wf00_00'),
    (re.compile(r'^(apj-wf_tenugui\d+|apj-wf_zaiko-sp\d+[a-z]*|apj-wf99_97)$', re.I), 'apj-wf00_00'),
]


def load_js_object(path, marker):
    with open(path, encoding='utf-8') as f:
        t = f.read()
    i = t.index('{', t.index(marker))
    return json.JSONDecoder().raw_decode(t[i:])[0]


def img_key(code):
    """アプリの imgKey と同じ: 小文字にし、a-z 0-9 _ - 以外を ~16進コードポイント~ にする"""
    return re.sub(r'[^a-z0-9_-]', lambda m: '~%x~' % ord(m.group(0)), str(code or '').strip().lower())


def normalize_apj_code(code):
    """アプリの normalizeApjCode と同じ"""
    c = str(code or '').strip()
    if not c:
        return c
    if re.match(r'^apj-mgt-', c, re.I):
        return c[4:]
    if re.match(r'^(af|wf)\d', c, re.I):
        m = re.match(r'^(af|wf)(\d+)[x_](\d+)', c, re.I)
        if m:
            base = 'apj-%s%s_%s' % (m.group(1).lower(), m.group(2), m.group(3))
            return APJ_CODE_FIXUPS.get(base, base)
        return 'apj-' + c
    if re.match(r'^apj-', c, re.I):
        norm = re.sub(r'(\d)x(\d)', r'\1_\2', c, flags=re.I)
        return APJ_CODE_FIXUPS.get(norm, norm)
    return c


def apj_frame_key(code):
    """アプリの apjFrameKey と同じ: APJ の額縁（apj-サイズ-色-管理番号）は、apj- や色が抜けた表記でも
    サイズ＋管理番号が同じなら同じ商品とみなす。額縁以外は ''"""
    m = re.match(r'^(?:apj-)?([a-z]+\d+_\d+(?:_\d+)?)-(?:.*-)?(\d{7,})$', str(code or ''), re.I)
    return 'apj-%s|%s' % (m.group(1).lower(), m.group(2)) if m else ''


def app_code(code):
    c = normalize_apj_code(code)
    for rx, to in MERGE_CODE_RULES:
        if rx.match(c):
            return to
    return c


def rakuten_item_no(code, vari=''):
    """楽天の商品管理番号（アプリの rakutenCodeBase と同じ規則。apj- は最初の区切りまで。
    色などの選択肢が無い単品（バリエーション名が空）は、商品番号そのもの）"""
    c = str(code or '').strip()
    if re.match(r'^ak-', c, re.I):
        return c
    # 楽天の商品管理番号が商品番号から素直に出ない商品（2026-11-26 ユーザー確認）
    m = re.match(r'^rio-[a-z0-9]+-([a-z0-9]+)$', c, re.I)   # rio-w88600-W88620 → rio-w88620（色・柄ごとの単体ページ）
    if m:
        return 'rio-' + m.group(1)
    m = re.match(r'^wh-kg-(cls[a-z]*\d+)-(\d+)$', c, re.I)   # wh-kg-CLS22-020 → wh-kg-cls22020
    if m:
        return 'wh-kg-' + m.group(1) + m.group(2)
    m = re.match(r'^rft-([a-z]+)-(\d+)$', c, re.I)   # Raffinart の単品ページ rft-FPC-61647 → rft-fpc61647（2026-12-22 ユーザー確認）
    if m:
        return 'rft-' + m.group(1) + m.group(2)
    m = re.match(r'^apj-([^-]+)', c, re.I)
    if m:
        return m.group(1)
    m = re.match(r'^([a-z]+\d+_\d+(_\d+)?)(-|$)', c, re.I)   # apj- が付いていない額縁の品番（nlf30_40-シルバー-… → nlf30_40）
    if m:
        return m.group(1)
    if not str(vari or '').strip():
        return c
    if not re.match(r'^[a-z0-9]', c):
        return ''
    if re.match(r'^ldw001-', c, re.I):
        return 'ldw001-'
    m = re.match(r'^pb-[a-z0-9]*([A-Z][A-Z0-9]*)$', c)
    if m and m.group(1)[:-1]:
        return 'pb-' + m.group(1)[:-1].lower()
    m = re.match(r'^8mw-[^-]+-', c, re.I)
    if m:
        return m.group(0)
    segs = c.split('-')
    if len(segs) < 3:
        return ''
    for i in range(2, len(segs) - 1):
        s = segs[i].lower()
        if s and any(t.lower() == s or t.lower().startswith(s) for t in segs[:i]):
            return '-'.join(segs[:i]) + '-'
    return re.sub(r'[^-]*$', '', c)


class Known:
    """楽天の実際の商品管理番号の記録（supplier-ranking/rakuten-pages.json。画像ZIPの rakuten_pages.tsv とユーザー確認から貯める）。
    販売データには商品管理番号が無く、rakuten_item_no() は商品番号から規則で作るだけなので、記録と照らして確かさを付ける：
      確認済み・記録あり            … その商品自身の記録がある
      確認済み・同じページの記録あり … 規則で同じページになる別の商品（色違いなど）の記録がある（規則と違えば記録の番号を使う）
      型は確認済み                  … 同じメーカー・同じ型（単品／選択肢つき）の記録が規則どおりだった
      未確認・…                     … 記録が無い（初めての型）／同じ型の記録が規則と食い違っている"""

    def __init__(self, d):
        path = os.path.join(APP, 'rakuten-pages.json')
        raw = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
        self.rec = {app_code(k).lower(): v for k, v in raw.items()}
        vari = {app_code(p[3]).lower(): (p[2] or '') for p in d['products'].values() if p[3]}
        self.by_rule = collections.defaultdict(list)    # 規則で作った番号 → [記録の番号…]
        self.by_shape = collections.defaultdict(list)   # (メーカーの頭, 単品か) → [規則どおりだったか…]
        for code, page in self.rec.items():
            v = vari.get(code, '')
            rule = rakuten_item_no(code, v).lower()
            if rule:
                self.by_rule[rule].append(page)
            self.by_shape[self.shape(code, v)].append(rule == page)
        self.warnings = []

    @staticmethod
    def shape(code, vari):
        segs = re.split(r'[-_]', code.lower())
        head = '-'.join(segs[:2]) if segs[0] == 'wh' else segs[0]    # wh- は卸の共通の頭なので、次の区切りまで（wh-kg・wh-plus…）
        return (head, not str(vari or '').strip())

    def item_no(self, code, vari):
        key = app_code(code).lower()
        rule = rakuten_item_no(code, vari).lower()
        if key in self.rec:
            if rule and rule != self.rec[key]:
                self.warnings.append(f'{code}: 規則の番号 {rule} が記録 {self.rec[key]} と違う（記録を使った。3か所の規則を直すこと）')
            return self.rec[key], '確認済み・記録あり'
        sib = self.by_rule.get(rule) if rule else None
        if sib:
            page = collections.Counter(sib).most_common(1)[0][0]
            if page != rule:
                self.warnings.append(f'{code}: 規則の番号 {rule} が同じページの記録 {page} と違う（記録を使った。3か所の規則を直すこと）')
            return page, '確認済み・同じページの記録あり'
        if not rule:
            return '', '管理番号を出せない'
        ok = self.by_shape.get(self.shape(key, vari))
        if ok and all(ok):
            return rule, f'型は確認済み（同じ型の記録 {len(ok)}件が規則どおり）'
        if ok:
            return rule, f'未確認・同じ型の記録 {len(ok)}件のうち {len(ok) - sum(ok)}件が規則と違う'
        return rule, '未確認・この型の記録が無い'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--from', dest='dfrom', required=True, help='対象期間の開始日（YYYY-MM-DD）')
    ap.add_argument('--to', dest='dto', help='対象期間の終了日（省略時はデータの最終日）')
    ap.add_argument('-o', '--out', help='一覧を書き出す CSV のパス')
    a = ap.parse_args()

    d = load_js_object(os.path.join(APP, 'data.js'), 'PRELOADED')
    have = load_js_object(os.path.join(APP, 'image-index.js'), 'IMG_INDEX')
    known = Known(d)
    dto = a.dto or d.get('date_to') or '9999-12-31'

    qty = collections.Counter()
    last = {}
    for r in d['records']:
        if a.dfrom <= r[0] <= dto:
            qty[r[2]] += r[3]
            if r[0] > last.get(r[2], ''):
                last[r[2]] = r[0]

    # APJ の額縁は、同じ商品（サイズ＋管理番号）のどれかの表記に画像があれば画像あり（アプリは楽天の表記を残す）
    frame_have = {apj_frame_key(p[3]) for p in d['products'].values()
                  if apj_frame_key(p[3]) and img_key(normalize_apj_code(p[3])) in have}

    rows = {}
    for pid, q in qty.items():
        p = d['products'].get(pid)
        if not p or not p[3]:
            continue
        code = app_code(p[3])
        fk = apj_frame_key(code)
        if img_key(code) in have or fk in frame_have:
            continue
        if fk:
            code = 'apj-' + fk.split('|')[0][4:] + '-' + (p[2] or fk.split('|')[1])
        row = rows.get(code)
        if row:
            row['qty'] += q
            row['last'] = max(row['last'], last[pid])
            continue
        # 楽天の商品管理番号は小文字だけ（RMS の絞り込みは大文字のままだと当たらない）
        item, how = known.item_no(code, p[2])
        rows[code] = {'item': item, 'how': how, 'code': code, 'maker': p[0], 'name': p[1],
                      'vari': p[2] or '', 'qty': q, 'last': last[pid]}

    items = sorted(rows.values(), key=lambda r: (-r['qty'], r['code']))
    order, seen = [], set()
    for r in items:
        if r['item'] and r['item'] not in seen:
            seen.add(r['item'])
            order.append(r['item'])

    print(f'期間 {a.dfrom}〜{dto}：画像なし {len(items)} 件（{sum(r["qty"] for r in items)} 個）・楽天の商品管理番号 {len(order)} 件')
    for r in items:
        print(f'  {r["item"] or "（管理番号を出せない）"}\t[{r["how"]}]\t{r["code"]}\t{r["maker"]}\t{r["name"]}\t{r["vari"]}\t{r["qty"]}個')
    for w in known.warnings:
        print('⚠️ ' + w)
    if a.out:
        with open(a.out, 'w', encoding='utf-8-sig', newline='') as f:
            w = csv.writer(f)
            w.writerow(['楽天の商品管理番号', '商品番号', 'メーカー', '商品名', 'バリエーション', f'個数（{a.dfrom}〜{dto}）', '最終販売日'])
            for r in items:
                w.writerow([r['item'], r['code'], r['maker'], r['name'], r['vari'], r['qty'], r['last']])
        print(f'CSV: {a.out}')
    if order:
        print('※ 報告には下の商品管理番号の行を1字も変えずにそのまま貼る。末尾の「-」も番号の一部（落とすと RMS の絞り込みに当たらず、ダウンロードできない）。商品番号（品番）を代わりに書かない')
    unsure = [r['item'] for r in items if r['item'] and r['how'].startswith('未確認')]
    unsure = [x for i, x in enumerate(unsure) if x not in unsure[:i]]
    if unsure:
        print('※ 次の番号は記録が無く、商品番号から規則で作っただけの【未確認】の番号。報告に「未確認」と必ず書く'
              '（RMS で当たらなければ実際の番号を聞き、3か所の規則と rakuten-pages.json に足す）: ' + ','.join(unsure))
    print('商品管理番号（商品URL）（コンマ区切り）:')
    print(','.join(order))


if __name__ == '__main__':
    sys.exit(main())
