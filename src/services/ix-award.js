import { createHmac, timingSafeEqual } from 'node:crypto';
import Database from 'better-sqlite3';
import express from 'express';

const PATH = '/webhook/ix-award';
const textFields = {
  '7': 'Organisatie', '2': 'Naam nominator', '3': 'E-mail nominator',
  '4': 'Organisatie nominator', '5': 'Relatie nominator', '8': 'Organisatietype',
  '9': 'Website', '11': 'Contactpersoon', '12': 'E-mail contactpersoon',
  '24': 'Nederlandse maker', '37': 'Gehoord via', '36': 'Taal',
};
const longFields = {
  '19': 'De toepassing', '20': 'Rol organisatie', '21': 'Inzet in de praktijk',
  '22': 'Samenwerking', '23': 'Makers en partners', '25': 'Impact',
  '26': 'Lessen voor anderen', '28': 'Links en onderbouwing',
};
const agreements = {
  '31': 'Deelname', '32': 'Nominatie', '33': 'Juistheid',
  '34': 'Beeldgebruik', '35': 'Privacy',
};
const statuses = ['Nieuw', 'Compleet', 'Aanvulling gevraagd'];

export const awardDatabaseProperties = {
  Toepassing: { title: {} },
  'Entry-ID': { rich_text: {} },
  Route: { select: { options: ['zelf', 'nominatie'].map(name => ({ name })) } },
  Status: { select: { options: statuses.map(name => ({ name })) } },
  'Inzending in Forms': { url: {} },
  ...Object.fromEntries([...Object.values(textFields), 'Functie', 'Telefoon'].map(name => [name, { rich_text: {} }])),
  ...Object.fromEntries(Object.values(agreements).map(name => [name, { checkbox: {} }])),
};

function richText(value) {
  // Respect Notion's 2000-character limit without splitting surrogate pairs.
  const chars = Array.from(value);
  const chunks = [];
  for (let i = 0; i < chars.length; i += 1000) {
    chunks.push({ type: 'text', text: { content: chars.slice(i, i + 1000).join('') } });
  }
  return chunks;
}

function parseEntry(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  if (![53, '53'].includes(body.form_id) || !['string', 'number'].includes(typeof body.id) ||
      !/^[1-9]\d{0,14}$/.test(String(body.id))) return null;
  const route = body['1'];
  if (!['zelf', 'nominatie'].includes(route)) return null;
  const fields = [...Object.keys(textFields), ...Object.keys(longFields), ...Object.keys(agreements), '18', '13', '14', '15', '16'];
  for (const id of fields) {
    if (body[id] != null && (typeof body[id] !== 'string' || body[id].length > 10000)) return null;
  }
  const value = id => (body[id] || '').trim();
  if (!value('7') || !value('18') || value('7').length > 1000 || value('18').length > 1000) return null;
  let files = body[route === 'zelf' ? '29' : '30'] || [];
  try {
    if (typeof files === 'string') files = JSON.parse(files);
    if (!Array.isArray(files) || files.length > 10 || files.some(url => typeof url !== 'string' || url.length > 2000)) return null;
  } catch {
    return null;
  }
  const entryId = String(body.id);
  const properties = {
    Toepassing: { title: richText(value('18')) },
    'Entry-ID': { rich_text: richText(entryId) },
    Route: { select: { name: route } },
    Status: { select: { name: 'Nieuw' } },
    'Inzending in Forms': { url: `https://forms.ciiic.nl/wp/wp-admin/admin.php?page=gf_entries&view=entry&id=53&lid=${entryId}` },
    Functie: { rich_text: richText(value(route === 'zelf' ? '13' : '15')) },
    Telefoon: { rich_text: richText(value(route === 'zelf' ? '14' : '16')) },
  };
  for (const [id, name] of Object.entries(textFields)) {
    properties[name] = { rich_text: richText(Number(id) <= 5 && route === 'zelf' ? '' : value(id)) };
  }
  for (const [id, name] of Object.entries(agreements)) {
    const applicable = !(id === '31' && route === 'nominatie') && !(id === '32' && route === 'zelf');
    properties[name] = { checkbox: applicable && (body[`${id}.1`] ?? body[id]) === 'akkoord' };
  }
  const children = [];
  for (const [name, content] of [...Object.entries(longFields).map(([id, name]) => [name, value(id)]), ['Beeld', files.join('\n')]]) {
    if (!content) continue;
    children.push({ type: 'heading_2', heading_2: { rich_text: richText(name) } });
    children.push({ type: 'paragraph', paragraph: { rich_text: richText(content) } });
  }
  return { entryId, route, properties, children };
}

export function createAwardReceipts(path = process.env.IX_AWARD_DB_PATH || '/data/ix-award.sqlite') {
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.exec(`CREATE TABLE IF NOT EXISTS award_receipts (
    entry_id TEXT PRIMARY KEY, lease_until INTEGER NOT NULL, received INTEGER NOT NULL DEFAULT 0
  )`);
  // A lease serializes requests even when two processes share the volume.
  const claim = db.prepare(`INSERT INTO award_receipts (entry_id, lease_until) VALUES (?, ?)
    ON CONFLICT(entry_id) DO UPDATE SET lease_until = excluded.lease_until
    WHERE received = 0 AND lease_until < ?`);
  const get = db.prepare('SELECT received FROM award_receipts WHERE entry_id = ?');
  const finish = db.prepare('UPDATE award_receipts SET received = 1 WHERE entry_id = ?');
  const release = db.prepare('DELETE FROM award_receipts WHERE entry_id = ? AND received = 0');
  return {
    claim(id) {
      const now = Date.now();
      if (claim.run(id, now + 120000, now).changes) return 'claimed';
      return get.get(id)?.received ? 'received' : 'busy';
    },
    finish: id => finish.run(id),
    release: id => release.run(id),
    close: () => db.close(),
  };
}

async function notionRequest(path, body) {
  const response = await fetch(`https://api.notion.com/v1/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.NOTION_SECRET}`,
      'Notion-Version': '2025-09-03',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Notion HTTP ${response.status}`);
  return response.json();
}

async function postAwardMessage(entry, pageId) {
  if (!process.env.SLACK_BOT_TOKEN || !process.env.IX_AWARD_SLACK_CHANNEL) throw new Error('Slack not configured');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(pageId)) {
    throw new Error('Invalid Notion page ID');
  }
  const route = entry.route === 'zelf' ? 'Eigen aanmelding' : 'Nominatie';
  // Free-text labels and Notion's title-derived URL may contain personal data.
  const url = `https://www.notion.so/${pageId.replaceAll('-', '')}`;
  const response = await fetch('https://slack.com/api/chat.postMessage', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.SLACK_BOT_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      channel: process.env.IX_AWARD_SLACK_CHANNEL,
      text: `${route}\n${url}`,
      mrkdwn: false, unfurl_links: false, unfurl_media: false,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok || !(await response.json()).ok) throw new Error('Slack post failed');
}

export function createAwardRouter() {
  const router = express.Router();
  let receipts;
  const store = () => (receipts ??= createAwardReceipts());
  router.post('/', async (req, res) => {
    const secret = process.env.IX_AWARD_WEBHOOK_SECRET;
    const dataSourceId = process.env.IX_AWARD_NOTION_DATA_SOURCE_ID;
    if (!secret) return res.status(503).json({ error: 'not_configured' });
    const signature = req.get('X-CIIIC-IX-Award-Signature');
    if (!Buffer.isBuffer(req.rawBody) || req.originalUrl !== PATH || !/^[0-9a-f]{64}$/.test(signature || '')) {
      return res.status(403).json({ error: 'invalid_signature' });
    }
    const digest = createHmac('sha256', secret).update(`POST\n${PATH}\n`).update(req.rawBody).digest();
    if (!timingSafeEqual(digest, Buffer.from(signature, 'hex'))) return res.status(403).json({ error: 'invalid_signature' });
    if (!dataSourceId || !process.env.NOTION_SECRET) return res.status(503).json({ error: 'not_configured' });
    const entry = parseEntry(req.body);
    if (!entry) return res.status(400).json({ error: 'invalid_entry' });
    let receipt;
    let claimed = false;
    let attemptedCreate = false;
    try {
      receipt = store();
      const state = receipt.claim(entry.entryId);
      if (state === 'received') return res.json({ ok: true, duplicate: true });
      if (state === 'busy') return res.status(503).json({ error: 'entry_in_progress' });
      claimed = true;
      const existing = await notionRequest(`data_sources/${dataSourceId}/query`, {
        filter: { property: 'Entry-ID', rich_text: { equals: entry.entryId } }, page_size: 1,
      });
      if (existing.results.length) {
        receipt.finish(entry.entryId);
        return res.json({ ok: true, duplicate: true });
      }
      attemptedCreate = true;
      const page = await notionRequest('pages', {
        parent: { type: 'data_source_id', data_source_id: dataSourceId },
        properties: entry.properties, children: entry.children,
      });
      if (typeof page.id !== 'string') throw new Error('Invalid Notion page response');
      // Record receipt before the best-effort Slack notification. A retry must
      // never send a second notification, even if Slack's response was lost.
      receipt.finish(entry.entryId);
      try {
        await postAwardMessage(entry, page.id);
      } catch {
        console.error(`IX Award: Slack notification failed for entry ${entry.entryId}`);
        return res.json({ ok: true, slack: false });
      }
      return res.status(201).json({ ok: true, slack: true });
    } catch {
      // A create timeout may mean Notion accepted the page. Keep the lease
      // until the next request can reconcile using the Entry-ID query.
      if (claimed && !attemptedCreate) {
        try { receipt.release(entry.entryId); } catch { console.error('IX Award: receipt release failed'); }
      }
      console.error(`IX Award: Notion or receipt write failed for entry ${entry.entryId}`);
      return res.status(503).json({ error: 'entry_write_failed' });
    }
  });
  return router;
}
