const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict');
const url = require('node:url').pathToFileURL(require('node:path').resolve('../Linienblick-Netz.html')).href;
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 728, height: 800 }, colorScheme: 'dark' }),
      errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await p.goto(url);
    await p.waitForSelector('#loading', { state: 'hidden' });
    await p.click('#myWay');
    await p.selectOption('#wayFrom', '2164');
    await p.selectOption('#wayTo', '1434');
    console.log(await p.inputValue('#wayPath'));
    await p.fill('#wayLast', '3');
    await p.selectOption('#wayAlarm', '3');
    await p.screenshot({ path: 'build/way-form.png' });
    await p.click('#waySave');
    await p.waitForSelector('#wayResult .wayCompare');
    console.log(await p.innerText('#journey'));
    await p.screenshot({ path: 'build/way-live.png' });
    await p.click('#back');
    assert.equal(await p.inputValue('#wayFrom'), '1434');
    assert.equal(await p.inputValue('#wayTo'), '2164');
    await p.click('#there');
    await p.click('#wayExit');
    await p.reload();
    await p.waitForSelector('#loading', { state: 'hidden' });
    await p.setViewportSize({ width: 375, height: 812 });
    await p.click('#myWay');
    await p.waitForSelector('#wayResult .wayCompare');
    assert.match(await p.innerText('#journeyName'), /Fürth Rathaus/);
    await p.screenshot({ path: 'build/way-mobile.png' });
    // Stub system delivery so this test never requests permission or sends a real notification.
    await p.evaluate(() => {
      window.testNotices = [];
      window.Notification = class {
        static permission = 'default';
        static async requestPermission() {
          return (this.permission = 'granted');
        }
        constructor(title, options) {
          window.testNotices.push(options.body);
        }
      };
    });
    await p.click('#notifyWay');
    const base = Date.now(),
      iso = (n) => new Date(base + n * 60000).toISOString();
    const meta = () => ({ Timestamp: new Date().toISOString() });
    const sample = {
      Linienname: 'U1',
      Produkt: 'UBahn',
      Richtung: 'Richtung1',
      Richtungstext: 'Langwasser Süd',
      Fahrtnummer: 18888888,
      Betriebstag: iso(0).slice(0, 10),
      AbfahrtszeitSoll: iso(10),
      AbfahrtszeitIst: iso(10),
      Prognose: true,
    };
    await p.route('**/Abfahrten/VGN/2164?**', (r) =>
      r.fulfill({ json: { VGNKennung: 2164, Metadata: meta(), Abfahrten: [sample] } }),
    );
    await p.route('**/18888888?**', (r) =>
      r.fulfill({
        json: {
          Metadata: meta(),
          Prognose: true,
          Fahrtverlauf: [
            { VAGKennung: 'RF' },
            { VAGKennung: 'HB', AnkunftszeitSoll: iso(25), AnkunftszeitIst: iso(30) },
          ],
        },
      }),
    );
    await p.click('#wayEdit');
    await p.selectOption('#wayTo', '510');
    await p.click('#waySave');
    await p.waitForSelector('#wayWarning');
    assert.match(await p.innerText('#wayWarning'), /5 Min/);
    await p.click('#wayRefresh');
    await p.waitForFunction(() => !document.getElementById('wayRefresh').disabled);
    assert.equal(await p.evaluate(() => testNotices.length), 1);
    console.log('Alarmzustellung und Deduplizierung OK');
    await p.click('#toggleAlarm');
    assert.match(await p.innerText('#alarmState'), /aus/);
    await p.route('**/Abfahrten/**', (r) => r.abort());
    await p.click('#wayRefresh');
    await p.waitForFunction(() => document.querySelector('#wayResult').textContent.includes('fehlen'));
    assert.match(await p.innerText('#wayResult'), /fehlen/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
