<!-- Copyright (c) the project owner -->
# Synthetic finance fixtures

`@open-instinct/finance-fixtures` is a dependency-free, in-memory data catalog for offline software tests and examples. The eight built-in records are immutable and every one is labeled `synthetic-fixture`; no live market data, exchange feed, real symbol, currency, account or user data is included.

```ts
import { getFinanceFixture, listFinanceFixtures } from "@open-instinct/finance-fixtures";

const bars = getFinanceFixture("ohlcv-gap-and-fade");
const quotes = listFinanceFixtures("quotes");
```

`getFinanceFixture(id)` returns the immutable object or `undefined`. `listFinanceFixtures()` returns all fixtures in stable order; pass `"ohlcv"`, `"quotes"`, `"execution"` or `"cash-ledger"` to filter by kind. See [`packages/finance-fixtures/README.md`](../packages/finance-fixtures/README.md) for the package-level API and caveats.

## Included records

| ID | Kind | Test shape |
| --- | --- | --- |
| `ohlcv-trend-pullback` | OHLCV | Gradual rise with a small pullback. |
| `ohlcv-gap-and-fade` | OHLCV | Opening gap followed by a reversal. |
| `ohlcv-volatility-burst` | OHLCV | Quiet steps followed by larger ranges and volume. |
| `ohlcv-stale-zero-volume` | OHLCV | Repeated prices, zero volume, then renewed activity. |
| `ohlcv-sparse-steps` | OHLCV | Valid increasing observations with missing ordinal steps. |
| `quotes-wide-spread` | Quotes | Uncrossed bid/ask snapshots including a wide spread. |
| `execution-next-step-partial-fill` | Execution events | Prewritten later-eligible limit order and partial-fill trace. |
| `ledger-fees-and-cashflows` | Cash ledger | Fictional deposits, withdrawals, fees and signed cash deltas. |

The only time key is an integer `step` in a fictional sequence, not an epoch, date or clock time. Prices and balances use arbitrary `synthetic-unit` values. The sample `SIM-*` identifiers are labels, not ticker symbols or venues.

## Safe usage boundary

The package ships data, not financial logic. It contains no technical indicators, simulator, broker, execution engine, forecast, portfolio allocation or recommendation. The fill trace is recorded test input; it is not produced by an order matcher. The samples cannot establish realistic slippage, liquidity, returns, or strategy performance and must not be used to make financial decisions.

The sources reviewed for schema ideas and their no-copy dispositions are documented in the [Round 15 Part F vendoring entry](VENDORING.md#round-15-part-f-synthetic-finance-fixtures). All fixture values are locally invented; no upstream data, source code, formula, test, benchmark or dependency was reused.
