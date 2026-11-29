# Kalkulačka investičního bytu (Česko)

Vyplatí se konkrétní byt na pronájem **v dnešních číslech**, a ne jen při sázce na levnější hypotéky? Nástroj vezme jeden byt (`byt.yaml`) a spočítá výnosy, cash flow, krytí splátek, IRR a NPV s hypotékou i bez ní, českou daň z nájmu, stress testy a férové srovnání s vložením stejných peněz do ETF na S&P 500.

```bash
pip install -r ../requirements.txt
python kalkulacka.py            # načte byt.yaml, výsledky zapíše do outputs/
python kalkulacka.py muj.yaml   # jiný byt; chybějící údaje doplní výchozí hodnoty
python -m pytest -q             # 10 testů
```

## Vzorový byt: novostavba 2+kk, 55 m², Brno

Tržní údaje jsou z aktuálních zdrojů (29. 11. 2026), ostatní jsou předpoklady uvedené v `byt.yaml`:

| Vstup | Hodnota | Zdroj |
|---|---|---|
| Cena | 7 953 000 Kč (144 600 Kč/m²) | Průměrná prodejní cena novostaveb v Brně, 2. čtvrtletí 2026 (Trikaya) |
| Nájem | 23 155 Kč měsíčně (421 Kč/m²) | Deloitte Rent Index, Brno, 3. čtvrtletí 2026 |
| Hypotéka | LTV 70 %, 6,03 %, fixace 5 let, 30 let | Swiss Life Hypoindex, listopad 2026 (fixace 5 let); limit ČNB pro investiční hypotéky LTV 70 % od 1. 4. 2026 |
| Neobsazenost | 4,5 % | Obsazenost 95,5 %, kterou uvádí investor Martin Vohralík |
| Růst nájmu / ceny, inflace | 3 % / 3 % / 2,5 % | Předpoklad |
| Horizont | 10 let, pak prodej (náklady na prodej 3 %) | Předpoklad |

## Výsledky

| Ukazatel | Hodnota |
|---|---|
| Celkové náklady (cena, poplatky, vybavení) | 8 123 000 Kč |
| Vlastní hotovost / hypotéka | 2 555 900 / 5 567 100 Kč |
| Hrubý / čistý výnos | **3,49 % / 2,80 %** |
| Splátka hypotéky v 1. roce | 33 485 Kč měsíčně |
| Cash flow po dani v 1. roce | **−14 503 Kč měsíčně** (cash-on-cash −6,8 %) |
| DSCR v 1. roce | **0,57** (nájem pokryje 57 % splátky) |
| IRR s hypotékou / bez | **4,46 % / 5,32 %** → páka stojí 0,86 p. b. |
| NPV při 6 %, s hypotékou / bez | −428 672 / −450 255 Kč |
| Daň z nájmu za 10 let | 0 Kč se skutečnými výdaji vs. 319 411 Kč s paušálem 30 % |
| Prodej po 10 letech | hodnota 10 688 167 Kč, zbývá splatit 4 662 595 Kč, osvobozeno od daně |

### Hlavní zjištění

1. **Záporná finanční páka.** Hypotéka stojí 6,03 %, ale byt bez úvěru vydělává 5,3 %, takže půjčka výnos *snižuje*. Páka pomáhá jen tehdy, když aktivum vynáší víc, než stojí dluh.
2. **Byt potřebuje v 1. roce ~14 500 Kč měsíčně z vlastní kapsy**, za 10 let zhruba 1,4 milionu Kč. Většina výnosu přichází až z růstu ceny při prodeji.
3. **Stejné peněžní toky do ETF vycházejí lépe.** Kdyby každá koruna vložená do bytu (2,56 mil. hned plus všechny měsíční doplatky) šla místo toho do ETF na S&P 500, investor by skončil s **12,3 mil. Kč** při historickém výnosu 2020–2026 v korunách (14,3 % ročně, neobvykle silné období), nebo s **6,8 mil. Kč** při konzervativních 7 %, proti **5,6 mil. Kč** z bytu.
4. **Skutečné výdaje porazí paušál 30 %:** úroky z hypotéky a odpisy (odpisová skupina 5, 30 let) srazí zisk z nájmu na nulu a ušetří asi 319 000 Kč na dani.
5. **Největší riziko je prodejní cena.** O 15 % nižší cena při prodeji sníží IRR ze 4,5 % na 0,6 %; všechny čtyři stresy najednou ho stáhnou do záporu.

### Stress testy

| Scénář | IRR | NPV při 6 % (Kč) | Cash flow v 1. roce (Kč měsíčně) | Nejhorší rok (Kč měsíčně) | Min. DSCR |
|---|---|---|---|---|---|
| Základní scénář | 4,46 % | −428 672 | −14 503 | −14 503 | 0,57 |
| Úrok +2 p. b. po refixaci (6. rok) | 3,23 % | −746 148 | −14 503 | −18 039 | 0,55 |
| Nájem −10 % | 3,71 % | −638 380 | −16 603 | −16 603 | 0,50 |
| 3 měsíce bez nájemníka (1. rok) | 4,25 % | −490 929 | −20 002 | −20 002 | 0,40 |
| Cena při prodeji −15 % | 0,58 % | −1 297 048 | −14 503 | −14 503 | 0,57 |
| Všechny čtyři najednou | −2,08 % | −1 880 261 | −21 553 | −21 553 | 0,36 |

### Citlivost IRR na kupní cenu a nájem

| | nájem −20 % | nájem −10 % | nájem ±0 | nájem +10 % | nájem +20 % |
|---|---|---|---|---|---|
| cena −20 % | 4,1 % | 5,1 % | 6,0 % | 7,0 % | 7,9 % |
| cena −10 % | 3,5 % | 4,3 % | 5,1 % | 6,0 % | 6,8 % |
| cena ±0 | 3,0 % | 3,7 % | 4,5 % | 5,2 % | 6,0 % |
| cena +10 % | 2,5 % | 3,2 % | 3,9 % | 4,6 % | 5,3 % |
| cena +20 % | 2,2 % | 2,8 % | 3,4 % | 4,0 % | 4,7 % |

Aby byt překonal požadovaný výnos 6 %, musel by se při dnešním nájmu koupit asi o 20 % pod brněnským průměrem, nebo pronajímat asi o 20 % dráž.

## Grafy

![Vlastní kapitál v čase](outputs/01_equity.png)
![Cash flow](outputs/02_cash_flow.png)
![Citlivost](outputs/03_sensitivity.png)

## Checklist před koupí

Kritéria Martina Vohralíka. Každou položku po ověření označ v `byt.yaml` jako `true`; nástroj vypíše, co ještě zbývá: technický stav, právní rizika, možnost změnit dispozici, daňové odpisy, financování připravené předem.

## Metoda

- **Hypotéka:** měsíční anuita; při změně sazby po refixaci se splátka přepočítá na zbývající dobu splatnosti. Volitelně úvěr ze stavebního spoření (`building_savings_loan`).
- **Cash flow:** nájem × (1 − neobsazenost) minus fond oprav, pojištění, daň z nemovitosti (rostou s inflací), správa a údržba (% z nájmu), minus splátky hypotéky a daň.
- **DSCR** = čistý provozní příjem / splátky hypotéky. **Cash-on-cash** = cash flow po dani v 1. roce / vlastní hotovost.
- **IRR / NPV:** −vlastní hotovost na začátku, roční peněžní toky a na konci prodejní cena minus náklady na prodej, zbývající dluh a daň z prodeje.
- **Vliv páky:** stejný byt koupený celý za hotové.
- **Srovnání s ETF:** stejná vlastní hotovost jde do ETF a každý průběžný peněžní tok bytu se zrcadlí (doplatky se dokoupí, přebytky prodají), takže obě strategie dávají investorovi do prodeje stejné peníze; pak se porovná konečný majetek. Výnos z `../data/ceny.csv` (SPY × USD/CZK, dividendy reinvestované) minus 0,2 % ročně za srážkovou daň z dividend.

### Použitá česká daňová pravidla (platná pro rok 2026)

- Příjmy z nájmu, § 9 zákona o daních z příjmů (ZDP), sazba 15 % (23 % nad základ daně 1 762 812 Kč):
  - **paušální výdaje** 30 % z nájmu, nejvýše 600 000 Kč ročně; nic dalšího odečíst nelze;
  - **skutečné výdaje**: provozní náklady, úroky z hypotéky, odpisy budovy — odpisová skupina 5, 30 let, rovnoměrně 1,4 % v 1. roce a 3,4 % v dalších letech; pozemek se neodpisuje (`land_share`); poplatky při koupi a rekonstrukce se přičítají ke vstupní ceně; položky do 80 000 Kč (vybavení) jdou rovnou do výdajů;
  - model zvolí levnější způsob pro celý horizont; ztráta z nájmu se převádí 5 let dopředu (§ 34) a pro opatrnost se nezapočítává proti jiným příjmům.
- **Prodej bytu:** osvobozený po splnění časového testu 10 let (byty nabyté od roku 2021, § 4 odst. 1 písm. b)); jinak se daní zisk nad odepsanou pořizovací cenou.
- **ETF:** zisk je osvobozený po 3 letech (§ 4 odst. 1 písm. w)) nebo když hrubé příjmy z prodeje za rok nepřesáhnou 100 000 Kč.
- Daň z nabytí nemovitých věcí byla v roce 2020 zrušena; daň z nemovitých věcí závisí na obci a zadává se jako vstup.

## Omezení

- Nájem a cena jsou celoměstské průměry (index nájmů míchá starší byty a novostavby); konkrétní byt se může hodně lišit. Uprav `byt.yaml`.
- Tempa růstu jsou konstantní předpoklady; historický výnos ETF 14,3 % pochází ze silného období 2020–2026, proto je tu i varianta 7 %.
- Model nepočítá s DPH, sociálním a zdravotním pojištěním (příjmy z nájmu podle § 9 se jimi nezatěžují), poplatky za předčasné splacení při refixaci ani s měsíci bez nájmu mimo stress test.
- Osvobození po 10 letech předpokládá, že se prodej uzavře těsně po 10. výročí (zákon říká „přesáhne 10 let“).
- Jde o výpočet, ne o investiční ani daňové doporučení.

## Zdroje

- [Swiss Life Hypoindex, listopad 2026 – Měšec.cz](https://www.mesec.cz/aktuality/hypoteky-v-listopadu-zdrazily-na-5-96-rust-trva-osm-mesicu/)
- [Deloitte Rent Index, 3. čtvrtletí 2026 – Kurzy.cz](https://zpravy.kurzy.cz/882787-najmy-opet-zdrazuji-nejvice-v-usti-nad-labem-a-brne-praha-se-dostala-na-476-korun-za-metr/)
- [Trikaya: nové byty v Brně, 2. čtvrtletí 2026 – Kurzy.cz](https://zpravy.kurzy.cz/868404-trikaya-prodeje-novych-bytu-v-brne-mezirocne-vzrostly-o-40-procent-nabidka-se-za-rok-temer/)
- [Limity ČNB pro investiční hypotéky – ČTK](https://www.ceskenoviny.cz/zpravy/cnb-zprisnila-limity-hypotek-na-investicni-byty-analytici-velke-dopady-necekaji/2753025)
- [Finanční správa: pronajímatel](https://financnisprava.gov.cz/cs/dane/dane/dan-z-prijmu/fyzicke-osoby/pronajimatel)
- [BusinessInfo: paušální vs. skutečné výdaje u nájmu](https://www.businessinfo.cz/clanky/zdaneni-prijmu-z-najmu-pausalni-vydaje-nejsou-vzdy-nejvyhodnejsi/)
- [Crowe: změny v osvobození investic 2026](https://www.crowe.com/cz/cs-cz/news/zmena-v-limitech-pro-osvobozeni-u-investic)
