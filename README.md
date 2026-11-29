# Portfolio Risk Engine — VaR, Expected Shortfall & Stress Testing

How much can a **1,000,000 CZK** multi-asset portfolio lose? This project measures it with four Value-at-Risk methods, checks whether the forecasts would have held up (backtesting with formal statistical tests), and replays historical and hypothetical crises.

All figures are in Czech koruna: US-listed ETFs are converted with the daily USD/CZK rate, so currency risk is part of the result.

**Data:** daily dividend-adjusted prices, 2020-12-01 – 2026-11-27 (1505 trading days), Yahoo Finance.

## Portfolio

| Asset | Weight | Annual volatility (CZK) | Component VaR 99% 1-day, parametric zero-mean (CZK) | Share of risk |
|---|---|---|---|---|
| US equities (SPY) | 35% | 18.3% | 8 408 | 49.8% |
| European equities (VGK) | 15% | 17.7% | 3 344 | 19.8% |
| ČEZ (CEZ.PR) | 10% | 23.5% | 1 074 | 6.3% |
| Komerční banka (KOMB.PR) | 10% | 22.2% | 1 194 | 7.1% |
| US bonds (AGG) | 20% | 10.0% | 1 573 | 9.3% |
| Gold (GLD) | 10% | 19.1% | 1 308 | 7.7% |

Portfolio: annualised return **13.3%**, volatility **11.5%**, maximum drawdown **-10.9%**.

## Key findings

1. **Fat tails matter.** At 99%, historical 1-day VaR is **20 577 CZK** while the normal-distribution model gives only **16 378 CZK**. A Student-t Monte Carlo (fitted ν = 3.88) closes most of the gap and matches the historical Expected Shortfall (26 733 vs 26 590 CZK).
2. **Risk ≠ capital.** US equities are 35% of the money but **50% of the risk**; bonds are 20% of the money but 9% of the risk.
3. **A 250-day historical VaR is too slow to react.** Over 1255 out-of-sample days it was breached **22×** against 12.6 expected (Kupiec p = 0.015, rejected at 5%). The normal model did worse: 28 breaches (p < 0.001). Breaches did not cluster significantly (Christoffersen p = 0.399). Over the last 250 days the historical model is in the Basel **green** zone, the normal model in the **yellow** zone.
4. **The koruna is a hidden risk factor.** A 10% stronger CZK alone costs 8%, because 80% of the portfolio is in USD assets.

## VaR / Expected Shortfall (CZK, VaR / ES)

| Horizon & confidence | Historical | Parametric (normal) | Monte Carlo normal | Monte Carlo Student-t |
|---|---|---|---|---|
| 1 day, 95% | 10 508 / 16 439 | 11 427 / 14 462 | 11 460 / 14 478 | 10 320 / 16 013 |
| 1 day, 99% | 20 577 / 26 590 | 16 378 / 18 839 | 16 366 / 18 766 | 18 707 / 26 733 |
| 10 days, 95% | 25 659 / 39 443 | 32 554 / 42 154 | 32 346 / 42 103 | 31 060 / 43 115 |
| 10 days, 99% | 47 577 / 56 655 | 48 211 / 55 996 | 48 187 / 56 030 | 49 513 / 62 363 |

## Stress tests (P&L on today's weights)

| Scenario | Type | P&L (CZK) | P&L (%) |
|---|---|---|---|
| 2022 inflation & rate hikes (3 Jan - 12 Oct 2022) | historical | -90 684 | -9.1% |
| April 2025 tariff shock (2 - 8 Apr 2025) | historical | -74 838 | -7.5% |
| Worst day in sample (2025-04-04) | historical | -40 577 | -4.1% |
| Equity crash (-30%), CZK weakens 5% | hypothetical | -160 950 | -16.1% |
| Koruna strengthens 10% vs USD | hypothetical | -80 000 | -8.0% |
| Rates +200 bp | hypothetical | -82 000 | -8.2% |
| Stagflation | hypothetical | -73 915 | -7.4% |

Hypothetical shocks are assumptions stated in `portfolio_risk.py` (`HYPOTHETICAL`), not forecasts.

## One-year Monte Carlo (Student-t)

5th percentile 939 939 CZK · median 1 135 504 CZK · 95th percentile 1 375 348 CZK · probability of a loss 13%.

## Charts

![Value and drawdown](outputs/01_value_drawdown.png)
![P&L distribution](outputs/02_pnl_distribution.png)
![Correlation](outputs/03_correlation.png)
![Risk contribution](outputs/04_risk_contribution.png)
![Backtest](outputs/05_backtest.png)
![One-year Monte Carlo](outputs/06_mc_one_year.png)

## Methods

- **Historical simulation:** empirical quantile of daily P&L; 10-day uses overlapping compounded returns.
- **Parametric:** normal distribution with the sample mean vector and covariance matrix; ES from the closed form.
- **Monte Carlo:** 100,000 scenarios via Cholesky decomposition; the Student-t version scales a multivariate normal by a χ² draw, with degrees of freedom fitted by maximum likelihood.
- **Component VaR:** Euler allocation, so contributions sum exactly to total VaR.
- **Backtest:** rolling 250-day window, one-day-ahead 99% VaR; Kupiec proportion-of-failures and Christoffersen independence tests; Basel traffic light.
- **Tests:** `test_portfolio_risk.py` checks the engine against textbook results (15,545 parametric VaR example, two-asset portfolio VaR, Monte Carlo convergence, Kupiec test).

## Limitations

- Expected returns come from a strong 2020–2026 sample, so the one-year simulation is optimistic; VaR at short horizons barely depends on them.
- Yahoo's USD/CZK series is sometimes stale on single days and is stamped at a different time from US closing prices, which adds noise to the CZK returns.
- Covariances are constant over the sample; an EWMA or GARCH model would react faster (see the backtest).
- Transaction costs, taxes and rebalancing are ignored.

## Run it

```bash
pip install -r requirements.txt
python portfolio_risk.py                 # bundled data snapshot (data/ceny.csv)
python portfolio_risk.py --source yahoo  # fresh prices
python -m pytest -q
```

Educational project, not investment advice.

## Also in this repository

[`nemovitosti/`](nemovitosti/README.md) – buy-to-let apartment calculator for the Czech Republic (yields, DSCR, IRR/NPV with and without a mortgage, Czech rental tax, stress tests, comparison with an S&P 500 ETF).
