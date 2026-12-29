// Direct upload in three steps, for when wrangler has no login (docs: workers/static-assets/direct-upload).
//   node server/upload.mjs manifest            prints the file list for POST .../scripts/confused-carts/assets-upload-session
//   node server/upload.mjs send <account> <jwtfile>   sends the files, writes the completion token to <jwtfile>.done
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const dir = path.join(import.meta.dirname, 'public'), TYPE = { '.html': 'text/html', '.png': 'image/png' };
const files = fs.readdirSync(dir).filter((f) => TYPE[path.extname(f)]).map((f) => { const b = fs.readFileSync(path.join(dir, f)), b64 = b.toString('base64'); return { f, b64, size: b.length, type: TYPE[path.extname(f)], hash: crypto.createHash('sha256').update(b64 + path.extname(f)).digest('hex').slice(0, 32) }; });
const [what, account, jwt] = process.argv.slice(2);
if (what === 'manifest') console.log(JSON.stringify({ manifest: Object.fromEntries(files.map((o) => ['/' + o.f, { hash: o.hash, size: o.size }])) }));
if (what === 'send') {
  const form = new FormData(); for (const o of files) form.append(o.hash, new Blob([o.b64], { type: o.type }), o.hash);
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/workers/assets/upload?base64=true`, { method: 'POST', headers: { Authorization: 'Bearer ' + fs.readFileSync(jwt, 'utf8').trim() }, body: form }), j = await r.json();
  console.log(r.status, j.success, JSON.stringify(j.errors)); if (j.result?.jwt) fs.writeFileSync(jwt + '.done', j.result.jwt);
}
