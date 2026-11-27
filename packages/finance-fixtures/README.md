<!-- Copyright (c) the project owner -->
# `@open-instinct/finance-fixtures`

A small offline catalog of immutable, invented records for testing finance-shaped software. It has **no runtime dependencies** and makes no network, provider, account, or file-system calls.

```ts
import { getFinanceFixture, listFinanceFixtures } from "@open-instinct/finance-fixtures";

const ramp = getFinanceFixture("ohlcv-trend-pullback");
const quoteCases = listFinanceFixtures("quotes");
```

`getFinanceFixture` returns `undefined` for an unknown ID. `listFinanceFixtures()` returns the eight built-ins in stable order; an optional kind narrows that list. The returned objects and all nested arrays/rows are frozen. Copy a fixture yourself (for example with `structuredClone`) if a test needs a mutable copy.

## Included cases

| ID | Kind | Purpose |
| --- | --- | --- |
| `ohlcv-trend-pullback` | OHLCV | A gradual rise with one small pullback. |
| `ohlcv-gap-and-fade` | OHLCV | A fictional gap up followed by a reversal. |
| `ohlcv-volatility-burst` | OHLCV | Quiet steps followed by larger invented ranges. |
| `ohlcv-stale-zero-volume` | OHLCV | Repeated prices and zero-volume steps before activity resumes. |
| `ohlcv-sparse-steps` | OHLCV | Increasing but non-contiguous ordinal steps. |
| `quotes-wide-spread` | Quotes | Uncrossed quotes including one deliberately wide spread. |
| `execution-next-step-partial-fill` | Execution events | A recorded, fictional limit-order trace with later eligibility and partial fills. |
| `ledger-fees-and-cashflows` | Cash ledger | Deposits, withdrawals, fees and trade cash deltas in arbitrary units. |

All series use integer `step` values on a relative sequence; they contain no dates or wall-clock timestamps. `SIM-ALPHA`, `SIM-BETA`, and `SIM-BOOK` are fictional labels, not ticker symbols or venues. Numeric values are in arbitrary synthetic units, not a real currency or quote convention.

## Boundaries

This package provides **data only**. It does not contain indicators, a backtest engine, order matching, a broker adapter, portfolio advice, price predictions, or a claim that any strategy works. The execution trace is a prewritten fixture, not an execution result produced by software. Do not treat the samples as market history or use them to make financial decisions.

The fixture shapes were informed by a narrow review of open-source indicator/backtest projects; no upstream code, formulas, tests, sample rows, market data, or executable artifacts were copied. The provenance and per-file decisions are documented in [`docs/VENDORING.md`](../../docs/VENDORING.md#round-15-part-f-synthetic-finance-fixtures).
