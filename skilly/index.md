---
layout: default
title: Finanční skilly pro Clauda
---

# Finanční skilly pro Clauda

Tři skilly, se kterými Claude pracuje jako finanční analytik: přečte zadání, stáhne skutečná data a odpověď spočítá v Pythonu, místo aby hádal z paměti. Každý skill je jeden soubor `SKILL.md`, který si Claude načte, když se otázka hodí, a odpovídá v jazyce uživatele. Upraveno ze dvou sbírek pod licencí MIT: [himself65/finance-skills](https://github.com/himself65/finance-skills) a [joellewis/finance_skills](https://github.com/joellewis/finance_skills).

| Skill | Na co odpoví | Metody |
|---|---|---|
| [company-valuation](https://github.com/{{ site.github.repository_nwo }}/blob/main/.claude/skills/company-valuation/SKILL.md) | Kolik má firma hodnotu? Je akcie nadhodnocená, nebo podhodnocená? | DCF (WACC, terminální hodnota), srovnání s konkurencí (EV/EBITDA, P/E), součet částí (SOTP), citlivostní tabulka, scénáře bull / base / bear |
| [forward-risk](https://github.com/{{ site.github.repository_nwo }}/blob/main/.claude/skills/forward-risk/SKILL.md) | Kolik můžu na portfoliu ztratit? | Value-at-Risk, Expected Shortfall, Monte Carlo, stress testy, rozklad rizika podle pozic |
| [diversification](https://github.com/{{ site.github.repository_nwo }}/blob/main/.claude/skills/diversification/SKILL.md) | Je moje portfolio opravdu diverzifikované? | Korelace, efektivní hranice, portfolio s minimálním rozptylem, diverzifikační poměr, příspěvky k riziku |

[Model rizika portfolia](../) je plná verze skillu *forward-risk*: stejné metody rozpracované do otestovaného modelu v Pythonu včetně backtestu.

## Jak je použít

Zkopíruj složku skillu do `.claude/skills/` ve svém projektu (Claude Code), nebo ho nahraj jako skill v Claudovi, a pak se normálně zeptej, například:

- „Kolik má hodnotu ČEZ? Udělej DCF.“
- „Kolik může moje portfolio za milion korun ztratit za špatný měsíc?“
- „Je SPY, VGK a zlato opravdu diverzifikované?“
