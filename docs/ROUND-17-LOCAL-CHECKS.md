# Round 17 local checks

**Review date:** 2026-11-27. **Branch:** `super/round-17`, based on Round 16 tip `a0135be`. Local work only; no push or deployment. No live finance feed/account, credentials, or execution path was used.

## Finance throughput baseline

Node `v22.19.0`; 50,000 deterministic synthetic OHLCV observations (trend plus two sine components). Each operation had one unmeasured warm-up, then three timed runs; the reported time is the median of those three, and throughput is `50,000 × 1,000 / median milliseconds`. Periods: SMA/EMA 20, RSI/ATR 14, MACD 12/26/9, Bollinger 20 with two standard deviations, and SMA crossover fast/slow 20/50 with one synthetic unit per signal.

| Operation | Median of 3 (ms) | Throughput (bars/s) |
| --- | ---: | ---: |
| SMA | 1.622 | 30,825,247 |
| EMA | 1.429 | 34,998,394 |
| RSI | 4.867 | 10,272,473 |
| MACD | 9.527 | 5,248,399 |
| ATR | 5.927 | 8,436,360 |
| Bollinger bands | 10.424 | 4,796,456 |
| SMA crossover backtest | 234.780 | 212,966 |

The `tools/check-bench.mjs` gate now includes all seven 50,000-bar workloads. Each uses one warm-up and three measured samples (so `p50Ms` is the median-of-three); generous mean and p95 ceilings are in `bench/budgets.json` to absorb runtime/GC noise. The first gate run passed **50/50 metrics**. Its measured finance `(mean / p50 / p95 ms)` values were SMA `2.6025 / 1.5074 / 5.4383`, EMA `0.7342 / 0.7268 / 0.7876`, RSI `4.8937 / 6.2378 / 7.1679`, MACD `16.4927 / 12.1947 / 33.6518`, ATR `6.1976 / 6.4803 / 6.5878`, Bollinger `7.1481 / 9.4040 / 9.8007`, and SMA backtest `229.4424 / 242.6741 / 271.8769`. Timings vary between runs; these are local measurements, not a performance guarantee.

## Round 17 work log

Further package checks, source dispositions, hashes, browser results, risks, and next-round recommendation will be appended after their scoped validation completes.
