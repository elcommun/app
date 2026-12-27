#!/usr/bin/env python3
"""使い方ページ（ranking/manual.html・supplier-ranking/manual.html）を作る。

2つのアプリは画面がほとんど同じなので、文章とイラストを1か所で管理する。
直すときはこのファイルを直して `python3 ranking-ui/build-manual.py` を実行し、両方の manual.html を一緒にコミットする
（manual.html を直接直さない）。見た目は ranking-ui/manual.css（変えたら下の CSS_V を上げる）。
イラストは画面写真ではなく HTML と SVG で描く（2026-12-25 ユーザー指示：イラスト付きの方が圧倒的に分かりやすい）。
"""
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
CSS_V = 4
STORES_OWN = [("EL COMMUN 楽天市場店", "#2a78d6"), ("EL COMMUN Yahoo店", "#1baf7a"), ("LAIKLE 楽天市場店", "#eb6834"), ("EL COMMUN Amazon店", "#eda100")]


def chart(ac, w=560, h=170, cur=(20, 96, 74, 94, 58, 43, 38, 39, 43, 58, 68, 78, 91), prev=(26, 93, 64, 90, 62, 40, 36, 33, 35, 65, 80, 83, 91), hot=None, months=None):
    months = months or ["12", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"]
    n, base, top = len(cur), h - 24, 16
    b = w / n
    y = lambda v: base - v / 100 * (base - top)
    o = f'<svg viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="月ごとの棒グラフのイラスト"><path d="M0 {base}H{w}" stroke="#AEB9BF"/>'
    for i in range(n):
        x = b * i + b / 2
        if prev:
            o += f'<rect x="{x-b*.36:.1f}" y="{y(prev[i]):.1f}" width="{b*.72:.1f}" height="{base-y(prev[i]):.1f}" rx="3" fill="#CDD6DA"/>'
        o += f'<rect x="{x-b*.19:.1f}" y="{y(cur[i]):.1f}" width="{b*.38:.1f}" height="{base-y(cur[i]):.1f}" rx="2" fill="{ac}"/>'
        o += f'<text x="{x:.1f}" y="{h-7}" font-size="12" text-anchor="middle" fill="#5C656D">{months[i]}月</text>'
        if hot == i:
            o += f'<rect x="{x-b*.46:.1f}" y="4" width="{b*.92:.1f}" height="{base}" rx="6" fill="none" stroke="#1E2327" stroke-width="2" stroke-dasharray="4 3"/>'
    return o + "</svg>"


def build(own):
    STORES = STORES_OWN if own else [STORES_OWN[0], STORES_OWN[2], STORES_OWN[1], STORES_OWN[3]]   # 多い順
    ac = "#E85D26" if own else "#2B6CB0"
    G = "カテゴリ" if own else "メーカー（カテゴリ）"
    P, PR, CD = ("前期", "上代", "品番") if own else ("前期", "税抜単価", "商品番号")
    im = lambda k, h=44: f'<img src="thumbs/{k}.jpg" alt="" height="{h}" loading="lazy">'
    if own:
        top = [("SVT_001", "1,279", "suvanto Book Cover kukka"), ("SVT_003", "674", "suvanto Book Cover lintu"), ("SVT_006", "624", "suvanto Book Cover lintu gray"), ("MTP_001", "611", "Masterpiece ブックカバー Vermeer"), ("CAL_192", "548", "The Moon"), ("DR_MH_602", "519", "Bokka Grege"), ("PBC_006", "507", "Point ブックカバー Chameleon")]
        rows = [("DR_MC_461", "DR-MC-461", "Minimini Sheep", "¥1,150", 180, "¥206,895", "152", "+18%", "up", ""), ("DR_MC_401", "DR-MC-401", "Break Time Pony", "¥980", 140, "¥137,200", "154", "−9%", "dn", "1/上"), ("DR_MC_455", "DR-MC-455", "Break Time Sheep", "¥1,100", 128, "¥140,800", "-", "", "", "")]
        side = [("手帳", "31,076", "⌄", ""), ("1月始まり", "13,572", "›", "l1 on"), ("4月始まり", "9,856", "›", "l1"), ("10月始まり", "7,648", "›", "l1"), ("カレンダー", "8,273", "›", ""), ("ステーショナリー", "30,261", "›", "")]
        head, sub = "新書判 コンパクトマンスリー", "35種"
    else:
        c = "8mw-mm110031-1100"
        top = [("apj-wf00_00", "260", "STAIN PANEL"), ("wh-km-rl1001-rl1006", "219", "リングリーフ トウメイ"), (c+"31", "179", "クッションカバー Milo"), (c+"35", "112", "クッションカバー Elliot"), ("8mw-mm110101-110103", "103", "ランチョンマット Cat&amp;Leaf"), (c+"36", "100", "クッションカバー Chad"), (c+"33", "93", "クッションカバー Squirrel")]
        rows = [(c+"31", c+"31", "松尾ミユキ クッションカバー A<br><span class='cap'>Milo</span>", "¥2,500", 179, "¥447,500", "209", "−14%", "dn", ""), (c+"35", c+"35", "松尾ミユキ クッションカバー A<br><span class='cap'>Elliot</span>", "¥2,500", 112, "¥280,000", "98", "+14%", "up", ""), (c+"36", c+"36", "松尾ミユキ クッションカバー A<br><span class='cap'>Chad</span>", "¥2,500", 100, "¥250,000", "69", "+45%", "up", "")]
        side = [("8000000works", "7,809", "", "on"), ("APJ", "2,307", "", ""), ("MDS", "1,405", "", ""), ("志成販売", "351", "", "")]
        head, sub = "クッションカバー", "38種"

    def seg(items, on=0, cls=""):
        return f'<span class="m-seg {cls}">' + "".join(f'<span{" class=on" if i == on else ""}>{t}</span>' for i, t in enumerate(items)) + "</span>"

    def menu(checked=(), top100=True, w=""):
        r = '<div class="m-sbi"><i class="no"></i><b>全商品 TOP100</b><span>%s</span><em></em></div>' % ("79,982" if own else "13,002") if top100 else ""
        return f'<div class="m-sb"{w}>' + r + "".join(f'<div class="m-sbi {c}"><i class="{"ck" if n in checked else ""}"></i><b>{n}</b><span>{q}</span><em>{e}</em></div>' for n, q, e, c in side) + "</div>"

    def shelf(n=7, base=96, tags=None, w=""):
        t = top[:n]
        return f'<div class="m-shelf"{w}>' + "".join(f"<div>{im(k, int(base*(1-.055*i)))}</div>" for i, (k, _, _) in enumerate(t)) + f'</div><div class="m-rail"{w}>' + "".join(f'<span><u class="{"n" if i > 2 else ""}"><b>{i+1}</b>{(tags or [x[1] for x in t])[i]}</u></span>' for i in range(n)) + "</div>"

    def table(cmp=False, heat=False, so=False, grp=True, sel=()):
        hc = ["rgb(240,138,96)", "rgb(247,184,156)", "rgb(249,196,172)"] if own else ["#86ACD6", "#BDD3EA", "#C6D9ED"]
        h = f'<table class="m-tbl"><tr><th>順位</th><th></th><th>商品名</th><th class="x">{CD}</th><th class="r x">{PR}</th><th class="r">個数</th>' + (f'<th class="r">{P}</th>' if cmp else "") + '<th class="r">合計金額</th>' + ("<th>欠品日</th>" if so else "") + "</tr>"
        cols = 7 + cmp + so
        if grp:
            h += f'<tr class="grp"><td colspan="{cols}">{head} <small>{sub}</small></td></tr>'
        for i, (k, code, nm, pr, q, amt, pv, d, dc, s) in enumerate(rows):
            h += f'<tr{" class=sel" if i in sel else ""}><td class="rk"><b class="k{i+1}">{i+1}</b></td><td>{im(k)}</td><td>{nm}</td><td class="x">{code}</td><td class="r x">{pr}</td><td class="r q"' + (f' style="background:{hc[i]}"' if heat else "") + f">{q}</td>"
            if cmp: h += f'<td class="r">{pv}' + (f'<br><span class="{dc}">{d}</span>' if d else "") + "</td>"
            h += f'<td class="r"' + (f' style="background:{hc[i]}"' if heat and own else "") + f">{amt}</td>" + (f'<td>{"<span class=m-so>"+s+"</span>" if s else ""}</td>' if so else "") + "</tr>"
        return h + "</table>"

    mk = lambda h, cap="": f'<div class="mk">{h}' + (f'<p class="cap">{cap}</p>' if cap else "") + "</div>"
    row = lambda *a: '<div class="m-row">' + "".join(a) + "</div>"
    ul = lambda *a: "<ul>" + "".join(f"<li>{x}</li>" for x in a) + "</ul>"
    steps = lambda *a: '<ol class="step-list">' + "".join(f"<li><span>{x}</span></li>" for x in a) + "</ol>"
    tip = lambda t, b: f'<div class="tip"><strong>💡 {t}</strong><br>{b}</div>'
    note = lambda t, b: f'<div class="note"><strong>ℹ️ {t}</strong><br>{b}</div>'
    PER = ["1ヶ月", "半年", "1年", "2年", "3年", "全期間"]
    S = []
    sec = lambda i, t, *b: S.append((i, t, "\n".join(b)))
    n = lambda k, st: f'<span class="m-n" style="{st}">{k}</span>'
    split = lambda: f'<svg viewBox="0 0 300 16" width="300" height="16" aria-hidden="true"><rect width="219" height="16" rx="2" fill="{STORES[0][1]}"/><rect x="221" width="33" height="16" rx="2" fill="{STORES[1][1]}"/><rect x="256" width="25" height="16" rx="2" fill="{STORES[2][1]}"/><rect x="283" width="17" height="16" rx="2" fill="{STORES[3][1]}"/></svg>'

    # 1
    kpis = [("個数", "79,982個", "±0%"), ("税抜金額", "¥110,510,638", "+8%"), ("TOP100の占有率", "31.7%", ""), ("SKU 数", "2,662種", "")] if own else [("個数", "13,002個", "+8%"), ("税抜金額", "¥25,806,801", "+6%"), ("仕入金額（概算）", "¥12,492,459", ""), ("SKU 数", "1,210種", "")]
    scr = f'''<div class="m-scr">
<div class="m-hd">{n(1, "left:-9px;top:-9px")}<b>EC事業部 販売データ</b>{seg(["自社商品", "仕入れ商品"], 0 if own else 1, "fill")}<span class="m-in">商品名・品番で検索…</span><span>使い方</span><span>{"設定" if own else "データ更新"}</span></div>
<div class="m-bd"><div class="l">{n(2, "left:-9px;top:70px")}''' + ("" if own else f'<div style="margin-bottom:6px">{seg(["メーカー別", "カテゴリ別"])}</div>') + f'''<div class="m-sbi on"><b>全商品 TOP100</b></div>''' + "".join(f'<div class="m-sbi {c.replace("on","")}"><i></i><b>{a}</b><em>{e}</em></div>' for a, _, e, c in side) + f'''<div style="margin-top:auto;padding-top:10px;display:flex;gap:5px">{'<span class="m-btn w">Excel</span><span class="m-btn w">カタログPDF</span>'}</div></div>
<div><div class="m-box">{n(3, "right:-9px;top:4px")}{row(seg(PER, 2), '<span class="m-in">すべての店舗 ▾</span>', seg(["個数順", "金額順"]))}</div>
<div class="m-box">{n(4, "right:-9px;top:22px")}<b style="font-size:15px">全商品 TOP100</b><div class="m-kpi">''' + "".join(f'<span>{a}<b>{b} {"<small class="+("up" if "+" in c else "cap")+">"+c+"</small>" if c else ""}</b></span>' for a, b, c in kpis) + f'''</div></div>
<div class="m-box">{n(5, "right:-9px;top:40px")}<b>商品の棚</b>{shelf(7, 66, w=' style="min-width:0;padding-left:0;padding-right:0"')}</div>
<div class="m-box" style="display:grid;grid-template-columns:1.6fr 1fr;gap:18px">{n(6, "right:-9px;top:30px")}<div><b>販売推移</b>{chart(ac, 300, 84).replace('width="300" height="84"', 'width="100%"').replace('font-size="12"', 'font-size="10"')}</div><div><b>店舗別の内訳</b>{split().replace('width="300" height="16"', 'width="100%"')}''' + "".join(f'<div style="display:flex;gap:6px;align-items:center"><i style="width:8px;height:8px;border-radius:2px;background:{c}"></i>{s}</div>' for s, c in STORES[:3]) + f'''</div></div>
<div class="m-box">{n(7, "right:-9px;top:12px")}<b>個数ランキング</b>　<span class="cap">順位・画像・商品名・{CD}・{PR}・個数・合計金額…</span></div></div></div></div>'''
    sec("layout", "画面の見かた", "<p>アプリを開くと、次のように並んでいます。</p>", mk(scr),
        '<ol class="m-key">' + "".join(f"<li><span><strong>{a}</strong>：{b}</span></li>" for a, b in [
            ("上の帯", f"自社商品と仕入れ商品の切り替え、見ている期間、検索、使い方、{'設定' if own else 'データ更新'}"),
            ("左のメニュー", f"{'カテゴリ' if own else 'メーカーやカテゴリ'}を選びます。いちばん下に、Excel と カタログPDF のボタンがあります"),
            ("絞り込みの帯", "期間、店舗、個数順／金額順、前年比較、ヒートマップ"),
            ("数字", f"選んだ期間の合計です。横の <span class=up>+8%</span> <span class=dn>−4%</span> は、{P}と比べた増減です"),
            ("商品の棚", "売れ筋の上位10点が画像で並びます"),
            ("販売推移・店舗別の内訳", "月ごとの動きと、どの店舗で売れているか"),
            ("ランキング", "商品の一覧です。表と画像を切り替えられます")]) + "</ol>",
        tip("スマホ・タブレットの場合", "左のメニューは隠れています。左上の <strong>☰</strong> を押すと出ます。"))
    # 2
    sec("period", "販売期間を絞り込む", "<p>画面の上にあるボタンか、日付で選びます。</p>", "<h3>ボタンで選ぶ</h3>", mk(seg(PER, 2), "白く浮き上がっているのが、いま選んでいる期間です（最初は「1年」）"),
        ul("最新の販売日から、さかのぼった期間になります", "「全期間」は、入っているすべてのデータです"),
        "<h3>日付で選ぶ</h3>", mk(row('<span class="m-in">2025/12/23</span>', "〜", '<span class="m-in">2026/12/22</span>')), "<p>日付の欄を押すとカレンダーが出ます。選ぶと、すぐに数字が変わります。</p>")
    # 3
    sec("store", "店舗で絞り込む", "<p>「すべての店舗」を押して、見たい店舗を選びます。</p>",
        mk(row('<span class="m-in">すべての店舗 ▾</span>', '<span class="m-arr">→</span>', '<span class="m-in">EL COMMUN Yahoo店 ▾</span>')),
        "<h3>絞り込んでいるときの目印</h3>", mk(f'<div class="m-in" style="background:var(--ac-soft);border-color:var(--ac-mid);padding:8px 14px">絞り込み中： 2026/11/23〜2026/12/22 ／ 店舗 EL COMMUN Yahoo店　<span class="m-btn w" style="padding:3px 12px;border-radius:99px;color:var(--ac-ink);border-color:var(--ac)">1年・すべての店舗に戻す</span></div>'),
        "<p>期間が1年以外のときや、店舗を選んでいるときは、数字の上にこの帯が出ます。ボタンを押すと元に戻ります。<strong>数字が少ないと感じたら、まずこの帯を見てください。</strong></p>",
        "" if own else note("同じ商品は1つにまとめています", "商品番号が同じ商品は、店舗が違っても1つの商品として数えます。商品名は、楽天市場店の新しい表記にそろえています。"))
    # 4
    lst = ul("カテゴリ名を押すと、右側がそのカテゴリに変わります", "右端の <strong>›</strong> を押すと、中のカテゴリが開きます", "左の四角にチェックを入れると、Excel と カタログPDF に書き出せます") if own else ul("メーカー名を押すと、そのメーカーの商品がカテゴリごとに並びます。見出しの横に<strong>掛け率</strong>が出ます", "「カテゴリ別」では、右端の <strong>›</strong> を押すと中の小さなカテゴリが開きます", "左の四角にチェックを入れると、Excel と カタログPDF に書き出せます")
    sec("category", "カテゴリを選ぶ" if own else "メーカー別・カテゴリ別に見る", "<p>左のメニューから選びます。</p>",
        mk(('' if own else f'<div style="margin-bottom:10px">{seg(["メーカー別", "カテゴリ別"])}</div>') + f'<div class="m-two">{menu()}{lst}</div>'),
        "<h3>最初の画面は「全商品 TOP100」</h3>",
        "<p>アプリを開くと、全商品の上位100点が出ます。「金額順」にしているときは、金額の上位100点です。上の数字は全商品の合計です。" + ("福袋も入ります。ギフトラッピングチケットだけは入れていません。" if own else "") + "メニューのいちばん上の「全商品 TOP100」を押すと、いつでも戻れます。</p>",
        note("読み直したとき", f"自分で画面を読み直すと、全商品 TOP100・1年・すべての店舗に戻ります。アプリが新しい版に自動で変わったときは、見ていた{G}と期間のままです。"),
        ("<h3>ランチ・食器のカテゴリ</h3>" + ul("保冷バッグ・ランチバッグは、保冷かどうかではなく<strong>形と用途</strong>で分けています（ランチバッグ／ランチサック・巾着／ランチポーチ／ボトルバッグ／ランチクロス）。「保冷」で検索すると、まとめて出ます", "ショッピングバッグとバックパックは「ファッション」に入っています", "食器は、マグ・カップ／プレート・皿／ボウル／マグボトルに分かれています")) if own else
        ("<h3>表に出す列を変える</h3>" + mk(seg(["メーカー", "カテゴリ"])) + "<p>全商品 TOP100 では、表の右上のボタンで「メーカー」の列と「カテゴリ」の列を切り替えられます。</p>" + tip("メーカー名の略称", "表の中では、長い名前を短くしています（8000000works → <span class=tag>8mw</span>）。カーソルを合わせると、正式な名前が出ます。")))
    # 5
    sec("sort", "並び順を変える", "<p>順位を「個数」で決めるか、「金額」で決めるかを選びます。</p>", mk(seg(["個数順", "金額順"])),
        "<h3>表の見出しで並べ替える</h3>", mk(f'<table class="m-tbl"><tr><th>順位</th><th>商品名</th><th class="x">{CD}</th><th class="r"><span class="m-pt">{PR} ▼</span></th><th class="r">個数</th><th class="r x">合計金額</th></tr></table>', "見出しを押すと、その列の順に並びます。もう一度押すと逆になります"),
        note("順位は変わりません", "見出しで並べ替えても、順位の数字は個数（金額）の順位のままです。並べ替えたあとも「何位の商品か」が分かります。"))
    # 6
    sec("shelf", "商品の棚を見る", f"<p>見ている{G}の上位10点が、画像で並びます。順位が上の商品ほど大きく見えます。</p>",
        mk(f'<div style="margin-bottom:10px">{seg(["売れ筋", "伸びている"])}</div>' + shelf()),
        ul("<span class=tag>売れ筋</span> 選んだ期間に多く売れた順です", "<span class=tag>伸びている</span> 最近28日の個数が、その前の28日より<strong>増えた商品</strong>の順です。期間のボタンに関係なく、いつも最新の28日を見ます", "商品を押すと、<a href='#detail'>商品の詳しい画面</a>が開きます"))
    # 7
    sec("view", "表と画像を切り替える", "<p>ランキングの右上のボタンで切り替えます。</p>",
        "<h3>表</h3>", mk(f'<div style="margin-bottom:10px">{seg(["表", "画像"])}</div>' + table()),
        "<h3>画像</h3>", mk(f'<div style="margin-bottom:10px">{seg(["表", "画像"], 1)}</div><div class="m-grid">' + "".join(f'<div>{im(k, 92)}<b>{i+1}</b><strong>{q}個</strong><small>{t}</small></div>' for i, (k, q, t) in enumerate(top[:4])) + "</div>"),
        "<p>順位も個数も、表と同じです。選んだ方は、次に開いたときも残ります。</p>",
        "<h3>画像を大きく見る</h3>", steps("表の小さな画像にカーソルを合わせると、横に大きく出ます", "押すと、画面いっぱいに広がります", "もう一度押すと閉じます"),
        "<p>スマホでは、画像を押したまま指を下にずらしても大きく出ます。</p>",
        "" if own else "<h3>列の幅を変える</h3><p>メーカー・商品番号・商品名の見出しの右端を引っ張ると、幅が変わります。右端を2回押すと元に戻ります。</p>")
    # 8
    dt = f'''<div class="m-dt"><div style="display:flex;gap:14px;align-items:flex-end">{im(rows[0][0], 96)}<div><strong style="font-size:15px">{rows[0][2]}</strong><br><span class="cap">{CD} {rows[0][1]}</span><br><span style="font-size:13px;color:var(--ac-ink)">{" › ".join(f"<u>{c}</u>" for c in (("手帳", "1月始まり") if own else ("ファブリック", "クッションカバー")))}</span></div></div>
<div class="m-kpi" style="margin-top:10px">{"".join(f'<span class="cap">{a}<b style="color:var(--ink)">{b}</b></span>' for a, b in [("個数", f"{rows[0][4]}個"), ("金額", rows[0][5]), (PR, rows[0][3])])}</div>
<h4>月ごとの販売数</h4>{chart(ac, 264, 84, (20, 16, 24, 12, 22, 8, 30, 18, 40, 52, 86, 74), (14, 26, 20, 22, 26, 30, 26, 20, 34, 60, 70, 66), months=[str(i) for i in range(1, 13)]).replace('font-size="12"', 'font-size="9"')}
<h4>店舗別の個数</h4><div class="m-st">''' + "".join(f'<span>{s}</span><i style="width:{w}%;background:{c}"></i><strong>{q}</strong>' for (s, c), w, q in zip(STORES[:3], (100, 24, 9), ("131個", "29個", "8個"))) + "</div></div>"
    sec("detail", "商品の詳しい画面", "<p><strong>商品名</strong>か、棚の商品を押すと、右側に開きます。</p>",
        mk(f'<div class="m-two">{dt}' + ul("選んだ期間の個数と金額", "月ごとの販売数（最近12か月・全店舗）。灰色は1年前です" + ("。手帳とカレンダーは、<strong>前年版の同じデザイン</strong>と比べます" if own else ""), "店舗別の個数", "最初に売れた日と、最後に売れた日", "長期欠品（60日以上売れていない期間）", *([] if own else ["楽天市場の商品ページへのリンク"])) + "</div>"),
        "<h3>同じカテゴリの商品を見る</h3>", "<p>" + ("商品名の下の<strong>カテゴリ</strong>" if own else "商品名の下の<strong>メーカー</strong>か<strong>カテゴリ</strong>") + "を押すと、詳しい画面が閉じて、そのランキングが開きます。</p>",
        "<h3>前後の商品に移る・閉じる</h3>", ul("右上の <strong>‹</strong> <strong>›</strong>、またはキーボードの <kbd>←</kbd> <kbd>→</kbd> で、前後の商品に移ります", "右上の <strong>×</strong>、外側を押す、<kbd>Esc</kbd> のどれかで閉じます"),
        "" if own else "<h3>楽天のページを開く</h3><p>表の<strong>商品番号</strong>を押しても、楽天市場の商品ページが開きます。</p>",
        note("長期欠品について", "欠品の記録ではなく、販売データで売れていない日が続いた期間から出しています。あまり売れない商品の自然な空きも入ります。最後に売れた日より後は、販売終了と区別がつかないので出しません。"))
    # 9
    sec("compare", "前年と比べる", "<p>「前年比較」を入れると、表に「前期」「前々期」の個数と増減が出ます。</p>",
        mk(row('<span class="m-sw">前年比較</span>', '<span class="m-arr">→</span>', '<span class="m-sw on">前年比較</span>') + '<div style="height:12px"></div>' + table(cmp=True), f'<span class="up">+</span> は増えた、<span class="dn">−</span> は減った。' + ("比べる商品がないときは「-」です" if own else "前期にも前々期にも売れていない商品は「NEW」です")),
        "<h3>どの期間と比べるか</h3>",
        ul(f"<strong>1年以内の期間</strong>：1年前の同じ期間（前々期は2年前）<br><span class=cap>例）2026年1月1日〜9月28日 → 2025年1月1日〜9月28日</span>", f"<strong>1年を超える期間</strong>（2年・3年・全期間）：最後の日から1年ずつ区切って、<strong>直近1年</strong>と、その前の1年（前期）、さらに前の1年（前々期）を比べます。数字の下に「前年比は直近1年」と出ます"),
        tip("手帳・カレンダーは前年版と比べます", "同じ品番ではなく、<strong>前年版の同じデザイン</strong>の商品と比べます（例：DR-MH-520 は DR-MH-445 と比べます）。<strong>干支の柄</strong>は、同じシリーズの前年の干支と比べます（例：Minimini Sheep は Minimini Pony と比べます）。前年版がない新しいデザインは「-」です。<strong>福袋</strong>も、前の年度の福袋と比べます（例：2027年度は、前期が2026年度、前々期が2025年度）。") if own else "",
        tip("上の数字の増減", f"個数と税抜金額の横の増減は、「前年比較」を入れなくても、いつも出ています。{P}にその{G}で売れた<strong>全商品の合計</strong>と比べています（いまは売れていない商品も含みます）。"))
    # 10
    sec("heatmap", "ヒートマップ", f"<p>「ヒートマップ」を入れると、多く売れた商品ほど{'個数と金額' if own else '個数'}のマスの色が濃くなります。</p>",
        mk(row('<span class="m-sw">ヒートマップ</span>', '<span class="m-arr">→</span>', '<span class="m-sw on">ヒートマップ</span>') + '<div style="height:12px"></div>' + table(heat=True, grp=False)))
    # 11
    sec("trend", "販売推移グラフを見る", f"<p>月ごとの動きが棒グラフで出ます。<strong>色の棒が今期、後ろの灰色の棒が{P}</strong>です。</p>",
        mk(f'<div style="margin-bottom:8px">{row(seg(["個数", "金額"]), seg(["このカテゴリ", "全体"]) if own else "")}</div>' + chart(ac, hot=10) + '<br><span class="m-say">押すと、10月だけに絞り込みます</span>', f"灰色が上に見えている月は、{P}より少ない月です"),
        ul("カーソルを合わせる（スマホは指で触れる）と、その月の数字と増減が出ます", "<strong>月の棒を押すと、その月だけに絞り込み</strong>、日ごとのグラフになります", "「期間を戻す」を押すと、元の期間に戻ります", *(["「このカテゴリ／全体」で、何のグラフを出すかを選べます（店舗別の内訳も一緒に変わります）"] if own else []), "見出しを押すと、グラフをたためます"),
        note(f"{P}の棒が出ないとき", f"「2年」「3年」「全期間」のように長い期間と、約2か月以内の短い期間（日ごとのグラフ）では、{P}の棒は出ません。"))
    # 12
    sec("storesplit", "店舗別の内訳を見る", "<p>どの店舗でどれだけ売れているかが、多い順に並びます。</p>",
        mk(split() + '<div class="m-st" style="max-width:420px;margin-top:12px;grid-template-columns:auto 1fr auto auto">' + "".join(f'<i style="width:10px;height:10px;background:{c}"></i><span>{s}</span><strong>{q}個</strong><span>{p}</span>' for (s, c), q, p in zip(STORES, ("58,422", "8,748", "6,683", "4,150") if own else ("8,592", "2,153", "1,496", "553"), ("73.0%", "10.9%", "8.4%", "5.2%") if own else ("66.1%", "16.6%", "11.5%", "4.3%"))) + "</div>"),
        ul("店舗を押すと、<strong>その店舗だけ</strong>に絞り込みます。もう一度押すと戻ります", "店舗で絞り込んでいる間も、ここは全店舗の割合のままです", "店舗の色は、自社商品と仕入れ商品で同じです"))
    # 13
    words = ["保冷", "ワンポイント", "エジプシャン", "マスターピース"] if own else ["松尾ミユキ", "ナタリーレテ"]
    sec("search", "商品を検索する", "<p>上の検索欄に入れると、すぐに結果が出ます。</p>", mk(row('<span class="m-in" style="min-width:230px">🔍 猫</span>', '<span class="m-arr">→</span>', "<span><strong>Cat</strong>・<strong>ネコ</strong>・<strong>猫</strong> の商品がまとめて出ます</span>")),
        "<h3>検索のしかた</h3>",
        '<div class="mk"><table class="m-tbl"><tr><th>入れる言葉</th><th>出る商品</th></tr>' + "".join(f"<tr><td><strong>{a}</strong></td><td>{b}</td></tr>" for a, b in [("猫", "日本語・英語、ひらがな・カタカナ・漢字をまとめて探します"), (("DR-MC-461" if own else "8mw-mm110031"), CD + "で探します"), (("猫 ポーチ" if own else "松尾ミユキ 猫"), "スペースで区切ると、<strong>両方</strong>に当てはまる商品だけになります"), ("猫 -ポーチ", "「-」を付けた言葉の商品を<strong>除きます</strong>"), ("干支", "干支の動物の商品が出ます")] + ([] if own else [("APJ", "メーカー名でも探せます")])) + "</table></div>",
        ul("結果はカテゴリごとに分かれます。順位は、そのカテゴリの中の順位です", "探すのは、<strong>選んだ期間に売れた商品</strong>です。見つからないときは「全期間」にしてみてください", "検索欄の <strong>×</strong> を押すと、元の画面に戻ります", "キーボードの <kbd>/</kbd> を押すと、検索欄に移れます"),
        "<h3>検索欄を押すと、候補が出ます</h3>", mk('<div class="m-in" style="display:block;max-width:360px;white-space:normal;padding:12px 14px"><span class="cap">よく使う検索ワード</span><div class="m-chips" style="padding:6px 0;flex-wrap:wrap">' + "".join(f"<span>{w}</span>" for w in words) + '</div><span class="cap">最近の検索</span><div class="m-chips" style="padding:6px 0 0"><span>猫</span><span>花</span></div></div>', "押すと、その言葉ですぐに検索します"),
        "" if own else note("表に出ていない言葉でも探せます", "商品名から省いた「受注生産」「オーダーメイド」などの言葉でも、検索すると出ます。"))
    # 14
    sec("sum", "まとめて合計する", "<h3>行をなぞる（パソコン）</h3>", mk(table(grp=False, sel=(0, 1, 2)) + '<div style="text-align:center;margin-top:14px"><span class="m-pill">選択中 <strong style="color:#fff">3</strong>種 ｜ 個数 <strong style="color:#fff">%s</strong> ｜ 金額 <strong style="color:#fff">%s</strong></span></div>' % (("448", "¥484,895") if own else ("391", "¥977,500")), "行を上から下へなぞると、画面の下に合計が出ます"),
        "<h3>見出しを押す</h3>", mk(f'<table class="m-tbl"><tr class="grp"><td><span class="m-pt">{head} <small>{sub}</small></span></td></tr></table>'),
        ul("その見出しの中の<strong>合計</strong>が、画面の下に出ます", "中の全商品に、最近24か月の<strong>小さなグラフ</strong>が一度に出ます。売れ方を見比べるのに便利です", "もう一度押すと閉じます"))
    if own:
        sec("stockout", "欠品情報を確認する", "<p>手帳とカレンダーの表には「欠品日」の列があります。</p>", mk(table(so=True)),
            ul("<span class=m-so>1/上</span> 1月上旬に欠品", "<span class=m-so>5/中</span> 5月中旬に欠品", "<span class=m-so>11/下</span> 11月下旬に欠品", "空欄は、欠品の登録がない商品です"))
    foot = lambda b: f'<div class="m-in" style="padding:10px 12px;gap:8px"><span class="m-btn{" w" if b else ""}">Excel</span><span class="m-btn{"" if b else " w"}">カタログPDF</span></div>'
    ck = ("カレンダー", "ステーショナリー") if own else ("APJ", "MDS")
    sec("ai", "AIで分析する", "<p>知りたいことを日本語で書くと、Claudeが販売データを調べて答えます。</p>",
        mk('<div style="background:#fff;border:1px solid #AEB9BF;border-radius:10px;padding:14px;max-width:420px">'
           '<p style="margin:0 0 8px;font-weight:700">1月始まり手帳は去年より良い？</p><p style="margin:0 0 10px;font-size:13px">答えの文章と、調べた数字の表・グラフが出ます</p>'
           '<div style="display:grid;gap:5px;margin-bottom:12px"><i style="display:block;height:9px;width:88%;background:var(--ac-fill);border-radius:2px"></i><i style="display:block;height:9px;width:61%;background:var(--ac-fill);border-radius:2px"></i><i style="display:block;height:9px;width:37%;background:var(--ac-fill);border-radius:2px"></i></div>'
           + row('<span class="m-in" style="flex:1">質問を入れる</span>', '<span class="m-btn">質問する</span>') + '</div>'),
        steps("右上の紫のボタン<strong>「AIで分析」</strong>を押します（スマホは星の印のボタン）。claude.ai のページが開きます", "<strong>「よく使う分析」</strong>を選ぶか、下の欄に質問を書いて<strong>「質問する」</strong>を押します", "初めてのときは、Claudeを使う許可を聞かれるので、許可します", "答えが出るまで数分かかることがあります。続けて質問もできます"),
        "<h3>聞けることの例</h3>", ul("今月のまとめ、伸びている商品・落ちている商品", *(["手帳の前年版との比較"] if own else ["メーカーごとの伸び方"]), "店舗ごと・価格帯ごとの特徴、新商品の立ち上がり", "これから3か月の見込み、多めに用意したい商品", "SNSのトレンドに合う商品、これからの行事に合う商品、SNSの投稿のネタ"),
        "<h3>急に伸びた商品が、ネットで話題かを調べる</h3>",
        mk('<div style="background:#fff;border:1px solid #AEB9BF;border-radius:10px;padding:14px;max-width:460px">'
           '<div style="display:flex;justify-content:space-between;gap:12px;align-items:center"><p style="margin:0;font-weight:700">商品の名前<small style="display:block;font-weight:400">ふだんなら8個くらい</small></p><b style="color:#0f7a43;font-size:18px">24個<small style="display:block;font-weight:400;font-size:12px">ふだんの3倍</small></b><span style="background:#f3effd;color:#5b34c9;border-radius:8px;padding:8px 12px;font-weight:700;white-space:nowrap">理由を調べる</span></div>'
           '<p style="margin:10px 0 0;font-size:13px;color:#5b34c9">X　Instagram　TikTok　楽天ROOM　ブログ　ニュース</p></div>'),
        steps("ページを開くと、<strong>「急に伸びた商品」</strong>にふだんより大きく増えた商品が並びます。7日間・14日間・28日間を選べます", "<strong>「理由を調べる」</strong>を押すと、X・Instagram・楽天ROOM・TikTok・ブログ・ニュースの話題を探し、売れ始めた日と合うかを見て答えます。検索には、色や柄を外した名前とカタカナ読み（「suvanto ブックカバー」「スヴァント ブックカバー」など）を使います。<strong>「まとめて調べる」</strong>なら上の5件を一度に調べます", "商品の下の<strong>X・Instagram・楽天ROOM</strong>などを押すと検索結果が開き、実際の投稿を見られます。検索する言葉はボタンで選べます", "見つからなかったときは、答えの下の<strong>「言葉を変えてもっと探す」</strong>を押すと、別の言葉でもう一度探します"),
        tip("見ていた条件を引き継ぎます", "アプリで選んでいる<strong>" + ("カテゴリ" if own else "メーカーかカテゴリ") + "・期間・店舗</strong>のまま開きます。条件は上に出て、「条件を外す」で全体に戻せます。検索しているときは、期間と店舗だけを引き継ぎます。"),
        tip("売れ方の形からも推測します", "楽天ROOMやSNSの投稿は、ネットの検索にほとんど出ません。そこで、楽天の店だけが先に伸びたか、店全体も増えていたか、色ちがいもそろって伸びたかを数えて、「楽天の中で広まった形」「店の外で話題になった形」などの手がかりを出します。"),
        tip("知っている話題を書いておけます", "「12月8日ごろ、Instagramで @アカウント名 が紹介」のように、知っていることを<strong>「知っている話題を書く」</strong>から残せます。このページを見る人みんなに見え、次からの分析とネットの検索の手がかりに使います。アカウント名を書くと、その人の楽天ROOMやYouTubeなども探します。Instagramの投稿そのものは読めないので、日付は投稿を見て書いてください。"),
        tip("「じっくり調べる」", "質問欄の下のチェックです。付けておくと、言葉や切り口を変えて何度も調べ、よく考えて答えます。急ぐときや、Claudeの利用枠を節約したいときは外してください。"),
        tip("数字は表で確かめられます", "数字はページが販売データから数えたもので、答えの下の<strong>「調べた数字」</strong>に期間と条件が出ます。理由の説明には、推測が入ることがあります。"),
        note("使う前に", "claude.ai へのログインが必要で、質問すると自分のClaudeの利用枠を使います。在庫数・広告費・アクセス数は入っていないので、聞いても分かりません。"))
    sec("excel", "Excelに書き出す", mk(row(menu(ck, False), '<span class="m-arr">→</span>', foot(0))),
        steps(f"左のメニューで、書き出したい{'カテゴリ' if own else 'メーカーやカテゴリ'}に<strong>チェック</strong>を入れます（いくつでも選べます）", "左のメニューの下にある<strong>「Excel」</strong>を押します", "ファイルがダウンロードされます"),
        "<h3>ファイルの中身</h3>", ul("カテゴリごとにシートが分かれます", "左に<strong>目録</strong>（品番順）、右に<strong>ランキング</strong>（個数順）が並びます") if own else ul("メーカー別のときはメーカーとカテゴリごと、カテゴリ別のときはカテゴリごとに、シートが分かれます", "ランキング順に並び、上位3点に色が付きます", "開いてすぐ、並べ替えと絞り込みができます"),
        note("前年の数字も入れたいとき", "「前年比較」を入れてから書き出すと、前期と前々期の数字も入ります。"))
    page = '<svg viewBox="0 0 300 200" width="300" height="200" role="img" aria-label="カタログのページのイラスト"><rect x=".5" y=".5" width="299" height="199" fill="#fff" stroke="#AEB9BF"/><path d="M14 30H286" stroke="#E85D26" stroke-width="2"/><rect x="14" y="14" width="96" height="9" rx="2" fill="#3A4248"/>' + "".join(f'<rect x="{14+i%5*26}" y="{42+i//5*50}" width="22" height="44" rx="2" fill="#F4F6F6" stroke="#DDE2E5"/><rect x="{18+i%5*26}" y="{46+i//5*50}" width="14" height="20" fill="{["#8FB996","#2F4A7D","#9AA3A8","#C8A27C","#D98E9B"][(i*2+i//5)%5]}"/><rect x="{17+i%5*26}" y="{78+i//5*50}" width="16" height="5" rx="1" fill="#F4B59A"/>' for i in range(15)) + "".join(f'<rect x="158" y="{44+i*14}" width="{128 if i%2 else 118}" height="7" rx="2" fill="#E9EDEE"/><rect x="158" y="{44+i*14}" width="9" height="7" rx="2" fill="{"#E85D26" if i<3 else "#AEB9BF"}"/>' for i in range(10)) + "</svg>"
    sheet = '<svg viewBox="0 0 300 200" width="300" height="200" role="img" aria-label="検索結果のカタログのイラスト"><rect x=".5" y=".5" width="299" height="199" fill="#fff" stroke="#AEB9BF"/><rect x="14" y="13" width="66" height="12" rx="2" fill="#3A4248"/><rect x="196" y="15" width="90" height="8" rx="2" fill="#AEB9BF"/><path d="M14 32H286" stroke="#3A4248" stroke-width="1.5"/>' + "".join(f'<rect x="{x0}" y="{y0}" width="34" height="6" rx="2" fill="#3A4248"/><path d="M{x0} {y0+10}H{x0+n*28-6}" stroke="{ac}" stroke-width="1.5"/>' + "".join(f'<rect x="{x0+i*28+3}" y="{y0+15}" width="16" height="24" fill="{["#8FB996","#2F4A7D","#9AA3A8","#C8A27C","#D98E9B"][(i*2+n)%5]}"/><rect x="{x0+i*28}" y="{y0+42}" width="22" height="2.5" fill="#DDE2E5"/><rect x="{x0+i*28}" y="{y0+42}" width="{max(2,22-i*5)}" height="2.5" fill="{ac}"/><rect x="{x0+i*28}" y="{y0+48}" width="13" height="5" rx="1" fill="#3A4248"/><rect x="{x0+i*28}" y="{y0+56}" width="20" height="3.5" rx="1" fill="#C9D0D4"/>' for i in range(n)) for x0, y0, n in ((14, 42, 4), (126, 42, 6), (14, 118, 7), (210, 118, 3))) + "</svg>"
    sec("catalog", "カタログPDFを作る", "<p>商品画像の付いたカタログを、A4横のPDFにできます。</p>", mk(row(page, "<span>画像のカードと、<br>売上ランキングの表が入ります</span>")),
        "<h3>出し方は3つ</h3>", '<div class="mk"><table class="m-tbl"><tr><th>出したいもの</th><th>押すところ</th></tr>' + f"<tr><td><strong>チェックした{'カテゴリ' if own else 'メーカー・カテゴリ'}</strong></td><td>左のメニューの下の <span class='m-btn' style='padding:2px 10px'>カタログPDF</span></td></tr><tr><td><strong>いま見ている{G}</strong></td><td>ランキングの右上の <span class='m-btn w' style='padding:2px 10px'>{'このカテゴリを' if own else ''}カタログPDF</span></td></tr><tr><td><strong>検索結果</strong></td><td>結果の右上の <span class='m-btn w' style='padding:2px 10px'>検索結果をカタログPDF</span></td></tr></table></div>",
        "<h3>検索結果のカタログ</h3>", mk(row(sheet, "<span>たくさんの商品を、<br>1枚で見渡せる並べ方です</span>")),
        ul(f"カテゴリごとに、<strong>売れた順</strong>に並びます。上の帯の <span class='m-btn w' style='padding:2px 10px'>{CD}順</span> で、{CD}の順にも変えられます", f"画像の下の<strong>色の線</strong>が長いほど、そのカテゴリの中でよく売れています", "1ページ目の上に、カテゴリごとの個数と、載っているページが出ます", "点数が少ないときは、画像が大きくなります"),
        "<h3>PDFに保存する</h3>", steps("確認の画面が出たら、右上の<strong>「PDF保存（印刷）」</strong>を押します", "送信先（プリンタ）で<strong>「PDFとして保存」</strong>を選びます", "用紙は <strong>A4</strong>、<strong>「背景のグラフィック」はオン</strong>にして保存します"),
        ul("画像を読み込んでいる間は、ボタンを押せません（画像が抜けないようにするためです）", f"カテゴリ{'' if own else 'やメーカー'}のカタログは、{CD}順に並びます。左上の数字は、その見出しの中の順位です", "期間と店舗は、画面で選んでいるものが使われます"))
    if own:
        sec("alias", "検索の言い換えを登録する", "<p>「この言葉でも出てほしい」という組み合わせを、自分で足せます。</p>", mk(row('<span class="tag">検索語</span>', '<span class="m-in">フェルメール</span>', '<span class="tag">一致語</span>', '<span class="m-in">Vermeer</span>', '<span class="m-btn">追加</span>')),
            steps("右上の<strong>「設定」</strong>を押します", "<strong>検索語</strong>と<strong>一致語</strong>を入れます", "<strong>「追加」</strong>を押します"), "<p>この例では、「フェルメール」で検索すると「Vermeer」の商品も出るようになります。登録した端末だけで使えます。</p>")
    else:
        sec("upload", "販売データを追加する", mk('<div style="border:2px dashed #AEB9BF;border-radius:10px;background:#fff;padding:22px;text-align:center"><strong>ここにファイルを入れる</strong><br><span class="cap">.xlsx ／ .csv</span></div>'),
            steps("右上の<strong>「データ更新」</strong>を押します（スマホは ☰ の中）", "ファイルを入れます", "件数が出たら完了です。ランキングにすぐ反映されます"),
            "<h3>ファイルに必要な列（1行目の見出し）</h3>", mk(row(*[f'<span class="m-in" style="padding:2px 9px">{c}</span>' for c in "店舗 出荷日 商品名 項目・選択肢 商品番号 税抜単価 数量 小計（税抜） メーカー 掛け率".split()])),
            tip("おすすめは .xlsx です", ".csv は文字化けすることがあります。"),
            note("追加したデータは、その端末だけのものです", "ほかの人の画面や、ほかの端末には出ません。"))
    # phone
    hd = '<div class="bar%s">%s</div>'
    cards = "".join(f'<div class="card"><b>{i+1}</b>{im(k, 40)}<span>{nm.replace("松尾ミユキ ", "")}<s>{code if own else pr}</s></span><em>{q}個</em></div>' for i, (k, code, nm, pr, q, *_) in enumerate(rows))
    p1 = f'<div>{hd % ("", "☰<u></u>")}<div class="m-chips"><span class="on">個数▼</span><span>金額</span><span>{"上代" if own else "単価"}</span></div>{cards}</div><p>1件ずつカードで出ます</p>'
    p2 = f'<div style="background:#8b9499">{hd % ("", "☰<u></u>")}<div style="width:140px;flex:1;background:#fff;padding:8px 6px">' + "".join(f'<div class="m-sbi" style="padding:5px 4px;gap:5px"><i style="width:11px;height:11px"></i><b>{a}</b></div>' for a, _, _, c in side if "l1" not in c) + "</div></div><p>☰ で左のメニュー</p>"
    p3 = f'<div>{cards}{hd % (" b", "<u></u>☰")}</div><p>帯を下に移せます</p>'
    sec("mobile", "スマホで使う", mk(f'<div class="m-phs"><div class="m-ph">{p1}</div><div class="m-ph">{p2}</div><div class="m-ph">{p3}</div></div>'),
        ul("<strong>縦に持つとカード、横に持つと表</strong>で出ます", "並べ替えは、一覧の上のボタン（個数・金額など）で行います", "日付・前年比較・ヒートマップは、店舗の右にある <strong>三本線のボタン</strong>を押すと出ます", "左のメニューは、<strong>☰</strong> か、画面の端から内側へなぞると開きます。外側を押すと閉じます", f"使い方と{'設定' if own else 'データ更新'}は、左のメニューのいちばん下にあります", "右上のボタンを押すと、上の帯が<strong>画面の下</strong>に移ります。片手で使うときに便利です"),
        "<h3>最新の状態にする</h3>", mk(row('<span class="m-in" style="border-radius:99px">↓ 引っ張って更新</span>', '<span class="m-arr">→</span>', '<span class="m-in" style="border-radius:99px">そのまま… あと0.5秒</span>', '<span class="m-arr">→</span>', '<span class="m-in" style="border-radius:99px;border-color:var(--ac);background:var(--ac-soft)">↑ 離して更新</span>')),
        steps("いちばん上までスクロールします", "画面を下に引っ張って、そのまま待ちます", "「離して更新」に変わったら、指を離します"),
        "<p>画像やグラフの上から引っ張ったときと、オフラインのときは動きません。</p>",
        "<h3>ホーム画面に追加する</h3>", ul("<strong>iPhone（Safari）</strong>：共有ボタン → 「ホーム画面に追加」", "<strong>Android（Chrome）</strong>：右上の ⋮ → 「ホーム画面に追加」"), "<p>ホーム画面から開くと、画面いっぱいに使えます。</p>")
    qa = [("数字が少ない・商品が出ない", "「絞り込み中」の帯が出ていないか見てください。「1年・すべての店舗に戻す」を押すと元に戻ります。"),
          ("検索しても商品が出てこない", "選んだ期間に売れた商品だけが出ます。「全期間」にしてみてください。"),
          (f"{P}が「-」になる", "比べる前年版や、1年前の販売がない商品です。" if own else "1年前の同じ期間に売れていない商品です。前々期にも売れていない商品は「NEW」と出ます。"),
          ("画像が出ない商品がある", "まだ画像が登録されていない商品です。"),
          ("ほかの端末と表示が違う", "並び順や、表／画像などの選び方は、端末ごとに覚えています。ブラウザで開いたときと、ホーム画面から開いたときも別々です。")]
    t = "自社商品" if own else "仕入れ商品"
    col = "" if own else "--ac:#2B6CB0;--ac-fill:#2B6CB0;--ac-ink:#1F5590;--ac-soft:#F0F6FC;--ac-mid:#9CC0E4"
    card = lambda i, b, h, body: f'<div class="section" id="{i}">\n<div class="section-hdr"><div class="step-badge">{b}</div><h2>{h}</h2></div>\n{body}\n</div>'
    out = f'''<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>使い方｜EC事業部 販売データ（{t}）</title>
<!-- このファイルは ranking-ui/build-manual.py が作る。直接直さず、そちらを直して作り直す -->
<link rel="stylesheet" href="../fonts/hanken-grotesk.css">
<link rel="stylesheet" href="../ranking-ui/manual.css?v={CSS_V}">
{f"<style>:root{{{col}}}</style>" if col else ""}
</head>
<body>
<header class="hdr"><b>使い方　EC事業部 販売データ（{t}）</b><a href="index.html">アプリを開く</a></header>
<div class="wrap">
<div class="section intro"><p style="margin:0">{"自社商品の販売数と金額を、カテゴリ別・商品別に見るアプリです。" if own else "仕入れ商品の販売数と金額を、メーカー別・カテゴリ別に見るアプリです。"}イラストの中の数字は例です。</p></div>
<nav class="toc"><h2>目次</h2><ol>{"".join(f'<li><a href="#{i}">{h}</a></li>' for i, h, _ in S)}<li><a href="#faq">よくある質問</a></li></ol></nav>
''' + "\n".join(card(i, k + 1, h, b) for k, (i, h, b) in enumerate(S)) + "\n" + card("faq", "Q", "よくある質問", "\n".join(f"<h3>{q}</h3><p>{a}</p>" for q, a in qa)) + '\n<footer>EL COMMUN EC事業部</footer>\n</div>\n</body>\n</html>\n'
    p = ROOT / ("ranking" if own else "supplier-ranking") / "manual.html"
    p.write_text(out, encoding="utf-8")
    print(p.relative_to(ROOT), len(out))


build(True)
build(False)
