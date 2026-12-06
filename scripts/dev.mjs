import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { watch } from 'node:fs';
import path from 'node:path';
import { buildSite, root, dist } from './build.mjs';

await buildSite();
const port = Number(process.env.PORT || 4173);
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.png':'image/png', '.jpg':'image/jpeg', '.svg':'image/svg+xml', '.txt':'text/plain; charset=utf-8', '.woff2':'font/woff2' };
const server = http.createServer(async(req,res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname === '/__qa/mobile' || pathname === '/__qa/desktop') {
      const mobile = pathname.endsWith('mobile');
      const width = mobile ? 390 : 1440;
      const height = mobile ? 844 : 1000;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control':'no-store' });
      res.end(`<!doctype html><html lang="ru"><meta charset="utf-8"><title>KUZE — ${mobile ? 'мобильная' : 'настольная'} проверка</title><style>body{margin:0;background:#d4c8bc;display:flex;justify-content:center;align-items:flex-start;min-height:100vh;overflow:hidden}iframe{border:0;width:${width}px;height:${mobile ? '100svh' : height + 'px'};flex-shrink:0;background:#f5eee5;${mobile ? '' : 'transform:scale(.6);transform-origin:top center;margin-left:-288px;margin-right:-288px;margin-bottom:-400px'}}</style><iframe src="/" title="KUZE — ${width} пикселей"></iframe></html>`);
      return;
    }
    const file = path.resolve(dist, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(dist + path.sep)) { res.writeHead(403).end('Forbidden'); return; }
    if (!(await stat(file)).isFile()) { res.writeHead(404).end('Not found'); return; }
    const content = await readFile(file);
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control':'no-store' });
    res.end(content);
  } catch { res.writeHead(404).end('Not found'); }
});
server.listen(port, '127.0.0.1', () => console.log(`Local: http://localhost:${port}`));
let timer, building = false, pending = false;
async function rebuild() {
  if (building) { pending = true; return; }
  building = true;
  try { await buildSite(); } catch (error) { console.error(error.message); }
  building = false;
  if (pending) { pending = false; await rebuild(); }
}
const schedule = () => { clearTimeout(timer); timer = setTimeout(rebuild, 200); };
for (const folder of ['site', 'content']) watch(path.join(root, folder), { recursive: true }, schedule);
watch(path.join(root, 'site-config.json'), schedule);
