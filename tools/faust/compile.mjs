// Compiles one .dsp to WebAssembly with the Faust compiler. A build tool only: neither compiler nor runtime is shipped.
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
export async function compiler(dir = process.env.FAUSTWASM || '/tmp/faust/node_modules/@grame/faustwasm') {
  const F = await import(pathToFileURL(path.join(dir, 'dist/esm/index.js')).href), mod = await F.instantiateFaustModuleFromFile(path.join(dir, 'libfaust-wasm/libfaust-wasm.js')), c = new F.FaustCompiler(new F.LibFaust(mod));
  return { version: c.version(), async compile(file) { const g = new F.FaustMonoDspGenerator(), name = path.basename(file, '.dsp'); if (!await g.compile(c, name, fs.readFileSync(file, 'utf8'), '-ftz 2')) throw new Error(c.getErrorMessage()); return { wasm: g.factory.code, json: JSON.parse(g.factory.json) }; } };
}
