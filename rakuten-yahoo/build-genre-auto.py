#!/usr/bin/env python3
"""楽天ジャンル一覧（ジャンルID,パス名）とYahooカテゴリ一覧（id,name,path_name,relation）から、
対応表に無い楽天ジャンルIDを自動で Yahoo product-category に推定する genre-auto.js を作る。
使い方: python3 build-genre-auto.py <楽天ジャンル一覧.csv> <Yahooカテゴリ一覧.csv>
（要 numpy / scikit-learn。推定は名前の近さ＝2文字の一致率。正解率は約5割）"""
import csv, json, re, sys, unicodedata
import numpy as np
from sklearn.feature_extraction.text import CountVectorizer

def read(p):
    b = open(p, 'rb').read()
    for enc in ('utf-8-sig', 'cp932'):
        try:
            return list(csv.reader(b.decode(enc).splitlines()))
        except UnicodeDecodeError:
            pass
    raise SystemExit('文字コードが読めません: ' + p)

def norm(s):
    s = unicodedata.normalize('NFKC', s)
    s = re.sub(r'[ぁ-ゖ]', lambda m: chr(ord(m.group()) + 0x60), s).lower()
    return re.sub(r'[\s、，,・･/／()（）\-ー_]', '', s)

R = [(r[0].strip(), [t.strip() for t in r[1].split('>')]) for r in read(sys.argv[1])[1:] if len(r) > 1 and r[0].strip()]
Y = [(r[0].strip(), r[1], [p.strip() for p in (r[2] or r[1]).split(' > ')]) for r in read(sys.argv[2])[1:] if len(r) > 2 and r[0].strip()]
cv = CountVectorizer(analyzer=lambda s: [s[i:i + 2] for i in range(max(1, len(s) - 1))], binary=True)
cv.fit([norm(x) for _, p in R for x in (p[-1], ' '.join(p))] + [norm(x) for _, n, p in Y for x in (p[-1], n, ' '.join(p))])
mat = lambda L: cv.transform([norm(x) for x in L]).astype(np.float32).tocsr()
rl, rf = mat([p[-1] for _, p in R]), mat([' '.join(p) for _, p in R])
yl, yn, yf = mat([p[-1] for _, _, p in Y]), mat([n for _, n, _ in Y]), mat([' '.join(p) for _, _, p in Y])

def dice(A, B):
    inter = (A @ B.T).toarray()
    na = np.asarray(A.sum(1)).ravel()[:, None]; nb = np.asarray(B.sum(1)).ravel()[None, :]
    return 2 * inter / np.maximum(1, na + nb)

out = {}
for s in range(0, len(R), 500):
    sl = slice(s, s + 500)
    sc = 0.65 * np.maximum(dice(rl[sl], yl), dice(rl[sl], yn)) + 0.35 * dice(rf[sl], yf)
    for i, b in enumerate(sc.argmax(1)):
        out[R[s + i][0]] = Y[b][0]
open('genre-auto.js', 'w', encoding='utf-8').write('/* 自動生成（build-genre-auto.py）：楽天ジャンルID → Yahoo product-category の推定（対応表に無いときだけ使う） */\nconst GENRE_AUTO=' + json.dumps(out, separators=(',', ':')) + ';\n')
print(len(out), 'ジャンルを推定')
