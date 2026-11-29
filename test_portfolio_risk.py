"""Sanity tests: run with `python -m pytest -q` (or `python test_portfolio_risk.py`)."""
import numpy as np
from scipy import stats

import portfolio_risk as pr


def test_parametric_var_textbook_example():
    # 1,000,000 portfolio, 15% annual vol, 1-day 95% VaR = 15,545 (zero mean)
    sigma_d = 0.15 / np.sqrt(252)
    var, _ = pr.parametric(np.array([0.0]), np.array([[sigma_d ** 2]]), np.array([1.0]), 0.95, 1)
    assert abs(var - 15_545) < 5


def test_component_var_sums_to_total():
    cov = np.array([[0.0324, -0.0018], [-0.0018, 0.0025]])
    w = np.array([0.6, 0.4])
    comp, share = pr.component_var(cov, w, 0.95)
    total = stats.norm.ppf(0.95) * np.sqrt(w @ cov @ w) * pr.PORTFOLIO_VALUE
    assert abs(comp.sum() - total) < 1e-6 and abs(share.sum() - 1) < 1e-12
    assert abs(total - 174_090) < 50  # two-asset textbook example


def test_monte_carlo_converges_to_parametric():
    rng = np.random.default_rng(0)
    mu = np.array([0.0004, 0.0001]); cov = np.array([[1e-4, 2e-5], [2e-5, 4e-5]])
    w = np.array([0.7, 0.3])
    sim = pr.simulate_returns(mu, cov, 200_000, 1, rng) @ w * pr.PORTFOLIO_VALUE
    v_mc, _ = pr.var_es_from_pnl(sim, 0.99)
    v_p, _ = pr.parametric(mu, cov, w, 0.99, 1)
    assert abs(v_mc / v_p - 1) < 0.02


def test_kupiec_accepts_expected_rate():
    assert pr.kupiec_pof(10, 1000, 0.01) > 0.9
    assert pr.kupiec_pof(30, 1000, 0.01) < 0.001


def test_parse_chart_prefers_adjclose_and_dedupes_days():
    res = {"timestamp": [1764000000, 1764003600, 1764086400],  # 2 stamps on the same day
           "indicators": {"quote": [{"close": [10.0, 11.0, 12.0]}],
                          "adjclose": [{"adjclose": [9.0, 9.5, 10.0]}]}}
    s = pr.parse_chart(res)
    assert list(s.values) == [9.5, 10.0] and len(s.index.unique()) == 2
    del res["indicators"]["adjclose"]
    assert list(pr.parse_chart(res).values) == [11.0, 12.0]


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn(); print("ok", name)
