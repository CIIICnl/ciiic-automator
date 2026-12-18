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
const notionId = '12345678-1234-4234-8234-123456789abc';
let pageId = notionId;
test.mock.method(globalThis, 'fetch', async (url, options) => {
  const body = JSON.parse(options.body);
  calls.push({ url, body });
  if (url.endsWith('/query')) {
    if (failNotion) return Response.json({}, { status: 500 });
    return Response.json({ results: existing ? [{ id: 'existing' }] : [] });
  }
  if (url.endsWith('/pages')) {
    return Response.json({
      id: pageId,
      url: 'https://www.notion.so/Private-Slug-Contact-12345678123442348234123456789abc',
    });
  }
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
  '7': 'Private Organisation org@example.test', '8': 'cultureel', '9': 'https://example.test',
  '11': 'Private Contact', '12': 'contact@example.test', '13': 'hidden',
  '14': 'hidden', '15': 'Projectleider', '16': '0612345678',
  '18': 'Private Application 0600000000', '19': 'Long text', '20': 'Organisation role',
  '21': 'Practice', '22': 'Collaboration', '23': 'Partners', '24': 'yes',
  '25': 'Impact', '26': 'Lessons', '28': 'Evidence',
  '29': '["https://example.test/self.jpg"]', '30': '["https://example.test/image.jpg"]', '31.1': 'akkoord',
  '32.1': 'akkoord', '33.1': 'akkoord', '34.1': 'akkoord', '35.1': 'akkoord', '36': 'nl', '37': 'Newsletter',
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

for (const [route, id, label] of [['nominatie', 100, 'Nominatie'], ['zelf', 103, 'Eigen aanmelding']]) {
  test(`${route}: complete Notion page and only safe route and link in Slack`, async () => {
    calls.length = 0;
    const entry = { ...nomination, id, '1': route, '13': 'Directeur', '14': '0600000001' };
    const self = route === 'zelf';
    const response = await post(entry);
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { ok: true, slack: true });
    assert.equal(calls.length, 3);
    const text = value => value ? [{ type: 'text', text: { content: value } }] : [];
    const page = calls[1].body;
    assert.deepEqual(page, {
      parent: { type: 'data_source_id', data_source_id: 'test-source' },
      properties: {
        Toepassing: { title: text(entry['18']) },
        'Entry-ID': { rich_text: text(String(id)) },
        Route: { select: { name: route } },
        Status: { select: { name: 'Nieuw' } },
        'Inzending in Forms': { url: `https://forms.ciiic.nl/wp/wp-admin/admin.php?page=gf_entries&view=entry&id=53&lid=${id}` },
        Organisatie: { rich_text: text(entry['7']) },
        'Naam nominator': { rich_text: text(self ? '' : 'Private Nominator') },
        'E-mail nominator': { rich_text: text(self ? '' : 'private@example.test') },
        'Organisatie nominator': { rich_text: text(self ? '' : 'Nominator Org') },
        'Relatie nominator': { rich_text: text(self ? '' : 'partner') },
        Organisatietype: { rich_text: text('cultureel') },
        Website: { rich_text: text('https://example.test') },
        Contactpersoon: { rich_text: text('Private Contact') },
        'E-mail contactpersoon': { rich_text: text('contact@example.test') },
        Functie: { rich_text: text(self ? 'Directeur' : 'Projectleider') },
        Telefoon: { rich_text: text(self ? '0600000001' : '0612345678') },
        'Nederlandse maker': { rich_text: text('yes') },
        'Gehoord via': { rich_text: text('Newsletter') },
        Taal: { rich_text: text('nl') },
        Deelname: { checkbox: self },
        Nominatie: { checkbox: !self },
        Juistheid: { checkbox: true },
        Beeldgebruik: { checkbox: true },
        Privacy: { checkbox: true },
      },
      children: [
        ['De toepassing', 'Long text'],
        ['Rol organisatie', 'Organisation role'],
        ['Inzet in de praktijk', 'Practice'],
        ['Samenwerking', 'Collaboration'],
        ['Makers en partners', 'Partners'],
        ['Impact', 'Impact'],
        ['Lessen voor anderen', 'Lessons'],
        ['Links en onderbouwing', 'Evidence'],
        ['Beeld', self ? 'https://example.test/self.jpg' : 'https://example.test/image.jpg'],
      ].flatMap(([heading, content]) => [
        { type: 'heading_2', heading_2: { rich_text: text(heading) } },
        { type: 'paragraph', paragraph: { rich_text: text(content) } },
      ]),
    });
    assert.deepEqual(calls[2].body, {
      channel: 'test-channel',
      text: `${label}\nhttps://www.notion.so/12345678123442348234123456789abc`,
      mrkdwn: false, unfurl_links: false, unfurl_media: false,
    });
    assert.deepEqual(await (await post(entry)).json(), { ok: true, duplicate: true });
    assert.equal(calls.length, 3);
  });
}

test('invalid Notion page ID prevents Slack delivery and retains the receipt', async () => {
  calls.length = 0;
  const entry = { ...nomination, id: 104 };
  pageId = 'private@example.test';
  try {
    const response = await post(entry);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, slack: false });
    assert.equal(calls.length, 2);
    assert.deepEqual(await (await post(entry)).json(), { ok: true, duplicate: true });
    assert.equal(calls.length, 2);
  } finally {
    pageId = notionId;
  }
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
