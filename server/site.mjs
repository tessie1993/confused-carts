// Makes the page the server hands out: node server/site.mjs. The game is the same file, told that its server is where it came from.
import fs from 'node:fs'; import path from 'node:path';
const here = import.meta.dirname, out = path.join(here, 'public'), src = path.join(here, '../dist/');
let html = fs.readFileSync(src + 'confused-carts.html', 'utf8');
html = html.replace(/<link rel="artifact-thumbnail"[^>]*><meta name="claude:search" content="([^"]*)">/, (_, text) => `<meta name="description" content="${text}"><meta property="og:title" content="Confused Carts"><meta property="og:description" content="Race me. No app, no account."><meta property="og:image" content="/thumb.png"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/thumb.png"><script>window.CC_SITE=1;window.CC_SERVER=location.origin</script>`);
if (!html.includes('CC_SITE=1')) throw new Error('head not found');
fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(out + '/index.html', html); fs.copyFileSync(src + 'thumb.png', out + '/thumb.png');
fs.writeFileSync(out + '/_headers', '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n');
console.log('site', (html.length / 1024).toFixed(0) + ' KB');
