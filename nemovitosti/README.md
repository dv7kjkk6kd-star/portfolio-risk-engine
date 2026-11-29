# Buy-to-Let Apartment Calculator (Czech Republic)

Does a specific rental apartment pay off **on today's numbers**, not on a bet that mortgages get cheaper? This tool takes one flat (`byt.yaml`) and computes yields, cash flow, debt coverage, IRR and NPV with and without a mortgage, Czech rental income tax, stress tests, and a fair comparison with putting the same money into an S&P 500 ETF.

```bash
pip install -r ../requirements.txt
python kalkulacka.py            # reads byt.yaml, writes outputs/
python kalkulacka.py my.yaml    # any other flat; missing keys fall back to defaults
python -m pytest -q             # 10 tests
```

## Sample flat: new-build 2+kk, 55 m², Brno

Market inputs are taken from current sources (29 Nov 2026), everything else is a stated assumption in `byt.yaml`:

| Input | Value | Source |
|---|---|---|
| Price | 7 953 000 CZK (144 600 CZK/m²) | Average sale price of new flats in Brno, Q2 2026 (Trikaya) |
| Rent | 23 155 CZK/month (421 CZK/m²) | Deloitte Rent Index, Brno, Q3 2026 |
| Mortgage | 70 % LTV, 6.03 %, 5-year fixation, 30 years | Swiss Life Hypoindex, November 2026 (5-year fixation); CNB buy-to-let limit LTV 70 % from 1 Apr 2026 |
| Vacancy | 4.5 % | 95.5 % occupancy, as reported by investor Martin Vohralík |
| Rent / price growth, inflation | 3 % / 3 % / 2.5 % | Assumption |
| Horizon | 10 years, then sale (3 % selling costs) | Assumption |

## Results

| Metric | Value |
|---|---|
| Total cost (price, fees, furnishing) | 8 123 000 CZK |
| Own cash / mortgage | 2 555 900 / 5 567 100 CZK |
| Gross yield / net yield | **3.49 % / 2.80 %** |
| Mortgage payment, year 1 | 33 485 CZK/month |
| Cash flow after tax, year 1 | **−14 503 CZK/month** (cash-on-cash −6.8 %) |
| DSCR, year 1 | **0.57** (rent covers 57 % of the mortgage) |
| IRR with mortgage / without | **4.46 % / 5.32 %** → leverage costs 0.86 pp |
| NPV at 6 %, with / without mortgage | −428 672 / −450 255 CZK |
| Rental tax over 10 years | 0 CZK with actual expenses vs 319 411 CZK with the 30 % flat rate |
| Sale after 10 years | 10 688 167 CZK value, 4 662 595 CZK loan left, tax-exempt |

### Key findings

1. **Negative leverage.** The mortgage costs 6.03 % while the flat earns 5.3 % unlevered, so borrowing *lowers* the return. Leverage only helps when the asset yields more than the debt.
2. **The flat needs ~14 500 CZK a month from your pocket** in year 1, about 1.4 million CZK over 10 years. Most of the return comes from price growth at exit.
3. **Same cash flows into an ETF win.** If every koruna put into the flat (2.56 M upfront plus all monthly top-ups) went into an S&P 500 ETF instead, the investor would end with **12.3 M CZK** at the 2020–2026 historical return in CZK (14.3 % p.a., an unusually strong period) or **6.8 M CZK** at a conservative 7 %, against **5.6 M CZK** from the flat.
4. **Actual expenses beat the 30 % flat rate**: mortgage interest plus depreciation (group 5, 30 years) push the rental profit to zero, saving about 319 000 CZK of tax.
5. **The exit price is the biggest risk.** A 15 % lower sale price cuts IRR from 4.5 % to 0.6 %; all four stresses together make it negative.

### Stress tests

| Scenario | IRR | NPV @ 6 % (CZK) | Cash flow yr 1 (CZK/month) | Worst year (CZK/month) | Min DSCR |
|---|---|---|---|---|---|
| Base case | 4.46 % | −428 672 | −14 503 | −14 503 | 0.57 |
| Rate +2 pp after refixing (year 6) | 3.23 % | −746 148 | −14 503 | −18 039 | 0.55 |
| Rent −10 % | 3.71 % | −638 380 | −16 603 | −16 603 | 0.50 |
| 3 months without a tenant (year 1) | 4.25 % | −490 929 | −20 002 | −20 002 | 0.40 |
| Price −15 % at exit | 0.58 % | −1 297 048 | −14 503 | −14 503 | 0.57 |
| All four at once | −2.08 % | −1 880 261 | −21 553 | −21 553 | 0.36 |

### IRR sensitivity to purchase price and rent

| | rent −20 % | rent −10 % | rent ±0 | rent +10 % | rent +20 % |
|---|---|---|---|---|---|
| price −20 % | 4.1 % | 5.1 % | 6.0 % | 7.0 % | 7.9 % |
| price −10 % | 3.5 % | 4.3 % | 5.1 % | 6.0 % | 6.8 % |
| price ±0 | 3.0 % | 3.7 % | 4.5 % | 5.2 % | 6.0 % |
| price +10 % | 2.5 % | 3.2 % | 3.9 % | 4.6 % | 5.3 % |
| price +20 % | 2.2 % | 2.8 % | 3.4 % | 4.0 % | 4.7 % |

To beat the 6 % discount rate, the flat would need to be bought ~20 % below the Brno average at today's rent, or rented ~20 % above it.

## Charts

![Equity over time](outputs/01_equity.png)
![Cash flow](outputs/02_cash_flow.png)
![Sensitivity](outputs/03_sensitivity.png)

## Pre-purchase checklist

Martin Vohralík's criteria. Mark each item `true` in `byt.yaml` once verified; the tool prints what is still open: technical condition, legal risks, option to change the layout, tax depreciation, financing arranged in advance.

## Method

- **Mortgage:** monthly annuity; the payment is recalculated over the remaining term when the rate changes at refixing. Optional building-savings loan (`building_savings_loan`).
- **Cash flow:** rent × (1 − vacancy) minus repair fund, insurance, property tax (growing with inflation), management and maintenance (% of rent), minus mortgage payments and tax.
- **DSCR** = net operating income / mortgage payments. **Cash-on-cash** = year-1 cash flow after tax / own cash.
- **IRR / NPV:** −own cash at t0, yearly cash flows, and sale price minus selling costs, remaining loan and sale tax at the horizon.
- **Leverage effect:** the same flat bought all-cash.
- **ETF comparison:** the same own cash goes into the ETF and every interim cash flow of the flat is mirrored (top-ups bought, payouts sold), so both strategies give the investor identical cash until the exit; then the final wealth is compared. Return from `../data/ceny.csv` (SPY × USD/CZK, dividends reinvested) minus 0.2 % a year for dividend withholding tax.

### Czech tax rules used (valid for 2026)

- Rental income, § 9 Income Tax Act (ZDP), 15 % rate (23 % above 1 762 812 CZK of tax base):
  - **flat-rate expenses** 30 % of rent, capped at 600 000 CZK a year; nothing else deductible;
  - **actual expenses**: operating costs, mortgage interest, depreciation of the building — depreciation group 5, 30 years, straight-line 1.4 % in year 1 and 3.4 % afterwards; land is not depreciated (`land_share`); purchase fees and renovation enter the depreciable value; items up to 80 000 CZK (furnishing) are expensed at once;
  - the model picks the cheaper method for the whole horizon; a rental loss is carried forward for 5 years (§ 34) and, conservatively, not offset against other income.
- **Sale of the flat:** exempt after the 10-year time test (flats acquired from 2021, § 4(1)(b)); otherwise the gain over the depreciated cost is taxed.
- **ETF:** gains exempt after 3 years (§ 4(1)(w)) or when gross sales in a year are at most 100 000 CZK.
- The real estate acquisition tax was abolished in 2020; property tax depends on the municipality and is an input.

## Limitations

- Rent and price come from city-wide averages (the rent index mixes old and new flats); a specific flat can differ a lot. Change `byt.yaml`.
- Growth rates are constant assumptions; the ETF's 14.3 % historical return comes from a strong 2020–2026 period, hence the 7 % variant.
- No VAT, no social or health insurance (rental income under § 9 carries none), no early-repayment fees at refixing, no rent-free periods except the stress test.
- The 10-year exemption assumes the sale closes just after the 10th anniversary (the law says "more than 10 years").
- A calculation, not investment or tax advice.

## Sources

- [Swiss Life Hypoindex, November 2026 – Měšec.cz](https://www.mesec.cz/aktuality/hypoteky-v-listopadu-zdrazily-na-5-96-rust-trva-osm-mesicu/)
- [Deloitte Rent Index Q3 2026 – Kurzy.cz](https://zpravy.kurzy.cz/882787-najmy-opet-zdrazuji-nejvice-v-usti-nad-labem-a-brne-praha-se-dostala-na-476-korun-za-metr/)
- [Trikaya: new flats in Brno, Q2 2026 – Kurzy.cz](https://zpravy.kurzy.cz/868404-trikaya-prodeje-novych-bytu-v-brne-mezirocne-vzrostly-o-40-procent-nabidka-se-za-rok-temer/)
- [CNB limits for buy-to-let mortgages – ČTK](https://www.ceskenoviny.cz/zpravy/cnb-zprisnila-limity-hypotek-na-investicni-byty-analytici-velke-dopady-necekaji/2753025)
- [Financial Administration: landlords](https://financnisprava.gov.cz/cs/dane/dane/dan-z-prijmu/fyzicke-osoby/pronajimatel)
- [BusinessInfo: flat-rate vs actual expenses on rental income](https://www.businessinfo.cz/clanky/zdaneni-prijmu-z-najmu-pausalni-vydaje-nejsou-vzdy-nejvyhodnejsi/)
- [Crowe: changes to investment exemptions 2026](https://www.crowe.com/cz/cs-cz/news/zmena-v-limitech-pro-osvobozeni-u-investic)
