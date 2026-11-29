# Nemovitosti podle Martina Vohralíka (@martinvohralik) + zadání projektu

## Kdo to je a jak investuje (shrnuto z Instagramu a Forbes.cz, listopad 2026)

Pozor: článek na Forbes.cz je placená prezentace (AdVoice), ne nezávislá analýza.
Počet bytů se v jeho zdrojích liší (250+, 300+, v biu 330+).

- Podniká 15+ let: spolumajitel sítě očních optik Doctor Optic, člen představenstva
  Broker Trust (finance), vlastní stovky bytů. Začínal se živností v 18 letech, bez kapitálu.
- „Svatá trojice“: zdravotnictví, reality, finance. Finance ho naučily peníze vydělat,
  nemovitosti je chránit a násobit (finanční páka, inflace, reálná aktiva).
- Začátek: první byt koupil na úvěr ze stavebního spoření, brzy potom celý bytový dům.
- Kupuje byty a celé bytové domy, dělá stavební úpravy a částečný development.
- Při nákupu hodnotí: technický stav, právní rizika, možnost změnit dispozice,
  daňové odpisy a možnosti financování.
- Obsazenost portfolia kolem 95,5 %. Tým: 12 lidí stavba, 4 lidé správa.
- Pravidla:
  - „Systém, financování a rozhodovací proces mít připravené předem“, aby šlo
    koupit hned, když přijde příležitost.
  - „Struktura před emocí, plán před improvizací.“
  - Největší chyba podle něj není špatně koupený byt, ale nekoupený byt.
  - Na velké věci potřebuješ tým, ne být sám.
- Konkrétní výnosy, ceny za m² ani lokality veřejně neuvádí.

Protiváha (ať to není jednostranné): jiní investoři a hypoteční experti upozorňují,
že při dnešních sazbách a cenách vycházejí výnosy z bytů slabě a že investice musí
fungovat v dnešních číslech, ne jen při sázce na levnější hypotéky.

## Zadání pro Claude Code: Kalkulačka investičního bytu (projekt do CV č. 2)

Vytvoř ve složce `nemovitosti/` nástroj v Pythonu, který na dnešních číslech spočítá,
jestli se konkrétní investiční byt v ČR vyplatí. Postav ho stejně pečlivě jako
`portfolio_risk.py` (testy, grafy, README v angličtině, výsledky v `outputs/`).

Vstupy (YAML nebo JSON soubor `byt.yaml`, s rozumnými výchozími hodnotami):
- kupní cena, poplatky (realitka, právník, odhad), rekonstrukce, vybavení
- nájem, neobsazenost (výchozí 4,5 % = obsazenost 95,5 % jako u Vohralíka),
  fond oprav, pojištění, daň z nemovitosti, správa, údržba
- hypotéka: LTV, úrok, fixace, splatnost; volitelně úvěr ze stavebního spoření
- růst nájmů a cen, inflace, horizont (výchozí 10 let)
- daně z pronájmu (§ 9 ZDP): skutečné výdaje s odpisy vs. paušál 30 %;
  pravidla ověř skillem „ucetni-a-pravnik“ a uveď, k jakému roku platí

Výstupy:
1. Hrubý a čistý výnos, cash-on-cash výnos, měsíční cash flow, DSCR
2. IRR a NPV za horizont, vliv páky (s hypotékou vs. bez)
3. Stress test: úrok po refixaci +2 p. b., pokles nájmu −10 %, 3 měsíce bez nájemníka,
   pokles ceny −15 %
4. Srovnání: stejná vlastní hotovost investovaná do ETF (např. S&P 500 v CZK,
   historické výnosy z `data/ceny.csv`), po daních
5. Checklist před koupí podle Vohralíka: technický stav, právní rizika, změna
   dispozice, odpisy, financování; nástroj vypíše, co z toho uživatel ještě neověřil
6. Graf vývoje vlastního kapitálu (equity) a cash flow v čase, citlivostní tabulka
   výnosu na cenu a nájem

Pravidla: čísla o trhu (sazby hypoték, průměrné nájmy, ceny za m²) neodhaduj z paměti,
vezmi je z aktuálních zdrojů a uveď je; jinak je nech jako vstup od uživatele.
Nejde o investiční doporučení, jen o výpočet.

Řádek do CV po dokončení: navrhni ho podle skutečných výsledků.
