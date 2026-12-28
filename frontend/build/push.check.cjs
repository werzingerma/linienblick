const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const webpush = require('../../node_modules/web-push');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [],
      calls = [];
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await page.addInitScript(() => {
      let sub;
      const manager = {
        getSubscription: async () => sub,
        subscribe: async (options) => {
          if (!options.userVisibleOnly || options.applicationServerKey.byteLength !== 65)
            throw Error('Missing VAPID');
          sub = {
            toJSON: () => ({ endpoint: 'test' }),
            unsubscribe: async () => {
              sub = null;
              return true;
            },
          };
          return sub;
        },
      };
      Object.defineProperty(navigator, 'serviceWorker', {
        value: {
          register: async () => {},
          ready: Promise.resolve({ pushManager: manager }),
          addEventListener() {},
        },
      });
      window.Notification = class {
        static permission = 'default';
        static requestPermission() {
          return (this.permission = 'granted');
        }
      };
    });
    await page.route('**/*', (route) => {
      const r = route.request(),
        u = new URL(r.url());
      if (u.pathname === '/')
        return route.fulfill({ path: path.resolve('../Linienblick-Netz.html'), contentType: 'text/html' });
      if (u.pathname === '/api/push/key')
        return route.fulfill({ json: { publicKey: webpush.generateVAPIDKeys().publicKey } });
      if (u.pathname === '/api/push/device') {
        calls.push([r.method(), r.headers().authorization, r.postDataJSON()]);
        return route.fulfill({ status: 204 });
      }
      if (u.pathname.startsWith('/api/vag/'))
        return route.fulfill({
          json: {
            Metadata: { Timestamp: new Date().toISOString() },
            VGNKennung: Number(u.pathname.split('/').pop()),
            Abfahrten: [],
            Fahrten: [],
          },
        });
      return route.abort();
    });
    await page.goto('http://localhost:8080/');
    await page.waitForSelector('#loading', { state: 'hidden' });
    await page.click('#myWay');
    await page.selectOption('#wayFrom', '2164');
    await page.selectOption('#wayTo', '510');
    await page.selectOption('#wayAlarm', '3');
    await page.click('#waySave');
    await page.click('#alarmShortcut');
    assert.equal(calls.length, 0);
    await page.click('#notifyWay');
    await page.waitForFunction(() =>
      document.querySelector('#notifyWay').textContent.includes('ausschalten'),
    );
    assert.equal(calls[0][0], 'PUT');
    assert.match(calls[0][1], /^Bearer [a-f0-9]{64}$/);
    assert.equal(calls[0][2].profiles.there.path, 'U1/RF/HB');
    assert.ok(calls[0][2].profiles.there.until > Date.now());
    await page.click('#toggleAlarm');
    await page.waitForFunction(() => !JSON.parse(localStorage.getItem('linienblick.push.v1')).pending);
    assert.equal(calls.at(-1)[0], 'DELETE');
    assert.equal(calls.at(-1)[1], calls[0][1]);
    await page.click('#wayEdit');
    await page.selectOption('#wayAlarm', '3');
    await page.click('#waySave');
    await page.click('#notifyWay');
    await page.waitForFunction(() => document.querySelector('#notifyWay').textContent.includes('ausschalten'));
    await page.click('#wayPrivacy summary');
    page.once('dialog', (dialog) => dialog.accept());
    await Promise.all([page.waitForEvent('load'), page.click('#eraseWays')]);
    assert.equal(calls.at(-1)[0], 'DELETE');
    assert.equal(await page.evaluate(() => localStorage.getItem('linienblick.push.v1')), null);
    assert.equal(await page.evaluate(() => localStorage.getItem('linienblick.way.v1')), null);
    assert.deepEqual(errors, []);
    console.log('Opt-in, Abo, Abmeldung und API-Routing im Browser OK');
  } finally {
    await browser.close();
  }
})();
