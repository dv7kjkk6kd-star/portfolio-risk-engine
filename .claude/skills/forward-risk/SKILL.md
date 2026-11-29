---
name: "forward-risk"
description: "Odhad možných budoucích ztrát portfolia: VaR, Expected Shortfall, Monte Carlo simulace, stress testy a rozklad rizika podle pozic."
---

# Forward-Looking Risk Analysis

Adapted from joellewis/finance_skills (MIT License), wealth-management plugin, forward-risk skill.

Use when the user asks about Value-at-Risk, CVaR, Expected Shortfall, scenario analysis, stress testing, or factor-based risk decomposition. Also use when the user asks "how much could I lose", about a worst-case scenario, tail risk, a risk budget, component or marginal VaR, a 99% confidence loss, a Monte Carlo simulation, or how to project portfolio risk forward. Reply in the user's language. Do the calculations in code (numpy/scipy) rather than by hand, and state the data period and assumptions used. If market data cannot be downloaded, ask the user for holdings and either price history (CSV export from their broker) or volatility/correlation assumptions.

## Core Concepts

### Parametric (Variance-Covariance) VaR
Assumes returns are normally distributed. For a single asset or portfolio in money terms (assuming zero expected return over short horizons):

```
VaR = W * z_alpha * sigma_p
```

where:
- W = portfolio value
- z_alpha = z-score for confidence level (1.645 for 95%, 2.326 for 99%)
- sigma_p = portfolio volatility over the relevant horizon

More generally, including expected return:

```
VaR_alpha = mu - z_alpha * sigma
```

To convert from 1-day VaR to h-day VaR (assuming i.i.d. returns):

```
VaR_h = VaR_1 * sqrt(h)
```

### Portfolio VaR (Multiple Assets)
For a portfolio with weight vector w and covariance matrix Sigma:

```
sigma_p = sqrt(w' * Sigma * w)
VaR_p   = W * z_alpha * sqrt(w' * Sigma * w)
```

The covariance matrix captures both individual volatilities and correlations between assets.

### Monte Carlo VaR
Simulate a large number of portfolio return scenarios (e.g., 10,000+), then take the alpha-percentile of the simulated loss distribution.

Steps:
1. Estimate the return distribution parameters (mean vector, covariance matrix, or use a copula model).
2. Generate N random return scenarios (e.g., via Cholesky decomposition of the covariance matrix for multivariate normal).
3. Compute portfolio return for each scenario.
4. Sort results and identify the alpha-percentile loss.

Monte Carlo VaR can accommodate non-normal distributions, fat tails, path-dependent instruments, and nonlinear payoffs (e.g., options).

### Conditional VaR (CVaR) / Expected Shortfall
CVaR answers: "Given that losses exceed VaR, what is the expected loss?"

```
ES_alpha = E[Loss | Loss > VaR_alpha]
```

For a normal distribution:

```
ES_alpha = mu + sigma * phi(z_alpha) / (1 - alpha)
```

where phi is the standard normal PDF.

CVaR is a **coherent risk measure** (unlike VaR) because it satisfies subadditivity: CVaR(A+B) <= CVaR(A) + CVaR(B). Diversification always reduces or maintains CVaR, which is not guaranteed for VaR.

### Component VaR
Decomposes total portfolio VaR into contributions from each position. Component VaRs sum to total VaR.

```
CVaR_i = w_i * beta_i * VaR_p
```

where beta_i = Cov(R_i, R_p) / Var(R_p) is the asset's beta to the portfolio.

Equivalently:

```
CVaR_i = w_i * (partial VaR / partial w_i)
sum(CVaR_i) = VaR_p
```

This identifies which positions contribute most to portfolio risk.

### Marginal VaR
Rate of change of portfolio VaR with respect to a small increase in a position's weight.

```
MVaR_i = partial(VaR_p) / partial(w_i) = z_alpha * (Sigma * w)_i / sigma_p
```

Used for position sizing: adding to a position with low marginal VaR reduces portfolio risk more efficiently.

### Scenario Analysis
Apply specific historical or hypothetical market moves to the current portfolio to estimate P&L impact.

- **Historical scenarios:** Replay actual market events (e.g., 2008 GFC, 2020 COVID crash, 2022 rate hiking cycle) with current holdings.
- **Hypothetical scenarios:** Construct custom shocks (e.g., "equities -20%, rates +200bp, credit spreads +300bp, USD +10%").

Scenario P&L = scenario returns applied to current position exposures.

### Stress Testing
Assess portfolio resilience under extreme but plausible conditions.

Common stress scenarios:
- Equity crash: S&P 500 -30% to -40%
- Interest rate shock: +300bp parallel shift
- Credit crisis: investment-grade spreads +200bp, high-yield +800bp
- Liquidity freeze: bid-ask spreads widen 10x, forced selling at discount
- Currency shock: major currency pair moves 15-20% (relevant for CZK investors holding USD assets)
- Stagflation: inflation +5%, GDP -3%, rates +200bp

Include second-order effects: margin calls, liquidity demands, correlation spikes, counterparty risk.

### Factor-Based Risk Decomposition
Separate total portfolio risk into systematic factor risk and idiosyncratic risk.

```
sigma^2_p = b' * Sigma_f * b + sum(w_i^2 * sigma^2_epsilon_i)
```

where b = portfolio factor exposures, Sigma_f = factor covariance matrix, sigma^2_epsilon_i = idiosyncratic variance of asset i.

Common factor models: Fama-French (market, size, value, momentum), Barra risk models, PCA-based statistical factors.

## Key Formulas

| Formula | Expression | Use Case |
|---------|-----------|----------|
| Parametric VaR (single) | W * z_alpha * sigma | Simple position VaR |
| Portfolio VaR | W * z_alpha * sqrt(w' * Sigma * w) | Multi-asset VaR |
| Multi-day VaR | VaR_1 * sqrt(h) | Scale to h-day horizon |
| CVaR (normal) | mu + sigma * phi(z_alpha) / (1 - alpha) | Expected tail loss |
| Component VaR | w_i * beta_i * VaR_p | Risk contribution per position |
| Marginal VaR | z_alpha * (Sigma * w)_i / sigma_p | Sensitivity to weight change |
| Factor Risk | b' * Sigma_f * b | Systematic risk component |
| Idiosyncratic Risk | sum(w_i^2 * sigma^2_epsilon_i) | Security-specific risk |

## Worked Examples

### Example 1: Parametric 95% VaR
**Given:** A $1,000,000 equity portfolio with annualized volatility of 15%.

**Calculate:** 1-day 95% parametric VaR (252 trading days, zero expected daily return).

```
sigma_daily = 0.15 / sqrt(252) = 0.00945
VaR = $1,000,000 * 1.645 * 0.00945 = $15,545
```

Interpretation: There is a 5% chance of losing more than $15,545 in a single day under normal market conditions.

### Example 2: Monte Carlo VaR
**Given:** 60% equities (mu 10%, sigma 18%), 40% bonds (mu 4%, sigma 5%), correlation -0.2, portfolio $1,000,000.

1. Covariance matrix:
```
Sigma = | 0.0324  -0.0018 |
        | -0.0018  0.0025 |
```
2. Cholesky decomposition of Sigma → L.
3. Simulate 10,000 scenarios: z ~ N(0, I), r = mu + L*z, R_p = w' * r.
4. P&L = $1,000,000 * R_p.
5. Sort; the 500th worst (5th percentile) is the 95% VaR.

Analytical benchmark:
```
sigma_p = sqrt(0.6^2*0.0324 + 0.4^2*0.0025 + 2*0.6*0.4*(-0.0018)) = 10.58%
VaR_95% = $1,000,000 * 1.645 * 0.1058 = $174,090
```

The Monte Carlo result should converge to approximately this value under a multivariate normal assumption.

### Example 3: Expected Shortfall
If the worst 500 of 10,000 scenarios average a $225,000 loss, then 95% CVaR = $225,000 — about 29% worse than the $174,090 VaR, showing how severe the tail is.

## Common Pitfalls
- **VaR says nothing about tail shape:** Always compute CVaR alongside VaR.
- **Parametric VaR assumes normality:** Returns have fat tails and skew; parametric VaR underestimates tail risk. Use Monte Carlo with fat-tailed distributions (e.g., Student-t) or historical simulation.
- **Correlation breakdown in crises:** Correlations spike toward 1.0 in stress. Stress tests should use crisis-period correlations.
- **Lookback window:** Too short is noisy; too long mixes regimes. 1-3 years of daily data, or EWMA-weighted covariances, is a common compromise.
- **Absolute vs relative VaR:** Absolute VaR includes expected return; relative excludes it. Matters for longer horizons.
- **Square-root-of-time scaling:** Assumes i.i.d. returns; inaccurate with volatility clustering.

Research/educational output. Not financial advice.