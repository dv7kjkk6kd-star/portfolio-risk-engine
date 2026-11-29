"""
Portfolio Risk Engine for a CZK-based multi-asset portfolio.

Measures how much a 1,000,000 CZK portfolio could lose:
  * Value-at-Risk (VaR) and Expected Shortfall (ES) at 95% / 99%, 1-day and 10-day,
    using four methods: historical simulation, parametric (normal),
    Monte Carlo (multivariate normal) and Monte Carlo (multivariate Student-t, fat tails)
  * Risk decomposition: component VaR and each position's share of risk
  * VaR backtest: rolling 250-day 99% VaR, Kupiec POF and Christoffersen independence tests
  * Stress tests: replayed historical episodes and hypothetical shocks
  * 1-year Monte Carlo distribution of portfolio value

Usage:
    python portfolio_risk.py                 # uses data/ceny.csv (bundled snapshot)
    python portfolio_risk.py --source yahoo  # downloads fresh prices with yfinance

Educational project, not investment advice.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import stats

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "outputs"
SEED = 42
PORTFOLIO_VALUE = 1_000_000  # CZK

# ticker -> (display name, weight, currency)
PORTFOLIO = {
    "SPY": ("US equities (S&P 500 ETF)", 0.35, "USD"),
    "VGK": ("European equities (FTSE Europe ETF)", 0.15, "USD"),
    "CEZ": ("CEZ (Prague)", 0.10, "CZK"),
    "KOMB": ("Komercni banka (Prague)", 0.10, "CZK"),
    "AGG": ("US aggregate bonds ETF", 0.20, "USD"),
    "GLD": ("Gold ETF", 0.10, "USD"),
}
YAHOO = {"SPY": "SPY", "VGK": "VGK", "AGG": "AGG", "GLD": "GLD",
         "CEZ": "CEZ.PR", "KOMB": "KOMB.PR", "USDCZK": "CZK=X"}


# ----------------------------------------------------------------------------- data
def parse_chart(res: dict) -> pd.Series:
    """Daily (dividend-adjusted where available) close from Yahoo's chart JSON result."""
    ind = res["indicators"]
    close = ind["adjclose"][0]["adjclose"] if ind.get("adjclose") else ind["quote"][0]["close"]
    idx = pd.to_datetime(res["timestamp"], unit="s").normalize()
    return pd.Series(close, index=idx, dtype=float).groupby(level=0).last()


def fetch_chart(symbol: str) -> pd.Series:
    """Download 6 years of daily prices from Yahoo's chart API with the standard library.

    Fallback for when yfinance's own HTTP client fails (e.g. its DNS resolver on macOS)."""
    import ssl
    import urllib.request

    try:
        import certifi  # python.org builds on macOS ship without CA certificates
        ctx = ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        ctx = ssl.create_default_context()
    url = (f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol}"
           "?range=6y&interval=1d&events=div,splits")
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30, context=ctx) as r:
        return parse_chart(json.load(r)["chart"]["result"][0])


def load_prices(source: str) -> pd.DataFrame:
    """Daily dividend-adjusted prices in local currency plus the USD/CZK rate."""
    if source == "yahoo":
        import yfinance as yf

        raw = yf.download(list(YAHOO.values()), period="6y", auto_adjust=True,
                          progress=False)["Close"]
        if raw.dropna(how="all").empty:
            print("yfinance returned no data, downloading directly from Yahoo's chart API")
            raw = pd.concat({v: fetch_chart(v) for v in YAHOO.values()}, axis=1)
        prices = raw.rename(columns={v: k for k, v in YAHOO.items()})
        prices = prices.dropna(subset=["SPY"]).ffill().dropna()
        if prices.empty:
            raise SystemExit("No price data from Yahoo; run without --source to use data/ceny.csv")
    else:
        prices = pd.read_csv(ROOT / "data" / "ceny.csv", parse_dates=["date"],
                             index_col="date")
    return prices


def to_czk_returns(prices: pd.DataFrame) -> pd.DataFrame:
    """Convert USD assets to CZK and compute simple daily returns."""
    czk = pd.DataFrame(index=prices.index)
    for tk, (_, _, ccy) in PORTFOLIO.items():
        czk[tk] = prices[tk] * prices["USDCZK"] if ccy == "USD" else prices[tk]
    return czk.pct_change().dropna()


# ----------------------------------------------------------------------------- risk measures
def var_es_from_pnl(pnl: np.ndarray, alpha: float) -> tuple[float, float]:
    """VaR and ES (positive numbers = losses) from a P&L sample."""
    q = np.quantile(pnl, 1 - alpha)
    return -q, -pnl[pnl <= q].mean()


def historical(port_ret: pd.Series, alpha: float, h: int) -> tuple[float, float]:
    r = port_ret.values
    if h > 1:  # overlapping h-day compounded returns
        r = (1 + port_ret).rolling(h).apply(np.prod, raw=True).dropna().values - 1
    return var_es_from_pnl(r * PORTFOLIO_VALUE, alpha)


def parametric(mu: np.ndarray, cov: np.ndarray, w: np.ndarray, alpha: float, h: int):
    m, s = w @ mu * h, np.sqrt(w @ cov @ w * h)
    z = stats.norm.ppf(alpha)
    var = (-m + z * s) * PORTFOLIO_VALUE
    es = (-m + s * stats.norm.pdf(z) / (1 - alpha)) * PORTFOLIO_VALUE
    return var, es


def simulate_returns(mu, cov, n, h, rng, dist="normal", nu=None):
    """Simulate h-day compounded asset returns (n x assets)."""
    L = np.linalg.cholesky(cov)
    total = np.ones((n, len(mu)))
    for _ in range(h):
        z = rng.standard_normal((n, len(mu)))
        if dist == "t":
            # multivariate t scaled to have covariance `cov`
            w_chi = rng.chisquare(nu, size=(n, 1))
            z = z * np.sqrt((nu - 2) / w_chi)
        total *= 1 + mu + z @ L.T
    return total - 1


def fit_t_dof(port_ret: pd.Series) -> float:
    nu, _, _ = stats.t.fit(port_ret.values)
    return float(np.clip(nu, 2.5, 30))


def component_var(cov, w, alpha):
    """Euler allocation of parametric VaR to positions (sums to total VaR)."""
    sigma_p = np.sqrt(w @ cov @ w)
    z = stats.norm.ppf(alpha)
    marginal = z * (cov @ w) / sigma_p
    comp = w * marginal * PORTFOLIO_VALUE
    return comp, comp / comp.sum()


# ----------------------------------------------------------------------------- backtest
def kupiec_pof(exceptions: int, n: int, p: float) -> float:
    """p-value of Kupiec's proportion-of-failures test."""
    x = exceptions
    if x == 0:
        lr = -2 * n * np.log(1 - p)
    else:
        phat = x / n
        lr = -2 * ((n - x) * np.log(1 - p) + x * np.log(p)
                   - (n - x) * np.log(1 - phat) - x * np.log(phat))
    return float(1 - stats.chi2.cdf(lr, 1))


def christoffersen_ind(hits: np.ndarray) -> float:
    """p-value of Christoffersen's independence test (do exceptions cluster?)."""
    h0, h1 = hits[:-1], hits[1:]
    n00 = np.sum((h0 == 0) & (h1 == 0)); n01 = np.sum((h0 == 0) & (h1 == 1))
    n10 = np.sum((h0 == 1) & (h1 == 0)); n11 = np.sum((h0 == 1) & (h1 == 1))
    if n01 + n11 == 0:
        return 1.0
    p01 = n01 / max(n00 + n01, 1); p11 = n11 / max(n10 + n11, 1)
    p = (n01 + n11) / (n00 + n01 + n10 + n11)

    def ll(a, b, pr):
        return a * np.log(max(1 - pr, 1e-12)) + b * np.log(max(pr, 1e-12))

    lr = -2 * (ll(n00 + n10, n01 + n11, p) - ll(n00, n01, p01) - ll(n10, n11, p11))
    return float(1 - stats.chi2.cdf(lr, 1))


def backtest(port_ret: pd.Series, window=250, alpha=0.99):
    """Rolling one-day-ahead VaR forecasts vs realised P&L."""
    r = port_ret.values
    rows = []
    for t in range(window, len(r)):
        hist = r[t - window:t]
        v_hist = -np.quantile(hist, 1 - alpha)
        v_norm = -(hist.mean() - stats.norm.ppf(alpha) * hist.std(ddof=1))
        rows.append((port_ret.index[t], r[t], v_hist, v_norm))
    bt = pd.DataFrame(rows, columns=["date", "ret", "var_hist", "var_norm"]).set_index("date")
    res = {}
    for m in ["var_hist", "var_norm"]:
        hits = (bt["ret"] < -bt[m]).astype(int).values
        n, x = len(hits), int(hits.sum())
        res[m] = {
            "days": n, "exceptions": x, "expected": round(n * (1 - alpha), 1),
            "kupiec_p": round(kupiec_pof(x, n, 1 - alpha), 3),
            "christoffersen_p": round(christoffersen_ind(hits), 3),
            # Basel traffic light scaled to the last 250 days
            "last250_exceptions": int(hits[-250:].sum()),
        }
    return bt, res


def basel_zone(x250: int) -> str:
    return "green" if x250 <= 4 else ("yellow" if x250 <= 9 else "red")


# ----------------------------------------------------------------------------- stress tests
HYPOTHETICAL = {
    # local-currency shocks per asset + USD/CZK move (applies to USD assets)
    "Equity crash (-30%), CZK weakens 5%":
        {"SPY": -.30, "VGK": -.30, "CEZ": -.25, "KOMB": -.30, "AGG": .03, "GLD": .05, "USDCZK": .05},
    "Koruna strengthens 10% vs USD":
        {"SPY": 0, "VGK": 0, "CEZ": 0, "KOMB": 0, "AGG": 0, "GLD": 0, "USDCZK": -.10},
    "Rates +200 bp":
        {"SPY": -.10, "VGK": -.10, "CEZ": -.05, "KOMB": .02, "AGG": -.12, "GLD": -.05, "USDCZK": 0},
    "Stagflation":
        {"SPY": -.15, "VGK": -.18, "CEZ": -.05, "KOMB": -.10, "AGG": -.08, "GLD": .15, "USDCZK": .03},
}


def stress_tests(prices: pd.DataFrame, czk_ret: pd.DataFrame, w: np.ndarray):
    out = []
    # historical episodes replayed on today's weights
    episodes = {
        "2022 inflation & rate hikes (3 Jan - 12 Oct 2022)": ("2022-01-03", "2022-10-12"),
        "April 2025 tariff shock (2 - 8 Apr 2025)": ("2025-04-02", "2025-04-08"),
    }
    for name, (a, b) in episodes.items():
        sub = czk_ret.loc[a:b].iloc[1:] if a in czk_ret.index else czk_ret.loc[a:b]
        asset_ret = (1 + sub).prod() - 1
        pnl = float(asset_ret.values @ w * PORTFOLIO_VALUE)
        out.append({"scenario": name, "type": "historical", "pnl": pnl})
    worst_day = (czk_ret @ w).idxmin()
    out.append({"scenario": f"Worst day in sample ({worst_day.date()})", "type": "historical",
                "pnl": float(czk_ret.loc[worst_day].values @ w * PORTFOLIO_VALUE)})
    for name, s in HYPOTHETICAL.items():
        shock = []
        for tk, (_, _, ccy) in PORTFOLIO.items():
            loc = s[tk]
            shock.append((1 + loc) * (1 + s["USDCZK"]) - 1 if ccy == "USD" else loc)
        out.append({"scenario": name, "type": "hypothetical",
                    "pnl": float(np.array(shock) @ w * PORTFOLIO_VALUE)})
    return pd.DataFrame(out)


# ----------------------------------------------------------------------------- charts
COL = {"ink": "#1f2937", "muted": "#6b7280", "a": "#2563eb", "b": "#dc2626",
       "c": "#059669", "d": "#d97706", "grid": "#e5e7eb"}


def style(ax, title):
    ax.set_title(title, loc="left", fontsize=12, color=COL["ink"], fontweight="bold")
    ax.grid(True, color=COL["grid"], lw=0.8)
    ax.spines[["top", "right"]].set_visible(False)
    ax.tick_params(colors=COL["muted"])


def make_charts(port_ret, czk_ret, w, results, bt, comp_share, mc_1y, names):
    OUT.mkdir(exist_ok=True)
    # 1 value & drawdown
    v = PORTFOLIO_VALUE * (1 + port_ret).cumprod()
    dd = v / v.cummax() - 1
    fig, (a1, a2) = plt.subplots(2, 1, figsize=(10, 6), sharex=True,
                                 gridspec_kw={"height_ratios": [2, 1]})
    a1.plot(v.index, v / 1e6, color=COL["a"], lw=1.4)
    style(a1, "Hodnota portfolia (mil. Kč, start 1,0)")
    a2.fill_between(dd.index, dd * 100, 0, color=COL["b"], alpha=0.35, lw=0)
    style(a2, "Propad od maxima (%)")
    fig.tight_layout(); fig.savefig(OUT / "01_value_drawdown.png", dpi=150); plt.close(fig)

    # 2 distribution with VaR lines
    pnl = port_ret.values * PORTFOLIO_VALUE
    fig, ax = plt.subplots(figsize=(10, 4.5))
    ax.hist(pnl / 1000, bins=120, color=COL["a"], alpha=0.55, density=True)
    for key, c, lab in [("hist_95_1d", COL["d"], "Historický VaR 95 %"),
                        ("hist_99_1d", COL["b"], "Historický VaR 99 %"),
                        ("mc_t_99_1d", COL["ink"], "Monte Carlo Student-t VaR 99 %")]:
        ax.axvline(-results[key]["VaR"] / 1000, color=c, lw=1.8, ls="--", label=lab)
    style(ax, "Rozdělení denního zisku a ztráty (tis. Kč)")
    ax.legend(frameon=False)
    fig.tight_layout(); fig.savefig(OUT / "02_pnl_distribution.png", dpi=150); plt.close(fig)

    # 3 correlation heatmap
    corr = czk_ret.corr()
    fig, ax = plt.subplots(figsize=(6.5, 5.5))
    im = ax.imshow(corr, cmap="RdBu_r", vmin=-1, vmax=1)
    ax.set_xticks(range(len(corr))); ax.set_xticklabels(corr.columns)
    ax.set_yticks(range(len(corr))); ax.set_yticklabels(corr.columns)
    for i in range(len(corr)):
        for j in range(len(corr)):
            ax.text(j, i, f"{corr.iloc[i, j]:.2f}", ha="center", va="center", fontsize=9,
                    color="white" if abs(corr.iloc[i, j]) > .6 else COL["ink"])
    ax.set_title("Korelace denních výnosů (v Kč)", loc="left", fontweight="bold")
    fig.colorbar(im, ax=ax, shrink=0.8)
    fig.tight_layout(); fig.savefig(OUT / "03_correlation.png", dpi=150); plt.close(fig)

    # 4 weight vs risk share
    fig, ax = plt.subplots(figsize=(10, 4.2))
    x = np.arange(len(w))
    ax.bar(x - 0.2, w * 100, 0.4, color=COL["muted"], label="Váha v kapitálu (%)")
    ax.bar(x + 0.2, comp_share * 100, 0.4, color=COL["b"], label="Podíl na VaR 99 % (%)")
    ax.set_xticks(x); ax.set_xticklabels(names)
    style(ax, "Váha v kapitálu vs. podíl na riziku")
    ax.legend(frameon=False)
    fig.tight_layout(); fig.savefig(OUT / "04_risk_contribution.png", dpi=150); plt.close(fig)

    # 5 backtest
    fig, ax = plt.subplots(figsize=(10, 4.5))
    ax.plot(bt.index, bt["ret"] * 100, color=COL["muted"], lw=0.6, label="Denní výnos")
    ax.plot(bt.index, -bt["var_hist"] * 100, color=COL["b"], lw=1.4, label="−VaR 99 % (historický, 250 dní)")
    hits = bt["ret"] < -bt["var_hist"]
    ax.scatter(bt.index[hits], bt["ret"][hits] * 100, color=COL["b"], s=22, zorder=3,
               label=f"Překročení ({int(hits.sum())})")
    style(ax, "Backtest VaR: předpověď vs. skutečný denní výnos (%)")
    ax.legend(frameon=False, loc="lower left")
    fig.tight_layout(); fig.savefig(OUT / "05_backtest.png", dpi=150); plt.close(fig)

    # 6 one-year Monte Carlo
    end_val = PORTFOLIO_VALUE * (1 + mc_1y)
    fig, ax = plt.subplots(figsize=(10, 4.2))
    ax.hist(end_val / 1e6, bins=120, color=COL["c"], alpha=0.6, density=True)
    for q, c in [(0.05, COL["b"]), (0.5, COL["ink"]), (0.95, COL["c"])]:
        ax.axvline(np.quantile(end_val, q) / 1e6, color=c, ls="--", lw=1.6,
                   label=f"{int(q*100)}. percentil: "
                         + f"{np.quantile(end_val, q)/1e6:.2f} mil.".replace(".", ",", 1))
    style(ax, "Hodnota portfolia za 1 rok, Monte Carlo Student-t (mil. Kč)")
    ax.legend(frameon=False)
    fig.tight_layout(); fig.savefig(OUT / "06_mc_one_year.png", dpi=150); plt.close(fig)


# ----------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", choices=["csv", "yahoo"], default="csv")
    ap.add_argument("--sims", type=int, default=100_000)
    args = ap.parse_args()
    rng = np.random.default_rng(SEED)

    prices = load_prices(args.source)
    czk_ret = to_czk_returns(prices)
    tickers = list(PORTFOLIO)
    w = np.array([PORTFOLIO[t][1] for t in tickers])
    assert abs(w.sum() - 1) < 1e-9
    port_ret = czk_ret[tickers] @ w

    mu, cov = czk_ret.mean().values, czk_ret.cov().values
    nu = fit_t_dof(port_ret)

    results = {}
    for h in (1, 10):
        n = args.sims if h == 1 else args.sims // 5
        sim_n = simulate_returns(mu, cov, n, h, rng) @ w * PORTFOLIO_VALUE
        sim_t = simulate_returns(mu, cov, n, h, rng, "t", nu) @ w * PORTFOLIO_VALUE
        for a in (0.95, 0.99):
            tag = f"{int(a*100)}_{h}d"
            for name, (v, e) in {
                "hist": historical(port_ret, a, h),
                "param": parametric(mu, cov, w, a, h),
                "mc_norm": var_es_from_pnl(sim_n, a),
                "mc_t": var_es_from_pnl(sim_t, a),
            }.items():
                results[f"{name}_{tag}"] = {"VaR": round(float(v)), "ES": round(float(e))}

    comp, share = component_var(cov, w, 0.99)
    bt, bt_res = backtest(port_ret)
    stress = stress_tests(prices, czk_ret, w)
    mc_1y = simulate_returns(mu, cov, 20_000, 252, rng, "t", nu) @ w

    v = (1 + port_ret).cumprod()
    summary = {
        "period": [str(port_ret.index[0].date()), str(port_ret.index[-1].date())],
        "observations": int(len(port_ret)),
        "portfolio_value_czk": PORTFOLIO_VALUE,
        "weights": {t: PORTFOLIO[t][1] for t in tickers},
        "annual_return": round(float(v.iloc[-1] ** (252 / len(port_ret)) - 1), 4),
        "annual_volatility": round(float(port_ret.std() * np.sqrt(252)), 4),
        "max_drawdown": round(float((v / v.cummax() - 1).min()), 4),
        "student_t_dof": round(nu, 2),
        "asset_annual_vol": {t: round(float(czk_ret[t].std() * np.sqrt(252)), 4) for t in tickers},
        "var_es": results,
        "component_var_99": {t: {"czk": round(float(c)), "share": round(float(s), 4)}
                             for t, c, s in zip(tickers, comp, share)},
        "backtest_99": {k: {**v_, "basel_zone_last250": basel_zone(v_["last250_exceptions"])}
                        for k, v_ in bt_res.items()},
        "stress_tests": [{"scenario": r.scenario, "type": r.type, "pnl_czk": round(r.pnl),
                          "pnl_pct": round(r.pnl / PORTFOLIO_VALUE, 4)}
                         for r in stress.itertuples()],
        "mc_one_year_value_quantiles": {
            str(q): round(float(np.quantile(PORTFOLIO_VALUE * (1 + mc_1y), q)))
            for q in (0.01, 0.05, 0.5, 0.95)},
        "mc_one_year_prob_loss": round(float((mc_1y < 0).mean()), 4),
    }
    OUT.mkdir(exist_ok=True)
    (OUT / "results.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False))
    make_charts(port_ret, czk_ret[tickers], w, results, bt, share, mc_1y, tickers)

    # console report
    print(f"Period {summary['period'][0]} .. {summary['period'][1]}  ({summary['observations']} days)")
    print(f"Annual return {summary['annual_return']:.1%}, vol {summary['annual_volatility']:.1%}, "
          f"max drawdown {summary['max_drawdown']:.1%}, t dof {nu:.1f}")
    tab = pd.DataFrame({k: v_ for k, v_ in results.items()}).T
    print(tab.to_string())
    print(pd.DataFrame(summary["component_var_99"]).T.to_string())
    print(json.dumps(summary["backtest_99"], indent=1))
    print(stress.to_string())
    print(summary["mc_one_year_value_quantiles"], "P(loss)", summary["mc_one_year_prob_loss"])


if __name__ == "__main__":
    main()
