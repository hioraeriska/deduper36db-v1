// Last-Line Deduper: keep the last copy of every distinct line, in order.
// Raw bytes throughout: a line ends at LF only, and two lines are the same
// only when every byte matches. Short lines (<= 6 bytes) are packed exactly
// into two 32-bit words and kept in an open-addressing table; longer lines
// go into a second table keyed by a whole-line hash, with a byte-for-byte
// compare on every hash match, so hash collisions can never merge lines.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = readdirSync(inDir).find((f) => f.endsWith(".in")) as string;
const buf = readFileSync(inDir + "/" + name);
const n = buf.length;

// Line start offsets, one forward pass over the bytes.
let starts = new Int32Array(Math.max(1024, (n >> 2) + 1024));
let lines = 0;
starts[lines++] = 0;
for (let i = 0; i < n; i++) {
  if (buf[i] === 10 && i + 1 < n) {
    if (lines === starts.length) {
      const next = new Int32Array(starts.length * 2);
      next.set(starts);
      starts = next;
    }
    starts[lines++] = i + 1;
  }
}
const keep = new Uint8Array(lines);

// Short-line table: exact packed key in lo/hi word pairs, hi = 0 is empty
// (hi always holds the length in its low byte, and no line is empty).
let cap = 1024;
while (cap < n / 6) cap <<= 1;
let mask = cap - 1;
let lo = new Uint32Array(cap);
let hi = new Uint32Array(cap);
let used = 0;

// Long-line table: hash, start and length per slot, hash 0 is empty.
let lcap = 1024;
while (lcap < n / 16) lcap <<= 1;
let lmask = lcap - 1;
let lh = new Int32Array(lcap);
let ls = new Int32Array(lcap);
let ll = new Int32Array(lcap);
let lused = 0;

// Walk from the last line backwards: the first time a line is met on this
// walk is its last occurrence, which is the copy that stays.
for (let k = lines - 1; k >= 0; k--) {
  const s = starts[k];
  const e = k + 1 < lines ? starts[k + 1] - 1 : n - 1;
  const len = e - s;
  if (len <= 6) {
    const klo =
      (buf[s] |
        (len > 1 ? buf[s + 1] << 8 : 0) |
        (len > 2 ? buf[s + 2] << 16 : 0) |
        (len > 3 ? buf[s + 3] << 24 : 0)) >>>
      0;
    const khi = len | (len > 4 ? buf[s + 4] << 8 : 0) | (len > 5 ? buf[s + 5] << 16 : 0);
    let h = Math.imul(klo ^ khi, 0x9e3779b1);
    h ^= h >>> 15;
    let i = h & mask;
    for (;;) {
      if (hi[i] === 0) {
        hi[i] = khi;
        lo[i] = klo;
        keep[k] = 1;
        used++;
        break;
      }
      if (hi[i] === khi && lo[i] === klo) break;
      i = (i + 1) & mask;
    }
    if (used * 10 > cap * 7) {
      const olo = lo;
      const ohi = hi;
      const ocap = cap;
      cap <<= 1;
      mask = cap - 1;
      lo = new Uint32Array(cap);
      hi = new Uint32Array(cap);
      for (let j = 0; j < ocap; j++) {
        if (ohi[j] === 0) continue;
        let hh = Math.imul(olo[j] ^ ohi[j], 0x9e3779b1);
        hh ^= hh >>> 15;
        let i2 = hh & mask;
        while (hi[i2] !== 0) i2 = (i2 + 1) & mask;
        hi[i2] = ohi[j];
        lo[i2] = olo[j];
      }
    }
  } else {
    let h = 0x811c9dc5 ^ len;
    if (len < 64) {
      let j = s;
      const e4 = e - 3;
      for (; j < e4; j += 4) {
        h = Math.imul(h ^ (buf[j] | (buf[j + 1] << 8) | (buf[j + 2] << 16) | (buf[j + 3] << 24)), 0x9e3779b1);
      }
      for (; j < e; j++) h = Math.imul(h ^ buf[j], 0x01000193);
    } else {
      for (let j = s; j < e; j++) h = Math.imul(h ^ buf[j], 0x01000193);
    }
    h ^= h >>> 13;
    if (h === 0) h = 1;
    let i = h & lmask;
    for (;;) {
      const hh = lh[i];
      if (hh === 0) {
        lh[i] = h;
        ls[i] = s;
        ll[i] = len;
        keep[k] = 1;
        lused++;
        break;
      }
      if (hh === h && ll[i] === len && buf.compare(buf, ls[i], ls[i] + len, s, e) === 0) break;
      i = (i + 1) & lmask;
    }
    if (lused * 10 > lcap * 7) {
      const oh = lh;
      const os = ls;
      const ol = ll;
      const ocap = lcap;
      lcap <<= 1;
      lmask = lcap - 1;
      lh = new Int32Array(lcap);
      ls = new Int32Array(lcap);
      ll = new Int32Array(lcap);
      for (let j = 0; j < ocap; j++) {
        if (oh[j] === 0) continue;
        let i2 = oh[j] & lmask;
        while (lh[i2] !== 0) i2 = (i2 + 1) & lmask;
        lh[i2] = oh[j];
        ls[i2] = os[j];
        ll[i2] = ol[j];
      }
    }
  }
}

// Compact the kept lines to the front of the buffer, copying whole runs of
// consecutive kept lines at once. The write cursor never passes the run
// being copied, so in-place copying is safe.
let write = 0;
let k = 0;
while (k < lines) {
  if (!keep[k]) {
    k++;
    continue;
  }
  const runStart = starts[k];
  while (k < lines && keep[k]) k++;
  const runEnd = k < lines ? starts[k] : n;
  buf.copy(buf, write, runStart, runEnd);
  write += runEnd - runStart;
}

writeFileSync(outDir + "/" + name.slice(0, -3) + ".out", buf.subarray(0, write));
