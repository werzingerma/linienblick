import assert from 'node:assert/strict';
import { randomBytes, createECDH } from 'node:crypto';
const base = 'http://127.0.0.1:8080/api/push/';
const token = () => randomBytes(32).toString('hex');
const owner = token();
const payload = {
  subscription: {
    endpoint: 'https://fcm.googleapis.com/fcm/send/' + token(),
    keys: {
      auth: randomBytes(16).toString('base64url'),
      p256dh: createECDH('prime256v1').generateKeys().toString('base64url'),
    },
  },
  profiles: {
    there: {
      from: 2164,
      to: 1434,
      path: 'U1/RF/HB|5/HBF/TIER',
      walk: 5,
      fast: 3,
      last: 2,
      transfer: 4,
      goal: new Intl.DateTimeFormat('de-DE', {
        timeZone: 'Europe/Berlin',
        hour: '2-digit',
        minute: '2-digit',
      }).format(Date.now() + 21600000),
      alarm: 5,
    },
  },
};
const send = async (method, auth, body) => {
  const response = await fetch(base + 'device', {
    method,
    headers: {
      ...(auth ? { Authorization: 'Bearer ' + auth } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return response.status;
};
const key = await fetch(base + 'key').then((r) => r.json());
assert.deepEqual(Object.keys(key), ['publicKey']);
assert.equal(key.publicKey.length, 87);
assert.equal(await send('PUT', null, payload), 401);
assert.equal(await send('PUT', owner, { ...payload, profiles: {} }), 400);
assert.equal(await send('PUT', owner, payload), 204);
assert.equal(await send('PUT', owner, payload), 204);
assert.equal(await send('PUT', token(), payload), 409);
if (process.env.MAX_DEVICES === '2') {
  const other = token();
  const extra = structuredClone(payload);
  extra.subscription.endpoint += '-second';
  assert.equal(await send('PUT', other, extra), 204);
  extra.subscription.endpoint += '-third';
  assert.equal(await send('PUT', token(), extra), 503);
  assert.equal(await send('PUT', owner, payload), 204);
  assert.equal(await send('DELETE', other), 204);
}
assert.equal(await send('DELETE', owner), 204);
console.log('Push-Abo erstellen, aktualisieren, gegen Überschreiben schützen und löschen OK');
