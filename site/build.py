"""Build the GitHub Pages site (index.html, nemovitosti/index.html, skilly/index.html)
from site/*.src.html, the shared CSS/JS (taken from fin-agent) and the models' results.

    python site/build.py      # run after portfolio_risk.py / nemovitosti/kalkulacka.py
"""
import json
import re
import sys
from pathlib import Path

import numpy as np

SRC = Path(__file__).resolve().parent
ROOT = SRC.parent
sys.path.insert(0, str(ROOT))
import portfolio_risk as pr  # noqa: E402

FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
         '<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">')
# (source, output, nav label, number); output path decides the link prefix
PAGES = [("skilly.src.html", "skilly/index.html", "Finanční skilly", "1"),
         ("risk.src.html", "index.html", "Riziko portfolia", "2"),
         ("byt.src.html", "nemovitosti/index.html", "Investiční byt", "3")]


def topbar(cur: str) -> str:
    up = "../" * cur.count("/")
    href = lambda out: up + out.replace("index.html", "")  # noqa: E731
    links = "".join(f'<a href="{href(o) or "./"}"{" aria-current=page" if o == cur else ""}><b>{n}</b>{t}</a>'
                    for _, o, t, n in PAGES)
    return (f'<header class="topbar"><a class="brand" href="{href("index.html") or "./"}" aria-label="Finance projekty – úvod">'
            f'<span class="brand-bot"></span>finance projekty</a><nav class="nav" aria-label="Projekty">{links}</nav></header>')


def risk_data() -> dict:
    prices = pr.load_prices("csv")
    czk = pr.to_czk_returns(prices)
    tk = list(pr.PORTFOLIO)
    w = np.array([pr.PORTFOLIO[t][1] for t in tk])
    port = czk[tk] @ w
    v = pr.PORTFOLIO_VALUE * (1 + port).cumprod()
    dd = v / v.cummax() - 1
    wk_v, wk_dd = v.resample("W").last(), dd.resample("W").min()  # weekly, keeps the worst drawdown
    bt, _ = pr.backtest(port)
    return {
        "res": json.loads((ROOT / "outputs" / "results.json").read_text()),
        "val": {"d": [d.strftime("%Y-%m-%d") for d in wk_v.index], "v": wk_v.round(0).tolist(),
                "dd": (wk_dd * 100).round(2).tolist()},
        "bt": {"d": [d.strftime("%Y-%m-%d") for d in bt.index], "r": (bt["ret"] * 100).round(3).tolist(),
               "vh": (bt["var_hist"] * 100).round(3).tolist(), "vn": (bt["var_norm"] * 100).round(3).tolist()},
        "corr": czk[tk].corr().round(2).values.tolist(), "tk": tk,
    }


def main():
    css, js = (SRC / "common.css").read_text(), (SRC / "common.js").read_text()
    data = {"risk.src.html": risk_data(),
            "byt.src.html": json.loads((ROOT / "nemovitosti" / "outputs" / "results.json").read_text()),
            "skilly.src.html": {}}
    for src, out, _, _ in PAGES:
        h = (SRC / src).read_text()
        h = re.sub(r"<!--@HEAD:(.*?)@-->", lambda m: (
            '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f"<title>{m.group(1)}</title>{FONTS}<style>{css}"), h)
        h = h.replace("<!--@TOPBAR@-->", topbar(out))
        h = h.replace("/*@JS@*/", js + "\n$$('.brand-bot').forEach(n=>n.innerHTML=robotSVG());\n")
        h = h.replace("/*@DATA@*/", json.dumps(data[src], ensure_ascii=False).replace("</", "<\\/"))
        assert "@-->" not in h and "/*@" not in h, f"unreplaced marker in {src}"
        dest = ROOT / out
        dest.parent.mkdir(exist_ok=True)
        dest.write_text(h)
        print("built", out, len(h))


if __name__ == "__main__":
    main()
