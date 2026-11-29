# Model rizika portfolia — VaR, Expected Shortfall a stress testy

Kolik může ztratit smíšené portfolio za **1 000 000 Kč**? Projekt to měří čtyřmi metodami Value-at-Risk, zpětně ověřuje, jestli by předpovědi obstály (backtest s formálními statistickými testy), a přehrává historické i hypotetické krize.

Všechna čísla jsou v korunách: ETF obchodovaná v USA jsou přepočtená denním kurzem USD/CZK, takže výsledek zahrnuje i měnové riziko.

**Data:** denní ceny očištěné o dividendy, 1. 12. 2020 – 27. 11. 2026 (1 505 obchodních dní), Yahoo Finance.

## Portfolio

| Aktivum | Váha | Roční volatilita (v Kč) | Příspěvek k VaR 99 %, 1 den, parametrický s nulovým průměrem (Kč) | Podíl na riziku |
|---|---|---|---|---|
| Americké akcie (SPY) | 35 % | 18,3 % | 8 408 | 49,8 % |
| Evropské akcie (VGK) | 15 % | 17,7 % | 3 344 | 19,8 % |
| ČEZ (CEZ.PR) | 10 % | 23,5 % | 1 074 | 6,3 % |
| Komerční banka (KOMB.PR) | 10 % | 22,2 % | 1 194 | 7,1 % |
| Americké dluhopisy (AGG) | 20 % | 10,0 % | 1 573 | 9,3 % |
| Zlato (GLD) | 10 % | 19,1 % | 1 308 | 7,7 % |

Portfolio: průměrný roční výnos **13,3 %**, volatilita **11,5 %**, největší propad **−10,9 %**.

## Hlavní zjištění

1. **Tlusté chvosty jsou důležité.** Historický jednodenní VaR na 99 % je **20 577 Kč**, model s normálním rozdělením dává jen **16 378 Kč**. Monte Carlo se Studentovým t-rozdělením (odhadnuté ν = 3,88) většinu rozdílu dorovná a sedí s historickým Expected Shortfall (26 733 vs. 26 590 Kč).
2. **Riziko ≠ kapitál.** Americké akcie tvoří 35 % peněz, ale **50 % rizika**; dluhopisy 20 % peněz, ale jen 9 % rizika.
3. **Historický VaR z 250 dní reaguje příliš pomalu.** Za 1 255 dní mimo vzorek byl překročen **22×**, očekávat se dalo 12,6× (Kupiecův test p = 0,015, zamítnuto na 5 %). Normální model dopadl hůř: 28 překročení (p < 0,001). Překročení se výrazně neshlukovala (Christoffersenův test p = 0,399). Za posledních 250 dní je historický model v basilejské **zelené** zóně, normální ve **žluté**.
4. **Koruna je skrytý rizikový faktor.** Samotné posílení koruny o 10 % stojí 8 %, protože 80 % portfolia je v dolarových aktivech.

## VaR / Expected Shortfall (Kč, VaR / ES)

| Horizont a spolehlivost | Historická simulace | Parametrický (normální) | Monte Carlo normální | Monte Carlo Student-t |
|---|---|---|---|---|
| 1 den, 95 % | 10 508 / 16 439 | 11 427 / 14 462 | 11 460 / 14 478 | 10 320 / 16 013 |
| 1 den, 99 % | 20 577 / 26 590 | 16 378 / 18 839 | 16 366 / 18 766 | 18 707 / 26 733 |
| 10 dní, 95 % | 25 659 / 39 443 | 32 554 / 42 154 | 32 346 / 42 103 | 31 060 / 43 115 |
| 10 dní, 99 % | 47 577 / 56 655 | 48 211 / 55 996 | 48 187 / 56 030 | 49 513 / 62 363 |

## Stress testy (zisk/ztráta při dnešních vahách)

| Scénář | Typ | Zisk/ztráta (Kč) | Zisk/ztráta (%) |
|---|---|---|---|
| Inflace a růst sazeb 2022 (3. 1. – 12. 10. 2022) | historický | −90 684 | −9,1 % |
| Celní šok v dubnu 2025 (2. – 8. 4. 2025) | historický | −74 838 | −7,5 % |
| Nejhorší den ve vzorku (4. 4. 2025) | historický | −40 577 | −4,1 % |
| Krach akcií (−30 %), koruna oslabí o 5 % | hypotetický | −160 950 | −16,1 % |
| Koruna posílí vůči dolaru o 10 % | hypotetický | −80 000 | −8,0 % |
| Sazby +200 bazických bodů | hypotetický | −82 000 | −8,2 % |
| Stagflace | hypotetický | −73 915 | −7,4 % |

Hypotetické šoky jsou předpoklady zapsané v `portfolio_risk.py` (`HYPOTHETICAL`), ne předpovědi.

## Monte Carlo na jeden rok (Student-t)

5. percentil 939 939 Kč · medián 1 135 504 Kč · 95. percentil 1 375 348 Kč · pravděpodobnost ztráty 13 %.

## Grafy

![Hodnota a propad](outputs/01_value_drawdown.png)
![Rozdělení zisku a ztráty](outputs/02_pnl_distribution.png)
![Korelace](outputs/03_correlation.png)
![Podíl na riziku](outputs/04_risk_contribution.png)
![Backtest](outputs/05_backtest.png)
![Monte Carlo na jeden rok](outputs/06_mc_one_year.png)

## Metody

- **Historická simulace:** empirický kvantil denních zisků a ztrát; desetidenní horizont z překrývajících se složených výnosů.
- **Parametrická metoda:** normální rozdělení s výběrovým vektorem průměrů a kovarianční maticí; ES z uzavřeného vzorce.
- **Monte Carlo:** 100 000 scénářů přes Choleského rozklad; varianta se Studentovým t-rozdělením škáluje vícerozměrné normální rozdělení náhodným číslem z χ², stupně volnosti jsou odhadnuté metodou maximální věrohodnosti.
- **Příspěvek k VaR:** Eulerova alokace, takže příspěvky dávají v součtu přesně celkový VaR.
- **Backtest:** klouzavé okno 250 dní, předpověď VaR 99 % na další den; Kupiecův test podílu selhání a Christoffersenův test nezávislosti; basilejský semafor.
- **Testy:** `test_portfolio_risk.py` ověřuje model na učebnicových příkladech (parametrický VaR 15 545, VaR dvou aktiv, konvergence Monte Carlo, Kupiecův test) a čtení dat z Yahoo.

## Omezení

- Očekávané výnosy pocházejí ze silného období 2020–2026, takže roční simulace je optimistická; VaR na krátkém horizontu na nich skoro nezávisí.
- Kurz USD/CZK z Yahoo se občas jednotlivé dny neaktualizuje a je zaznamenaný v jiný čas než závěrečné ceny v USA, což přidává šum do výnosů v korunách.
- Kovariance jsou za celé období konstantní; model EWMA nebo GARCH by reagoval rychleji (viz backtest).
- Model nezahrnuje transakční náklady, daně ani rebalancování.

## Jak to spustit

```bash
pip install -r requirements.txt
python portfolio_risk.py                 # přiložená data (data/ceny.csv)
python portfolio_risk.py --source yahoo  # čerstvé ceny z Yahoo
python -m pytest -q
```

Vzdělávací projekt, ne investiční doporučení.

## Další projekty v tomto repozitáři

- [Kalkulačka investičního bytu](nemovitosti/README.md) – výnosy, DSCR, IRR a NPV s hypotékou i bez, české zdanění nájmu, stress testy a srovnání s ETF na S&P 500.
- [Finanční skilly pro Clauda](skilly/index.md) – ocenění firmy, budoucí riziko portfolia a diverzifikace.
