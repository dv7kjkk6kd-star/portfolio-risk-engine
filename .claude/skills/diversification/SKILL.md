---
name: "diversification"
description: "Rozbor diverzifikace portfolia: korelace, efektivní hranice, portfolio s minimálním rozptylem, příspěvky jednotlivých pozic k riziku."
---

# Diversification

Adapted from joellewis/finance_skills (MIT License), wealth-management plugin, diversification skill.

Use when the user asks about portfolio variance, correlation effects, the efficient frontier, minimum variance portfolios, diversification ratios, or factor diversification. Also use when the user says "don't put all eggs in one basket", asks how many stocks they need, whether their holdings are really diversified, about risk contributions, or why diversification fails in crashes. Reply in the user's language. Compute with code (numpy) on real price history when available; if data cannot be downloaded, ask the user for holdings and a broker CSV export or volatility/correlation assumptions, and state the period and assumptions used.

## Core Concepts

### Portfolio Variance (2 Assets)

sigma^2_p = w_1^2 * sigma_1^2 + w_2^2 * sigma_2^2 + 2 * w_1 * w_2 * sigma_1 * sigma_2 * rho_12

Diversification benefit arises whenever rho_12 < 1: portfolio volatility is less than the weighted average of individual volatilities.

### Portfolio Variance (n Assets)

sigma^2_p = w' * Sigma * w

### Diversification Benefit
sigma_p < Σ(w_i * sigma_i) whenever some pairwise correlation is below 1. The lower the average correlation, the greater the benefit.

### Efficient Frontier
The set of portfolios with the highest expected return for each level of risk (or lowest risk for each return). Portfolios below it can be improved by reallocating weights.

### Minimum Variance Portfolio

w_mv = Sigma^(-1) * 1 / (1' * Sigma^(-1) * 1)

Depends only on the covariance matrix, not on expected returns, so it is more robust to estimation error.

### Correlation Regimes
In crises, correlations between risky assets rise sharply, reducing diversification exactly when it is needed. So:
- Stress-test with crisis-period correlation matrices
- Diversification across asset classes (stocks, bonds, commodities, real assets) is more robust than within one asset class

### Diversification Ratio

DR = Σ(w_i * sigma_i) / sigma_p

Perfectly correlated assets give DR = 1. Higher DR means more effective diversification. Equal-volatility, zero-correlation assets give DR = sqrt(n).

### Maximum Diversification Portfolio
Maximizes DR; needs only volatilities and correlations, not expected returns.

### Factor Diversification
True diversification means exposure to several independent risk factors, not just many assets. Ten tech stocks driven by the same growth factor diversify less than their count suggests. Key factors: market, size, value, momentum, quality, low volatility; interest rate, credit, inflation; geography, sector, currency.

### Risk Contribution

RC_i = w_i * (Sigma * w)_i / sigma_p

Risk contributions sum to portfolio volatility and reveal which assets really drive risk.

### Marginal Risk Contribution

MRC_i = (Sigma * w)_i / sigma_p, and RC_i = w_i * MRC_i

### Diminishing Marginal Diversification
- 15-20 uncorrelated assets capture most of the benefit
- Beyond 30, incremental risk reduction is minimal
- Portfolio variance tends toward the average covariance (systematic risk can't be diversified away)

## Key Formulas

| Formula | Expression | Use Case |
|---------|-----------|----------|
| 2-Asset Variance | w_1^2*sigma_1^2 + w_2^2*sigma_2^2 + 2*w_1*w_2*sigma_1*sigma_2*rho_12 | Two-asset risk |
| n-Asset Variance | w' * Sigma * w | General portfolio risk |
| Minimum Variance Weights | Sigma^(-1)*1 / (1'*Sigma^(-1)*1) | Lowest-risk portfolio |
| Diversification Ratio | Σ(w_i*sigma_i) / sigma_p | Degree of diversification |
| Risk Contribution | w_i * (Sigma*w)_i / sigma_p | Asset-level risk attribution |
| Marginal Risk Contribution | (Sigma*w)_i / sigma_p | Sensitivity of risk to weight |
| Asymptotic Variance | → avg(cov_ij) as n → ∞ | Diversification limit |

## Worked Examples

### Example 1: Two-Asset Portfolio Volatility
Stock sigma 20%, weight 60%; bond sigma 5%, weight 40%; rho = 0.2.

sigma^2_p = 0.36*0.04 + 0.16*0.0025 + 2*0.60*0.40*0.20*0.05*0.20 = 0.01576 → sigma_p = 12.55%

Weighted average volatility = 14.0%, so diversification removes 1.45 percentage points of risk.

### Example 2: Diversification Ratio, 4 Assets
A (15%, 25%), B (20%, 25%), C (10%, 25%), D (18%, 25%); sigma_p from the covariance matrix = 10.5%.

Weighted average volatility = 15.75%; DR = 15.75 / 10.5 = 1.50 — meaningful correlation benefit.

## Common Pitfalls
- Correlation structure matters more than the number of holdings
- Correlations are unstable and rise in market stress
- Over-diversification ("diworsification") dilutes high-conviction ideas and adds costs
- Home-country bias (for a Czech investor: overweighting CZ/CZK assets) misses diversification
- Asset count ≠ factor diversification
- Historical correlations should be stress-tested for regime changes

Research/educational output. Not financial advice.