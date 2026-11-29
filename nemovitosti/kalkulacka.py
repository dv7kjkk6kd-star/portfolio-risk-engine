"""
Buy-to-let apartment calculator for the Czech Republic.

Does one specific rental apartment pay off on today's numbers?
  * gross / net yield, cash-on-cash, monthly cash flow, DSCR
  * IRR and NPV over the horizon, with a mortgage vs. all cash (leverage effect)
  * Czech rental income tax (section 9 of the Income Tax Act): actual expenses with
    depreciation vs. the 30 % flat-rate allowance; 10-year time test on the sale
  * stress tests: rate +2 pp after refixing, rent -10 %, 3 empty months, price -15 %
  * the same cash invested in an S&P 500 ETF in CZK (data/ceny.csv), after Czech tax
  * pre-purchase checklist (Martin Vohralik's criteria): what is still unverified
  * charts: equity and cash flow over time, IRR sensitivity to price and rent

Usage:
    python kalkulacka.py              # reads byt.yaml next to this file
    python kalkulacka.py muj_byt.yaml

Tax rules as of 2026, see README. A calculation, not investment advice.
"""
from __future__ import annotations

import copy
import json
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import yaml
from scipy.optimize import brentq

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import portfolio_risk as pr  # noqa: E402  (reuses the price loader and chart style)

OUT = HERE / "outputs"

# --- Czech tax rules, valid for 2026 (verified 29 Nov 2026, sources in README) ---
FLAT_RATE = 0.30            # section 9(4) ZDP: flat-rate expenses for rental income
FLAT_CAP = 600_000          # ... capped at 600 000 CZK a year
DEPR_FIRST, DEPR_NEXT = 0.014, 0.034   # depreciation group 5 (30 years), straight-line
SMALL_ASSET = 80_000        # items up to this go straight to expenses
LOSS_YEARS = 5              # section 34: tax loss carried forward 5 years
PROPERTY_TIME_TEST = 10     # section 4(1)(b): flats acquired from 2021, > 10 years
ETF_TIME_TEST = 3           # section 4(1)(w): securities, > 3 years
ETF_SMALL_SALES = 100_000   # ... or gross sales up to 100 000 CZK a year
CNB_MAX_LTV = 0.70          # CNB recommendation for buy-to-let mortgages from 1 Apr 2026

DEFAULTS = {
    "name": "apartment", "area_m2": None, "price": 5_000_000,
    "fees": {"agency": 0, "legal": 15_000, "valuation": 5_000},
    "renovation": 0, "furnishing": 0,
    "rent_month": 18_000, "vacancy": 0.045,
    "repair_fund_month": 1_500, "insurance_year": 3_000, "property_tax_year": 1_500,
    "management_pct": 0.0, "maintenance_pct": 0.05, "land_share": 0.10,
    "mortgage": {"ltv": 0.70, "rate": 0.0603, "fixation_years": 5, "term_years": 30,
                 "rate_after_fixation": None},
    "building_savings_loan": {"amount": 0, "rate": 0.0, "term_years": 0},
    "rent_growth": 0.03, "price_growth": 0.03, "inflation": 0.025, "horizon_years": 10,
    "selling_cost_pct": 0.03, "discount_rate": 0.06, "tax_rate": 0.15,
    "etf": {"annual_return": None, "alt_return": 0.07, "tax_drag": 0.002},
    "checklist": {k: False for k in ["technical_condition", "legal_risks", "layout_change",
                                     "depreciation", "financing"]},
}
CHECKLIST = {
    "technical_condition": "Technical condition (building, wiring, plumbing, roof, damp)",
    "legal_risks": "Legal risks (land registry, liens, easements, tenants, SVJ disputes)",
    "layout_change": "Option to change the layout (split rooms, add a bedroom)",
    "depreciation": "Tax depreciation (purchase price split building/land, entry value)",
    "financing": "Financing arranged in advance (bank pre-approval, LTV, DTI)",
}


# ----------------------------------------------------------------------------- input
def merge(base: dict, over: dict) -> dict:
    out = copy.deepcopy(base)
    for k, v in (over or {}).items():
        out[k] = merge(out[k], v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
    return out


def load_config(path: Path) -> dict:
    cfg = merge(DEFAULTS, yaml.safe_load(path.read_text(encoding="utf-8")) or {})
    m = cfg["mortgage"]
    checks = [(cfg["price"] > 0, "price must be positive"),
              (0 <= m["ltv"] < 1, "mortgage.ltv must be in [0, 1)"),
              (0 <= cfg["vacancy"] < 1, "vacancy must be in [0, 1)"),
              (0 <= cfg["land_share"] < 1, "land_share must be in [0, 1)"),
              (cfg["horizon_years"] >= 1, "horizon_years must be >= 1"),
              (m["term_years"] >= 1, "mortgage.term_years must be >= 1")]
    bad = [msg for ok, msg in checks if not ok]
    if bad:
        raise ValueError("; ".join(bad))
    return cfg


# ----------------------------------------------------------------------------- finance
def annuity(principal: float, rate: float, months: int) -> float:
    """Monthly payment of an annuity loan."""
    if principal <= 0 or months <= 0:
        return 0.0
    if rate == 0:
        return principal / months
    r = rate / 12
    return principal * r / (1 - (1 + r) ** -months)


def amortize(principal: float, rates: list[float], term_years: int):
    """Yearly (interest, principal repaid, end balance) of a monthly annuity loan.

    `rates[y]` is the rate in year y+1; the payment is recalculated whenever the rate
    changes (refixing) over the remaining term."""
    bal, rows, pay, last = principal, [], 0.0, None
    for y, rate in enumerate(rates):
        if rate != last:
            pay = annuity(bal, rate, max(term_years * 12 - y * 12, 0))
            last = rate
        interest = repaid = 0.0
        for _ in range(12):
            if bal <= 1e-6:
                break
            i = bal * rate / 12
            p = min(pay - i, bal)
            interest += i; repaid += p; bal -= p
        rows.append((interest, repaid, bal))
    return rows


def irr(cfs) -> float:
    cfs = np.asarray(cfs, float)
    f = lambda r: np.sum(cfs / (1 + r) ** np.arange(len(cfs)))  # noqa: E731
    try:
        return brentq(f, -0.99, 1.0)
    except ValueError:  # no sign change: IRR undefined
        return float("nan")


def npv(rate: float, cfs) -> float:
    return float(np.sum(np.asarray(cfs, float) / (1 + rate) ** np.arange(len(cfs))))


# ----------------------------------------------------------------------------- tax
def depreciation_schedule(entry_value: float, years: int) -> np.ndarray:
    """Straight-line depreciation, group 5: 1.4 % in year 1, 3.4 % afterwards (30 years)."""
    d = [entry_value * (DEPR_FIRST if y == 0 else DEPR_NEXT) for y in range(years)]
    d = np.minimum(d, np.maximum(entry_value - np.concatenate([[0], np.cumsum(d)[:-1]]), 0))
    return np.ceil(d)  # depreciation is rounded up to whole CZK


def tax_flat(rent: np.ndarray, rate: float) -> np.ndarray:
    base = rent - np.minimum(rent * FLAT_RATE, FLAT_CAP)
    return np.maximum(base, 0) * rate


def tax_actual(rent: np.ndarray, expenses: np.ndarray, rate: float) -> np.ndarray:
    """Tax with actual expenses; a loss is carried forward for 5 years (FIFO)."""
    losses, out = [], []  # [year, amount]
    for y, (inc, exp) in enumerate(zip(rent, expenses)):
        base = inc - exp
        losses = [l for l in losses if y - l[0] <= LOSS_YEARS]
        if base < 0:
            losses.append([y, -base]); out.append(0.0); continue
        for l in losses:
            use = min(l[1], base); l[1] -= use; base -= use
        out.append(base * rate)
    return np.array(out)


# ----------------------------------------------------------------------------- model
def simulate(cfg: dict, shock: dict | None = None, leverage: bool = True) -> dict:
    """Year-by-year cash flows of the investment. `shock` keys: rate_add (after
    refixing), rent_mult, empty_months_y1, exit_price_mult, price_mult."""
    s = {"rate_add": 0.0, "rent_mult": 1.0, "empty_months_y1": 0, "exit_price_mult": 1.0,
         "price_mult": 1.0, **(shock or {})}
    H, m, bs = cfg["horizon_years"], cfg["mortgage"], cfg["building_savings_loan"]
    yrs = np.arange(1, H + 1)
    price = cfg["price"] * s["price_mult"]
    fees = sum(cfg["fees"].values())
    total_cost = price + fees + cfg["renovation"] + cfg["furnishing"]

    loan = price * m["ltv"] if leverage else 0.0
    bs_loan = bs["amount"] if leverage else 0.0
    own_cash = total_cost - loan - bs_loan

    fix, after = m["fixation_years"], m["rate_after_fixation"]
    after = (m["rate"] if after is None else after) + s["rate_add"]
    rates = [m["rate"] if y <= fix else after for y in yrs]
    mort = np.array(amortize(loan, rates, m["term_years"]))
    bsl = np.array(amortize(bs_loan, [bs["rate"]] * H, bs["term_years"])) if bs_loan else np.zeros((H, 3))
    interest, repaid = mort[:, 0] + bsl[:, 0], mort[:, 1] + bsl[:, 1]
    balance = mort[:, 2] + bsl[:, 2]

    g = (1 + cfg["rent_growth"]) ** (yrs - 1)
    infl = (1 + cfg["inflation"]) ** (yrs - 1)
    rent_gross = cfg["rent_month"] * s["rent_mult"] * 12 * g
    rent = rent_gross * (1 - cfg["vacancy"])
    rent[0] -= cfg["rent_month"] * s["rent_mult"] * s["empty_months_y1"]
    opex = ((cfg["repair_fund_month"] * 12 + cfg["insurance_year"] + cfg["property_tax_year"]) * infl
            + rent * (cfg["management_pct"] + cfg["maintenance_pct"]))
    noi = rent - opex
    debt_service = interest + repaid

    # tax: depreciable entry value = building share of price + purchase fees + renovation
    entry = price * (1 - cfg["land_share"]) + fees + cfg["renovation"]
    depr = depreciation_schedule(entry, H)
    furn = np.zeros(H)
    furn[0] = cfg["furnishing"]  # shortcut: assumes every item <= 80 000 CZK; else depreciate it
    t_actual = tax_actual(rent, opex + interest + depr + furn, cfg["tax_rate"])
    t_flat = tax_flat(rent, cfg["tax_rate"])
    method = "actual" if t_actual.sum() <= t_flat.sum() else "flat_30"
    tax = t_actual if method == "actual" else t_flat

    cf = noi - debt_service - tax
    value = price * (1 + cfg["price_growth"]) ** yrs
    value[-1] *= s["exit_price_mult"]
    sale_net = value[-1] * (1 - cfg["selling_cost_pct"])
    # law: exempt if held "more than 10 years"; we assume closing just after the anniversary
    exempt = H >= PROPERTY_TIME_TEST
    basis = price + fees + cfg["renovation"] - depr.sum()
    sale_tax = 0.0 if exempt else max(sale_net - basis, 0) * cfg["tax_rate"]
    exit_cash = sale_net - balance[-1] - sale_tax

    flows = np.concatenate([[-own_cash], cf])
    flows[-1] += exit_cash
    return {
        "years": yrs, "own_cash": own_cash, "total_cost": total_cost, "loan": loan + bs_loan,
        "rent": rent, "opex": opex, "noi": noi, "interest": interest, "repaid": repaid,
        "debt_service": debt_service, "tax": tax, "tax_actual": t_actual, "tax_flat": t_flat,
        "tax_method": method, "depreciation": depr, "cf": cf, "value": value,
        "balance": balance, "equity": value - balance, "sale_net": sale_net,
        "sale_tax": sale_tax, "sale_exempt": exempt, "exit_cash": exit_cash, "flows": flows,
        "irr": irr(flows), "npv": npv(cfg["discount_rate"], flows),
        "gross_yield": cfg["rent_month"] * s["rent_mult"] * 12 / price,
        "net_yield": noi[0] / total_cost,
        "cash_on_cash": cf[0] / own_cash if own_cash > 0 else float("nan"),
        "dscr": noi / debt_service if leverage and debt_service[0] > 0 else np.full(H, np.inf),
    }


# ----------------------------------------------------------------------------- ETF comparison
def etf_mirror(res: dict, annual_return: float, tax_drag: float, tax_rate: float) -> dict:
    """Invest the same own cash in an ETF and mirror every interim cash flow of the flat
    (top-ups when the flat loses money, withdrawals when it pays out), so both strategies
    give the investor identical cash until the exit. Czech tax: gains on units held
    <= 3 years are taxed unless that year's gross sales are <= 100 000 CZK."""
    r = annual_return - tax_drag
    H = len(res["cf"])
    lots = [[0, res["own_cash"]]]  # [year bought, units]; unit price at year t = (1+r)^t
    price = lambda t: (1 + r) ** t  # noqa: E731
    value_path, taxes = [], 0.0

    def sell(amount, t):
        nonlocal taxes
        gross, gain_young = 0.0, 0.0
        for lot in lots:  # FIFO
            if amount <= 1e-9:
                break
            units = min(lot[1], amount / price(t))
            lot[1] -= units; amount -= units * price(t); gross += units * price(t)
            if t - lot[0] <= ETF_TIME_TEST:
                gain_young += units * (price(t) - price(lot[0]))
        tax = gain_young * tax_rate if gross > ETF_SMALL_SALES else 0.0
        taxes += tax
        return gross - tax

    for t in range(1, H):
        c = res["cf"][t - 1]
        if c < 0:
            lots.append([t, -c / price(t)])
        else:
            short = c - sell(c, t)
            if short > 0:  # tax was due: sell a bit more so the investor still gets c
                sell(short, t)
        value_path.append(sum(l[1] for l in lots) * price(t))
    final = sell(sum(l[1] for l in lots) * price(H), H)
    value_path.append(final)
    flows = res["flows"].copy()
    flows[-1] = final
    return {"final": final, "tax_paid": taxes, "value_path": np.array(value_path),
            "irr": irr(flows), "annual_return": annual_return}


def sp500_czk_return() -> float:
    p = pr.load_prices("csv")
    s = (p["SPY"] * p["USDCZK"]).dropna()
    return float((s.iloc[-1] / s.iloc[0]) ** (252 / (len(s) - 1)) - 1)


# ----------------------------------------------------------------------------- analysis
STRESS = {
    "Rate +2 pp after refixing": {"rate_add": 0.02},
    "Rent -10%": {"rent_mult": 0.90},
    "3 months without a tenant (year 1)": {"empty_months_y1": 3},
    "Price -15% at exit": {"exit_price_mult": 0.85},
    "All four at once": {"rate_add": 0.02, "rent_mult": 0.90, "empty_months_y1": 3,
                         "exit_price_mult": 0.85},
}
GRID = [0.8, 0.9, 1.0, 1.1, 1.2]


def sensitivity(cfg: dict) -> pd.DataFrame:
    """IRR for purchase price (rows) x rent (columns) multipliers."""
    return pd.DataFrame([[simulate(cfg, {"price_mult": p, "rent_mult": r})["irr"] for r in GRID]
                         for p in GRID],
                        index=[f"price {p - 1:+.0%}" for p in GRID],
                        columns=[f"rent {r - 1:+.0%}" for r in GRID])


def open_checklist(cfg: dict) -> list[str]:
    return [CHECKLIST[k] for k, ok in cfg["checklist"].items() if not ok and k in CHECKLIST]


# ----------------------------------------------------------------------------- charts
def make_charts(res, unlev, etf, sens):
    OUT.mkdir(exist_ok=True)
    C, yrs = pr.COL, res["years"]
    # 1 equity over time
    fig, ax = plt.subplots(figsize=(10, 4.5))
    ax.plot(np.r_[0, yrs], np.r_[res["own_cash"], res["equity"]] / 1e6, color=C["a"], lw=2,
            label="Byt s hypotékou: hodnota − dluh")
    ax.plot(np.r_[0, yrs], np.r_[unlev["own_cash"], unlev["equity"]] / 1e6, color=C["muted"],
            lw=1.6, ls="--", label="Byt bez hypotéky: hodnota")
    ax.plot(np.r_[0, yrs], np.r_[res["own_cash"], etf["value_path"]] / 1e6, color=C["c"], lw=2,
            label="ETF na S&P 500, stejné peněžní toky")
    ax.bar(np.r_[0], [res["own_cash"] / 1e6], 0.4, color=C["d"], alpha=0.6, label="Vložená hotovost")
    style_legend(ax, "Vlastní kapitál v čase (mil. Kč, před náklady na prodej a daní)")
    fig.tight_layout(); fig.savefig(OUT / "01_equity.png", dpi=150); plt.close(fig)

    # 2 cash flow
    fig, ax = plt.subplots(figsize=(10, 4.5))
    w = 0.38
    ax.bar(yrs - w / 2, res["noi"] / 1e3, w, color=C["c"], label="Čistý provozní příjem")
    ax.bar(yrs + w / 2, -res["debt_service"] / 1e3, w, color=C["b"], alpha=0.7, label="Splátky hypotéky")
    ax.plot(yrs, res["cf"] / 1e3, color=C["ink"], marker="o", lw=2, label="Cash flow po dani")
    ax.axhline(0, color=C["muted"], lw=0.8)
    ax.set_xticks(yrs)
    pr.style(ax, "Roční cash flow (tis. Kč)")
    ax.legend(frameon=False, fontsize=9, ncol=3, loc="upper center", bbox_to_anchor=(0.5, -0.08))
    fig.tight_layout(); fig.savefig(OUT / "02_cash_flow.png", dpi=150); plt.close(fig)

    # 3 sensitivity heatmap
    fig, ax = plt.subplots(figsize=(7.5, 5))
    v = sens.values * 100
    lim = max(abs(np.nanmin(v)), abs(np.nanmax(v)), 1)
    im = ax.imshow(v, cmap="RdYlGn", vmin=-lim, vmax=lim)
    ax.set_xticks(range(len(GRID))); ax.set_xticklabels([f"nájem\n{cz_pct(r - 1)}" for r in GRID])
    ax.set_yticks(range(len(GRID))); ax.set_yticklabels([f"cena {cz_pct(p - 1)}" for p in GRID])
    for i in range(v.shape[0]):
        for j in range(v.shape[1]):
            ax.text(j, i, f"{v[i, j]:.1f} %".replace(".", ","), ha="center", va="center", fontsize=9, color=C["ink"])
    ax.set_title("Citlivost IRR na kupní cenu a nájem", loc="left", fontweight="bold")
    fig.colorbar(im, ax=ax, shrink=0.8)
    fig.tight_layout(); fig.savefig(OUT / "03_sensitivity.png", dpi=150); plt.close(fig)


def cz_pct(x):
    return f"{x:+.0%}".replace("%", " %").replace("-", "−")


def style_legend(ax, title):
    pr.style(ax, title)
    ax.legend(frameon=False, fontsize=9)


# ----------------------------------------------------------------------------- main
def r0(x):
    return None if x is None or not np.isfinite(x) else round(float(x))


def r4(x):
    return None if x is None or not np.isfinite(x) else round(float(x), 4)


def main(path: Path):
    cfg = load_config(path)
    res = simulate(cfg)
    unlev = simulate(cfg, leverage=False)
    etf_ret = cfg["etf"]["annual_return"]
    etf_ret = sp500_czk_return() if etf_ret is None else etf_ret
    etf = etf_mirror(res, etf_ret, cfg["etf"]["tax_drag"], cfg["tax_rate"])
    etf_alt = etf_mirror(res, cfg["etf"]["alt_return"], cfg["etf"]["tax_drag"], cfg["tax_rate"])
    stress = {k: simulate(cfg, v) for k, v in STRESS.items()}
    sens = sensitivity(cfg)
    todo = open_checklist(cfg)
    warnings = []
    if cfg["mortgage"]["ltv"] > CNB_MAX_LTV:
        warnings.append(f"LTV {cfg['mortgage']['ltv']:.0%} is above the CNB limit of 70% for buy-to-let")
    if np.isfinite(res["dscr"][0]) and res["dscr"].min() < 1:
        warnings.append("DSCR below 1: rent does not cover the mortgage, you top up from your pocket")

    summary = {
        "name": cfg["name"], "horizon_years": cfg["horizon_years"],
        "inputs": {k: cfg[k] for k in ["price", "fees", "renovation", "furnishing", "rent_month",
                                       "vacancy", "mortgage", "rent_growth", "price_growth",
                                       "inflation", "tax_rate", "discount_rate"]},
        "total_cost": r0(res["total_cost"]), "own_cash": r0(res["own_cash"]), "loan": r0(res["loan"]),
        "monthly_payment_y1": r0(res["debt_service"][0] / 12),
        "gross_yield": r4(res["gross_yield"]), "net_yield": r4(res["net_yield"]),
        "cash_on_cash_y1": r4(res["cash_on_cash"]),
        "monthly_cash_flow_y1": r0(res["cf"][0] / 12),
        "dscr_y1": r4(res["dscr"][0]), "dscr_min": r4(res["dscr"].min()),
        "irr_levered": r4(res["irr"]), "irr_unlevered": r4(unlev["irr"]),
        "leverage_effect_pp": r4((res["irr"] - unlev["irr"]) * 100),
        "npv_levered": r0(res["npv"]), "npv_unlevered": r0(unlev["npv"]),
        "tax": {"method_chosen": res["tax_method"],
                "total_actual_expenses": r0(res["tax_actual"].sum()),
                "total_flat_30": r0(res["tax_flat"].sum()),
                "sale_exempt_time_test": bool(res["sale_exempt"]), "sale_tax": r0(res["sale_tax"])},
        "exit": {"value": r0(res["value"][-1]), "loan_left": r0(res["balance"][-1]),
                 "cash_after_sale": r0(res["exit_cash"])},
        "etf": {name: {"annual_return": r4(e["annual_return"]), "final_wealth": r0(e["final"]),
                       "irr": r4(e["irr"]), "tax_paid": r0(e["tax_paid"]),
                       "value_path": [r0(x) for x in e["value_path"]]}
                for name, e in [("historical_sp500_czk", etf), ("conservative", etf_alt)]},
        "flat_final_wealth": r0(res["cf"][-1] + res["exit_cash"]),
        "stress_tests": {k: {"irr": r4(v["irr"]), "npv": r0(v["npv"]),
                             "monthly_cf_y1": r0(v["cf"][0] / 12), "dscr_min": r4(v["dscr"].min()),
                             "worst_monthly_cf": r0(v["cf"].min() / 12)}
                         for k, v in stress.items()},
        "sensitivity_irr": {i: {c: r4(sens.loc[i, c]) for c in sens.columns} for i in sens.index},
        "yearly": pd.DataFrame({k: np.round(res[k]) for k in
                                ["rent", "opex", "noi", "interest", "repaid", "tax", "cf",
                                 "value", "balance", "equity"]}, index=res["years"]).to_dict("index"),
        "checklist_unverified": todo, "warnings": warnings,
    }
    OUT.mkdir(exist_ok=True)
    (OUT / "results.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False, default=float))
    make_charts(res, unlev, etf, sens)

    p = lambda x: "n/a" if x is None else f"{x:.2%}"  # noqa: E731
    print(f"{cfg['name']} | horizon {cfg['horizon_years']} y")
    print(f"Total cost {summary['total_cost']:,} | own cash {summary['own_cash']:,} | loan {summary['loan']:,}")
    print(f"Gross yield {p(summary['gross_yield'])}, net yield {p(summary['net_yield'])}, "
          f"cash-on-cash {p(summary['cash_on_cash_y1'])}")
    print(f"Monthly: payment {summary['monthly_payment_y1']:,}, cash flow {summary['monthly_cash_flow_y1']:,}, "
          f"DSCR {summary['dscr_y1']}")
    print(f"IRR with mortgage {p(summary['irr_levered'])}, without {p(summary['irr_unlevered'])}; "
          f"NPV @ {cfg['discount_rate']:.0%}: {summary['npv_levered']:,} / {summary['npv_unlevered']:,}")
    print(f"Tax: {res['tax_method']} (actual {summary['tax']['total_actual_expenses']:,} vs flat "
          f"{summary['tax']['total_flat_30']:,}); sale exempt: {res['sale_exempt']}")
    print(f"Final wealth: flat {summary['flat_final_wealth']:,} | ETF {etf_ret:.1%}: {r0(etf['final']):,} "
          f"| ETF {cfg['etf']['alt_return']:.0%}: {r0(etf_alt['final']):,}")
    print(pd.DataFrame(summary["stress_tests"]).T.to_string())
    print(sens.map(lambda x: f"{x:.1%}").to_string())
    for w in warnings:
        print("WARNING:", w)
    print("Not verified yet:" if todo else "Checklist complete.")
    for t in todo:
        print("  [ ]", t)
    return summary


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "byt.yaml")
