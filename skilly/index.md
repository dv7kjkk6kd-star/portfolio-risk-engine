---
layout: default
title: Finance Skills for Claude
---

# Finance Skills for Claude

Three skills that turn Claude into a finance analyst: it reads the task, downloads real data and computes the answer in Python instead of guessing from memory. Each skill is a single `SKILL.md` file that Claude loads when a question matches it, and replies in the user's language. Adapted from two MIT-licensed collections, [himself65/finance-skills](https://github.com/himself65/finance-skills) and [joellewis/finance_skills](https://github.com/joellewis/finance_skills).

| Skill | What it answers | Methods |
|---|---|---|
| [company-valuation](https://github.com/{{ site.github.repository_nwo }}/blob/main/.claude/skills/company-valuation/SKILL.md) | What is this company worth? Is the stock over- or undervalued? | DCF (WACC, terminal value), peer multiples (EV/EBITDA, P/E), sum-of-the-parts, sensitivity table, bull / base / bear scenarios |
| [forward-risk](https://github.com/{{ site.github.repository_nwo }}/blob/main/.claude/skills/forward-risk/SKILL.md) | How much could my portfolio lose? | Value-at-Risk, Expected Shortfall, Monte Carlo, stress tests, risk decomposition by position |
| [diversification](https://github.com/{{ site.github.repository_nwo }}/blob/main/.claude/skills/diversification/SKILL.md) | Are my holdings really diversified? | Correlations, efficient frontier, minimum-variance portfolio, diversification ratio, risk contributions |

The [portfolio risk engine](../) is the full version of the *forward-risk* skill: the same methods built out as a tested Python model with backtesting.

## How to use them

Copy a skill folder into `.claude/skills/` of your project (Claude Code) or upload it as a skill in Claude, then ask in plain words, for example:

- "What is ČEZ worth? Build a DCF."
- "How much can my 1 million CZK portfolio lose in a bad month?"
- "Is SPY, VGK and gold actually diversified?"
