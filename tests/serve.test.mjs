import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { serve } from '../scripts/serve.mjs';

let root;
before(async () => {
  root = await mkdtemp(join(tmpdir(), 'arco-serve-'));
  await writeFile(join(root, 'film.mp4'), '0123456789');
});
after(() => rm(root, { recursive: true, force: true }));

async function request(range, method = 'GET') {
  const res = new PassThrough();
  let status, headers, body = '';
  res.writeHead = (code, fields) => { status = code; headers = fields; };
  res.on('data', chunk => { body += chunk; });
  await serve(root, { method, url: '/film.mp4', headers: { range } }, res);
  return { status, headers, body };
}

test('a movie advertises its type, full length and seek support without sending a body on HEAD', async () => {
  for (const method of ['GET', 'HEAD']) {
    const { status, headers, body } = await request(undefined, method);
    assert.equal(status, 200);
    assert.equal(headers['Content-Type'], 'video/mp4');
    assert.equal(headers['Accept-Ranges'], 'bytes');
    assert.equal(headers['Content-Length'], 10);
    assert.equal(body, method === 'HEAD' ? '' : '0123456789');
  }
});

test('movie probes, seeks and suffix requests stream only the requested bytes', async () => {
  for (const [range, expected, bounds] of [
    ['0-1', '01', '0-1'], ['4-6', '456', '4-6'], ['7-', '789', '7-9'],
    ['-2', '89', '8-9'], ['8-40', '89', '8-9'], ['-12', '0123456789', '0-9'],
  ]) {
    const { status, headers, body } = await request('bytes=' + range);
    assert.equal(status, 206);
    assert.equal(headers['Content-Range'], 'bytes ' + bounds + '/10');
    assert.equal(headers['Content-Length'], expected.length);
    assert.equal(body, expected);
  }
});

test('unsatisfiable seeks return the file size without sending video data', async () => {
  for (const range of ['10-', '20-30', '7-4', '-0']) {
    const { status, headers, body } = await request('bytes=' + range);
    assert.equal(status, 416);
    assert.equal(headers['Content-Range'], 'bytes */10');
    assert.equal(body, '');
  }
});
