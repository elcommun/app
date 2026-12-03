#!/usr/bin/env python3
"""ranking/data.js の商品マスタから、ラベル印刷アプリ用の「品番 → [商品名, 価格]」スナップショットを作る。

  python3 label-print/build-products.py

- 出力: label-print/products.js（window.LABEL_PRODUCTS = {"品番": ["商品名", 価格], ...}）
- ranking の販売データを更新しても自動では反映されない。更新したいときに再実行し、
  index.html の <script src="products.js?v=N"> の ?v=N と APP_VERSION を上げる
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
s = (ROOT / "ranking" / "data.js").read_text(encoding="utf-8")
i = s.index('"products":') + len('"products":')
products, _ = json.JSONDecoder().raw_decode(s[i:])
out = {code: [v[0], v[1]] for code, v in sorted(products.items())}
(ROOT / "label-print" / "products.js").write_text(
    "window.LABEL_PRODUCTS=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n",
    encoding="utf-8")
print(f"{len(out)} 件 → label-print/products.js")
