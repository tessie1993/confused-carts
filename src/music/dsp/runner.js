// Runs one compiled model without the Faust runtime: the module exports its own memory, a parameter is a float at a known
// byte offset, compute() fills one block. Models come from the generated file next to this one (tools/faust/build.mjs).
const BLOCK = 64;
const MATH = { _powf: Math.pow, _sinf: Math.sin, _cosf: Math.cos, _tanf: Math.tan, _tanhf: Math.tanh, _atan2f: Math.atan2 };
const bytes = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
export function model(def) {
  let mod = null; const at = new Map(); // one instance per sample rate
  const open = (sr) => {
    mod ||= new WebAssembly.Module(bytes(def.wasm));
    const x = new WebAssembly.Instance(mod, { env: MATH }).exports, base = (def.size + 15) & ~15, need = base + 16 + BLOCK * 8;
    if (x.memory.buffer.byteLength < need) x.memory.grow(Math.ceil((need - x.memory.buffer.byteLength) / 65536));
    x.init(0, sr); const F = new Float32Array(x.memory.buffer), I = new Int32Array(x.memory.buffer), pi = base >> 2, po = pi + 1, a = base + 16, b = a + BLOCK * 4; I[pi] = a; I[po] = b;
    return { x, F, ins: base, outs: base + 4, i: a >> 2, o: b >> 2 };
  };
  // n samples; drive(t, set) is asked before every block for the parameters; input = optional excitation.
  return (n, sr, drive, input) => {
    let q = at.get(sr); if (!q) at.set(sr, (q = open(sr)));
    const { x, F } = q, y = new Float32Array(n), set = (name, v) => { const k = def.p[name]; if (k !== undefined) F[k >> 2] = v; };
    x.instanceClear(0);
    for (let s = 0; s < n; s += BLOCK) {
      drive(s / sr, set); if (input) for (let j = 0; j < BLOCK; j++) F[q.i + j] = input[s + j] || 0;
      x.compute(0, BLOCK, q.ins, q.outs); const m = Math.min(BLOCK, n - s); for (let j = 0; j < m; j++) { const v = F[q.o + j]; y[s + j] = v > -16 && v < 16 ? v : 0; }
    }
    return y;
  };
}
