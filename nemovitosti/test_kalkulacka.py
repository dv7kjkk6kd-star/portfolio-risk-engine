"""Tests: run with `python -m pytest -q` from this folder."""
from pathlib import Path

import numpy as np
import pytest

import kalkulacka as k

CFG = k.load_config(Path(__file__).with_name("byt.yaml"))


def test_annuity_textbook():
    # 1 000 000 CZK, 5 %, 30 years -> 5 368.22 CZK a month
    assert abs(k.annuity(1_000_000, 0.05, 360) - 5368.22) < 0.01
    assert k.annuity(120_000, 0.0, 120) == 1000


def test_amortize_repays_loan_and_refixes():
    rows = np.array(k.amortize(1_000_000, [0.05] * 30, 30))
    assert abs(rows[:, 1].sum() - 1_000_000) < 1e-3 and rows[-1, 2] < 1e-3
    # same total principal, but higher interest once the rate jumps after year 5
    hi = np.array(k.amortize(1_000_000, [0.05] * 5 + [0.07] * 25, 30))
    assert np.allclose(hi[:5], rows[:5]) and hi[5:, 0].sum() > rows[5:, 0].sum()
    assert abs(hi[:, 1].sum() - 1_000_000) < 1e-3


def test_irr_and_npv():
    assert abs(k.irr([-100, 110]) - 0.10) < 1e-9
    assert abs(k.irr([-1000, 0, 0, 1331]) - 0.10) < 1e-9
    assert abs(k.npv(0.10, [-100, 110])) < 1e-9


def test_depreciation_group5_is_fully_written_off_in_30_years():
    d = k.depreciation_schedule(1_000_000, 32)
    assert d[0] == 14_000 and d[1] == 34_000
    assert abs(d[:30].sum() - 1_000_000) <= 30 and d[30:].sum() == 0


def test_flat_rate_expenses_are_capped():
    tax = k.tax_flat(np.array([200_000, 3_000_000]), 0.15)
    assert tax[0] == pytest.approx(140_000 * 0.15)       # 30 % of 200 000
    assert tax[1] == pytest.approx(2_400_000 * 0.15)     # cap 600 000


def test_losses_carry_forward_five_years_only():
    rent = np.array([100.0] * 8)
    exp = np.array([600.0] + [0.0] * 7)  # loss 500 in year 1
    t = k.tax_actual(rent, exp, 0.15)
    assert t[0] == 0 and all(t[1:6] == 0)  # 5 x 100 used up within 5 years
    assert t[6] == pytest.approx(15)
    exp2 = np.array([1000.0] + [0.0] * 7)  # 1000 loss: only 5 x 100 usable, rest expires
    assert k.tax_actual(rent, exp2, 0.15)[6] == pytest.approx(15)


def test_sale_time_test():
    assert k.simulate(CFG)["sale_tax"] == 0
    short = k.merge(CFG, {"horizon_years": 9, "price_growth": 0.05})
    r = k.simulate(short)
    assert not r["sale_exempt"] and r["sale_tax"] > 0


def test_leverage_and_stress_timing():
    base, cash = k.simulate(CFG), k.simulate(CFG, leverage=False)
    assert cash["loan"] == 0 and cash["own_cash"] == pytest.approx(base["total_cost"])
    rate = k.simulate(CFG, {"rate_add": 0.02})
    fix = CFG["mortgage"]["fixation_years"]
    assert rate["cf"][fix - 1] == pytest.approx(base["cf"][fix - 1])  # same until refixing
    assert rate["cf"][fix] < base["cf"][fix]
    empty = k.simulate(CFG, {"empty_months_y1": 3})
    assert base["rent"][0] - empty["rent"][0] == pytest.approx(3 * CFG["rent_month"])


def test_etf_mirror_tax_rules():
    # no interim flows: all lots older than 3 years at a 10-year exit -> no tax
    res = {"own_cash": 1_000_000, "cf": np.zeros(10), "flows": np.r_[-1e6, np.zeros(10)]}
    e = k.etf_mirror(res, 0.07, 0.0, 0.15)
    assert e["tax_paid"] == 0 and e["final"] == pytest.approx(1e6 * 1.07 ** 10)
    # a top-up in year 9 is only 1 year old at exit and the sale is > 100 000 -> taxed
    cf = np.zeros(10); cf[8] = -500_000
    e2 = k.etf_mirror({"own_cash": 1e6, "cf": cf, "flows": np.r_[-1e6, cf]}, 0.07, 0.0, 0.15)
    assert e2["tax_paid"] == pytest.approx(500_000 * 0.07 * 0.15, rel=1e-6)


def test_checklist_and_validation(tmp_path):
    assert len(k.open_checklist(CFG)) == 5
    done = k.merge(CFG, {"checklist": {"financing": True}})
    assert len(k.open_checklist(done)) == 4
    bad = tmp_path / "bad.yaml"
    bad.write_text("mortgage:\n  ltv: 1.2\n")
    with pytest.raises(ValueError):
        k.load_config(bad)
