import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { createAwardReceipts } from '../src/services/ix-award.js';

const dir = mkdtempSync(join(tmpdir(), 'ix-award-'));
Object.assign(process.env, {
  IX_AWARD_WEBHOOK_SECRET: 'test-secret',
  IX_AWARD_NOTION_DATA_SOURCE_ID: 'test-source',
  IX_AWARD_SLACK_CHANNEL: 'test-channel',
  IX_AWARD_DB_PATH: join(dir, 'receipts.sqlite'),
  NOTION_SECRET: 'test-notion',
  SLACK_BOT_TOKEN: 'test-slack',
  OPENAI_API_KEY: 'test-openai',
});

const fetchLocal = globalThis.fetch;
const calls = [];
let failNotion = false;
let failSlack = false;
let existing = false;
test.mock.method(globalThis, 'fetch', async (url, options) => {
  const body = JSON.parse(options.body);
  calls.push({ url, body });
  if (url.endsWith('/query')) {
    if (failNotion) return Response.json({}, { status: 500 });
    return Response.json({ results: existing ? [{ id: 'existing' }] : [] });
  }
  if (url.endsWith('/pages')) return Response.json({ id: 'new-page', url: 'https://notion.so/new-page' });
  assert.equal(url, 'https://slack.com/api/chat.postMessage');
  return Response.json({ ok: !failSlack });
});

const { app } = await import('../src/index.js');
const server = app.listen(0, '127.0.0.1');
await once(server, 'listening');
test.after(() => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
});

const path = '/webhook/ix-award';
const nomination = {
  id: 100, form_id: 53, '1': 'nominatie', '2': 'Private Nominator',
  '3': 'private@example.test', '4': 'Nominator Org', '5': 'partner',
  '7': 'Example Organisation', '8': 'cultureel', '9': 'https://example.test',
  '11': 'Private Contact', '12': 'contact@example.test', '13': 'hidden',
  '14': 'hidden', '15': 'Projectleider', '16': '0612345678',
  '18': 'Example Application', '19': 'Long text', '28': 'Evidence',
  '30': '["https://example.test/image.jpg"]', '31.1': 'akkoord',
  '32.1': 'akkoord', '33.1': 'akkoord', '34.1': 'akkoord', '35.1': 'akkoord', '36': 'nl',
};

async function post(entry, mode = 'valid') {
  const body = JSON.stringify(entry);
  const digest = createHmac('sha256', 'test-secret').update(`POST\n${path}\n`).update(body).digest('hex');
  const headers = { 'Content-Type': 'application/json' };
  if (mode !== 'missing') headers['X-CIIIC-IX-Award-Signature'] = mode === 'valid' ? digest : '0'.repeat(64);
  return fetchLocal(`http://127.0.0.1:${server.address().port}${path}`, { method: 'POST', headers, body });
}

test('invalid authentication and invalid form never reach Notion', async () => {
  assert.equal((await post(nomination, 'missing')).status, 403);
  assert.equal((await post(nomination, 'wrong')).status, 403);
  assert.equal((await post({ ...nomination, form_id: 52 })).status, 400);
  assert.equal(calls.length, 0);
});

test('one Notion page and one privacy-limited Slack message per entry', async () => {
  const response = await post(nomination);
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { ok: true, slack: true });
  assert.equal(calls.length, 3);
  const page = calls[1].body;
  assert.equal(page.properties['Entry-ID'].rich_text[0].text.content, '100');
  assert.equal(page.properties.Functie.rich_text[0].text.content, 'Projectleider');
  assert.equal(page.properties.Telefoon.rich_text[0].text.content, '0612345678');
  assert.equal(page.properties.Deelname.checkbox, false);
  assert.equal(page.properties.Nominatie.checkbox, true);
  assert.equal(page.properties.Status.select.name, 'Nieuw');
  assert.match(JSON.stringify(page.children), /image.jpg/);
  const message = calls[2].body;
  assert.match(message.text, /Nominatie\nOrganisatie: Example Organisation\nToepassing: Example Application\nhttps:\/\/notion.so\/new-page/);
  assert.doesNotMatch(JSON.stringify(message), /Private|@example|0612345678/);
  assert.equal(message.mrkdwn, false);
  assert.equal(message.unfurl_links, false);
  assert.deepEqual(await (await post(nomination)).json(), { ok: true, duplicate: true });
  assert.equal(calls.length, 3);
});

test('Notion failure is retryable, Slack failure keeps the receipt', async () => {
  calls.length = 0;
  failNotion = true;
  const entry = { ...nomination, id: 101, '1': 'zelf', '13': 'Directeur', '14': '123456789', '29': '[]' };
  assert.equal((await post(entry)).status, 503);
  assert.equal(calls.length, 1);
  failNotion = false;
  failSlack = true;
  const response = await post(entry);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, slack: false });
  assert.equal(calls[2].body.properties['Naam nominator'].rich_text.length, 0);
  assert.equal(calls[2].body.properties.Functie.rich_text[0].text.content, 'Directeur');
  assert.deepEqual(await (await post(entry)).json(), { ok: true, duplicate: true });
  assert.equal(calls.length, 4);
  failSlack = false;
});

test('existing Notion entry is adopted without sending another Slack message', async () => {
  calls.length = 0;
  existing = true;
  assert.deepEqual(await (await post({ ...nomination, id: 102 })).json(), { ok: true, duplicate: true });
  assert.equal(calls.length, 1);
  existing = false;
});

test('receipt claims serialize across connections and survive reopening', () => {
  const path = join(dir, 'claims.sqlite');
  const first = createAwardReceipts(path);
  const second = createAwardReceipts(path);
  assert.equal(first.claim('123'), 'claimed');
  assert.equal(second.claim('123'), 'busy');
  first.finish('123');
  first.close();
  assert.equal(second.claim('123'), 'received');
  second.close();
});
