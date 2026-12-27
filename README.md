# Last-Line Deduper

[![make.fun](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg)](https://make.fun/c/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/hioraeriska/deduper36db-v1/rank.svg)](https://make.fun/c/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/hioraeriska/deduper36db-v1/reward.svg)](https://make.fun/c/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)

Keeps one copy of every distinct line of the input file: the copy at
the line's last occurrence, in the order of those last places.
Lines end at LF only and are compared byte for byte.

`main.ts` (Node.js 22, built-in modules only) reads the single `.in`
file from `MAKEFUN_INPUT_DIR` (fallback `/input`) and writes the
matching `.out` file to `MAKEFUN_OUTPUT_DIR` (fallback `/output`).
It works on raw bytes: short lines are packed exactly into two
32-bit words in an open-addressing table, longer lines are keyed by
a whole-line hash with a byte-for-byte compare on every hash match,
and kept lines are compacted in place in whole runs.
