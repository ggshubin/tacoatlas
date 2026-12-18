// Run with node --test scripts/beta.test.mjs (Node 24).
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { groupUrl, playUrl } from '../lib/beta.js';

const messages = [];
const db = {
  from() { return this; },
  select() { return this; },
  eq() { return this; },
  maybeSingle() { return { data: this.existing }; },
  count: 10,
  insert(rows) { this.saved = rows; return {}; }
};
const hooks = registerHooks({
  resolve(name, context, next) {
    const mocks = {
      resend: 'export class Resend { emails = {send: globalThis.mockSend} }',
      '@supabase/supabase-js': 'export const createClient = () => globalThis.mockDb'
    };
    if (Object.hasOwn(mocks, name)) {
      return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(mocks[name]) };
    }
    return next(name, context);
  }
});
globalThis.mockDb = db;
globalThis.mockSend = message => { messages.push(message); return {data: {id: 'mock'}}; };
process.env.APPROVE_SECRET = 'test';
delete process.env.NOTIFY_EMAIL;
const {default: signup} = await import('../api/webhook.js');
const {default: resend} = await import('../api/approve.js');
hooks.deregister();

async function post(handler, status, email = 'Tester@example.org') {
  const req = { method: 'POST', headers: {authorization:'Bearer test'}, body: {email} };
  return handler(req, { status(code) { assert.equal(code, status); return this; }, json(body) { return body; } });
}

test('Android signup and manual resend share the same two enrollment steps', async () => {
  await post(signup, 400, 'invalid');
  await post(signup, 200);
  assert.equal(db.saved[0].email, 'tester@example.org');
  assert.equal(db.saved[0].platform, 'android');
  await post(resend, 200);
  assert.deepEqual(messages[0], messages[1]);
  const page = readFileSync(new URL('../index.html', import.meta.url),'utf8');
  for (const url of [groupUrl, playUrl]) assert.equal(page.split(url).length, 3);
  for (const body of [messages[0].text, messages[0].html, page]) {
    assert.ok(body.includes(groupUrl) && body.indexOf(groupUrl) < body.indexOf(playUrl));
    assert.ok(!body.includes('/internaltest/'));
  }
  db.existing = true;
  assert.equal((await post(signup, 200)).success, true);
  db.existing = false;
  db.count = 20;
  await post(signup, 409);
  assert.equal(messages.length, 2);
});
