import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.ico':'image/x-icon','.mp4':'video/mp4'};

export async function serve(root, req, res) {
  try {
    if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405, {'Allow':'GET, HEAD'});res.end();return; }
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let path = resolve(root, '.' + pathname);
    if (path !== root && !path.startsWith(root + sep)) {res.writeHead(403);res.end('Forbidden');return;}
    let file = await stat(path);
    if (file.isDirectory()) {
      path = resolve(path, 'index.html');
      file = await stat(path);
    }
    if (!file.isFile()) { res.writeHead(404); res.end(); return; }

    const headers = {
      'Content-Type': mime[extname(path).toLowerCase()] || 'application/octet-stream',
      'Accept-Ranges': 'bytes',
      'Content-Length': file.size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Permissions-Policy': 'microphone=(self)',
    };
    // Browsers probe a few bytes first, then seek to arbitrary offsets.
    const range = req.method === 'GET' && !req.headers['if-range'] &&
      /^bytes=(\d*)-(\d*)$/i.exec(req.headers.range);
    let slice;
    if (range && (range[1] || range[2])) {
      const [, first, last] = range;
      const start = first ? Number(first) : Math.max(0, file.size - Number(last));
      const end = first && last ? Math.min(file.size - 1, Number(last)) : file.size - 1;
      if (start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${file.size}`, 'Content-Length': 0 });
        res.end();
        return;
      }
      slice = { start, end };
      headers['Content-Length'] = end - start + 1;
      headers['Content-Range'] = `bytes ${start}-${end}/${file.size}`;
    }
    res.writeHead(slice ? 206 : 200, headers);
    if (req.method === 'HEAD') return res.end();
    await pipeline(createReadStream(path, slice), res);
  } catch {
    // A seek can cancel the previous stream after its headers were sent.
    if (res.headersSent || res.destroyed) return;
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const project = fileURLToPath(new URL('../', import.meta.url));
  const root = resolve(project, process.argv[2] || 'web');
  const port = Number(process.env.PORT || 5173);
  const host = process.env.HOST || '127.0.0.1';
  const server = createServer((req, res) => serve(root, req, res));
  server.on('error',err=>{console.error(err.message);process.exitCode=1;});
  server.listen(port,host,()=>console.log(`Arco is ready at http://${host}:${server.address().port}\nServing ${root}\nPress Ctrl+C to stop.`));
  process.on('SIGINT',()=>server.close(()=>process.exit(0)));
  process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
}
