const { PNG } = require('pngjs');
const { chromium } = require('playwright-core'),
  { pathToFileURL } = require('url'),
  path = require('path'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1250, height: 800 } });
    page.on('console', (m) => {
      if (m.type() !== 'warning') console.log(m.text().slice(0, 200));
    });
    const errors = [];
    page.on('pageerror', (m) => {
      console.log(m.message);
      errors.push(m.message);
    });
    await page.goto(pathToFileURL(path.resolve('../Linienblick-Netz.html')).href);
    await page.waitForTimeout(3600);
    await page.waitForFunction(
      () =>
        document.querySelector('#loading').hidden &&
        document.querySelector('#feed').textContent !== 'Verbinde …',
    );
    console.log(await page.locator('#feed').innerText());
    assert.equal(await page.locator('#select option').count(), 27);
    await page.screenshot({ path: 'build/desktop.png' });
    if (process.argv[2]) {
      for (const [id, count] of [
        ['U2', 16],
        ['U3', 14],
        ['U1', 27],
      ]) {
        await page.click('#' + id);
        assert.equal(await page.locator('#select option').count(), count);
        assert.equal(await page.locator('.dot').count(), count);
        assert.match(await page.locator('#kicker').innerText(), new RegExp(id));
        console.log(id, await page.locator('#title').innerText(), await page.locator('#rows').innerText());
      }
      assert.equal(await page.locator('#play,#speed,#demo').count(), 0);
      await page.selectOption('#select', '15');
      await page.click('#open-departures');
      await page.waitForFunction(() => !document.querySelector('#updateBoard').disabled);
      console.log(
        'Hbf',
        await page.locator('#sheetStamp').innerText(),
        await page.locator('#sheetBody .departure').count(),
      );
      await page.screenshot({ path: 'build/board.png' });
      await page.click('#tab-messages');
      console.log('Hbf alerts', await page.locator('#sheetBody .alert').count());
      await page.click('#tab-facilities');
      assert.equal(await page.locator('.liftCard').count(), 3);
      await page.screenshot({ path: 'build/lifts.png' });
      await page.locator('.liftCard .textAction').first().click();
      await page.waitForTimeout(1450);
      await page.waitForSelector('#liftPin', { state: 'visible' });
      await page.screenshot({ path: 'build/lift-map.png' });
      await page.click('#connect');
      await page.waitForSelector('#changes .departure');
      console.log('Anschlüsse', await page.locator('#changes .departure').count());
      await page.screenshot({ path: 'build/transfers.png' });
      await page.selectOption('#transport', 'Tram');
      await page.selectOption('#walk', '7');
      await page.click('#exitConnections');
      await page.click('#showTram');
      assert.equal(await page.locator('#title').innerText(), 'Nürnberg Hbf');
      await page.waitForFunction(() => document.querySelector('#feed').textContent !== 'Verbinde …');
      console.log('Tram', await page.locator('#feed').innerText(), await page.locator('#rows').innerText());
      await page.screenshot({ path: 'build/tram.png' });
      for (const [id, count] of [
        [4, 19],
        [5, 26],
        [6, 15],
        [7, 15],
        [8, 14],
        [10, 26],
        [11, 20],
      ]) {
        await page.click('#switch button[id="' + id + '"]');
        assert.equal(await page.locator('#select option').count(), count);
      }
      await page.click('#switch button[id="5"]');
      await page.selectOption('#select', '14');
      await page.waitForTimeout(600);
      const vehicle = page.locator('.mini:visible').first();
      if (await vehicle.count()) {
        await vehicle.click({ force: true });
        await page.waitForFunction(() => document.querySelector('#kicker').textContent.includes('Mitfahrt'));
        await page.waitForTimeout(1400);
        await page.click('#plus');
        await page.waitForTimeout(1000);
        await page.screenshot({ path: 'build/car.png' });
        await page.click('#connect');
        await page.waitForSelector('#changeStop option', { state: 'attached' });
        const opts = await page.locator('#changeStop option').count();
        if (opts > 1) await page.selectOption('#changeStop', { index: 1 });
        await page.waitForFunction(() => !document.querySelector('#refreshConnections').disabled);
        console.log(
          'Mitfahrt',
          await page.locator('#kicker').innerText(),
          opts,
          await page.locator('#arrival').innerText(),
        );
        await page.screenshot({ path: 'build/interchange.png' });
        await page.click('#exitConnections');
        await page.click('#close');
      }
      await page.setViewportSize({ width: 375, height: 812 });
      await page.selectOption('#select', '14');
      await page.waitForTimeout(1400);
      await page.screenshot({ path: 'build/tram-phone.png' });
      assert.ok(
        await page.evaluate(
          () =>
            document.querySelector('#brand').getBoundingClientRect().right <
            document.querySelector('#live').getBoundingClientRect().left,
        ),
      );
      await page.click('#showSubway');
      await page.waitForFunction(() => document.querySelector('#feed').textContent !== 'Verbinde …');
      await page.route('https://start.vag.de/**', (route) => route.abort());
      await page.click('#info');
      await page.click('#retry');
      await page.waitForFunction(
        () =>
          document.querySelector('#feed').textContent === 'Keine Daten' &&
          !document.querySelector('.mini:not([hidden]),.trainTag:not([hidden])'),
      );
      assert.match(await page.locator('#note').innerText(), /Keine Live-Daten/);
      assert.doesNotMatch(await page.locator('#rows').innerText(), /Min\./);
      console.log('Keine Fahrten bei Ausfall');
      await page.close();
      const scaled = await browser.newPage({
        viewport: { width: 728, height: 800 },
        deviceScaleFactor: 1.65,
      });
      scaled.on('pageerror', (m) => errors.push(m.message));
      // Test labels against actual rendered station pixels, with no trains covering the pins.
      const sample = require('../data/example3.json');
      const at = new Date(Date.parse(sample.Fahrtverlauf[2].AbfahrtszeitIst) + 10000);
      await scaled.addInitScript((ms) => {
        Date.now = () => ms;
      }, at.getTime());
      let response = 'empty';
      await scaled.route('https://start.vag.de/**', (route) => {
        const url = new URL(route.request().url());
        if (url.pathname.includes('Abfahrten/')) {
          const vgn = url.pathname.split('/').at(-1);
          const base = {
            Linienname: 'U3',
            Betriebstag: sample.Betriebstag,
            Fahrtnummer: sample.Fahrtnummer,
            Produkt: 'UBahn',
            HaltesteigText: '4',
            Richtungstext: 'Nordwestring',
            Richtung: 'Richtung1',
            Prognose: true,
            AbfahrtszeitSoll: new Date(+at + 120000).toISOString(),
            AbfahrtszeitIst: new Date(+at + 224000).toISOString(),
          };
          const rows = [
            base,
            { ...base, Fahrtnummer: 71, FaelltAus: true },
            { ...base, Fahrtnummer: 72, Einsteigeverbot: true },
            { ...base, Fahrtnummer: 73, AbfahrtszeitenAusblenden: true },
            { ...base, Fahrtnummer: 74, Prognose: false },
            { ...base, Produkt: 'Bus', Linienname: '36', Fahrtnummer: 80, Richtungstext: 'Plärrer' },
            { ...base, Produkt: 'Tram', Linienname: '5', Fahrtnummer: 81, Richtungstext: 'Tiergarten' },
          ];
          return route.fulfill({
            json: {
              VGNKennung: Number(vgn),
              Metadata: { Timestamp: at.toISOString() },
              Abfahrten: vgn === '505' ? rows : [],
              Sonderinformationen: ['Bauarbeiten Test'],
            },
          });
        }
        if (!route.request().url().includes('UBahn?')) return route.fulfill({ json: sample });
        const Metadata = { Timestamp: new Date(+at - (response === 'stale' ? 300000 : 0)).toISOString() };
        const trip = {
          Linienname: 'U3',
          Betriebstag: sample.Betriebstag,
          Fahrtnummer: sample.Fahrtnummer,
          Startzeit: sample.Fahrtverlauf[0].AbfahrtszeitIst,
          Endzeit: sample.Fahrtverlauf.at(-1).AnkunftszeitIst,
        };
        return route.fulfill({ json: { Metadata, Fahrten: response === 'empty' ? [] : [trip] } });
      });
      await scaled.goto(pathToFileURL(path.resolve('../Linienblick-Netz.html')).href + '#demo');
      await scaled.waitForSelector('#loading', { state: 'hidden' });
      await scaled.waitForFunction(() => document.querySelector('#note').textContent.includes('VAG · Stand'));
      assert.equal(await scaled.locator('.mini:visible').count(), 0);
      await scaled.selectOption('#select', '14');
      const checkPin = async (name) => {
        await scaled.waitForTimeout(1250);
        const dims = await scaled.evaluate(() =>
          ['scene', 'labels'].map((id) => {
            const r = document.getElementById(id).getBoundingClientRect();
            return [r.left, r.top, r.width, r.height];
          }),
        );
        assert.deepEqual(dims[0], dims[1]);
        const rect = await scaled.locator('.place.active:visible').boundingBox();
        assert.ok(rect, 'Station label visible');
        const x = Math.round(rect.x + rect.width / 2),
          y = Math.round(rect.y + rect.height + 23);
        const png = PNG.sync.read(
          await scaled.screenshot({ timeout: 60000, path: 'build/' + name + '.png', scale: 'css' }),
        );
        function pixel(dx, dy) {
          const i = ((y + dy) * png.width + x + dx) * 4;
          return png.data.subarray(i, i + 3);
        }
        assert.ok(
          pixel(0, 0).every((v) => v > 230),
          name + ' white pin center',
        );
        for (const [dx, dy] of [
          [9, 0],
          [-9, 0],
          [0, 9],
          [0, -9],
        ]) {
          const [red, green, blue] = pixel(dx, dy);
          assert.ok(red < 65 && green < 145 && blue > 170, name + ' blue pin ring ' + [...pixel(dx, dy)]);
        }
        console.log(name, dims[0], x, y);
      };
      await checkPin('scaled');
      await scaled.click('#plus');
      await scaled.click('#plus');
      await checkPin('zoom-in');
      for (let i = 0; i < 4; i++) await scaled.click('#minus');
      await checkPin('zoom-out');
      await scaled.click('#tilt');
      await scaled.setViewportSize({ width: 390, height: 844 });
      await checkPin('phone');
      await scaled.click('#U2');
      await scaled.selectOption('#select', '6');
      await scaled.click('#U3');
      assert.equal(await scaled.locator('#title').innerText(), 'Opernhaus');
      await scaled.click('#open-departures');
      await scaled.waitForSelector('#sheetBody .out');
      assert.equal(await scaled.locator('#sheetBody .departure').count(), 4);
      const board = await scaled.locator('#sheetBody').innerText();
      for (const token of ['Gleis 4', 'Fällt aus', 'Kein Einstieg', 'Fahrplan', '+1 min 44 s'])
        assert.ok(board.includes(token), token);
      await scaled.screenshot({ path: 'build/phone-board.png', scale: 'css' });
      await scaled.click('#tab-messages');
      assert.equal(await scaled.locator('#sheetBody .alert').count(), 3);
      await scaled.click('#exitStation');
      // A dark embedding page must not change the surface under dark dialog text.
      await scaled.evaluate(() => (document.documentElement.style.colorScheme = 'dark'));
      await scaled.click('#connect');
      await scaled.waitForSelector('#changes .departure');
      assert.equal(await scaled.locator('#changes .departure').count(), 5);
      for (const id of ['connections', 'stationDialog', 'help']) {
        const surface = await scaled.locator('#' + id).evaluate((el) => getComputedStyle(el).backgroundColor);
        assert.equal(surface, 'rgb(255, 255, 255)', id);
      }
      await scaled.selectOption('#transport', 'Bus');
      assert.equal(await scaled.locator('#changes .departure').count(), 1);
      assert.match(await scaled.locator('#changes').innerText(), /Zu kurz/);
      await scaled.selectOption('#walk', '2');
      assert.match(await scaled.locator('#changes').innerText(), /1 Min. Puffer/);
      await scaled.selectOption('#transport', 'Tram');
      assert.match(await scaled.locator('#changes').innerText(), /Tiergarten/);
      await scaled.click('#exitConnections');
      response = 'stale';
      await scaled.click('#info');
      await scaled.click('#retry');
      await scaled.waitForFunction(() => document.querySelector('#feed').textContent === 'Keine Daten');
      response = 'ok';
      await scaled.evaluate(() => dispatchEvent(new Event('online')));
      await scaled.locator('.mini:visible').first().waitFor();
      await scaled.locator('.mini:visible').first().click({ force: true });
      await scaled.waitForFunction(() => document.querySelector('#kicker').textContent.includes('Mitfahrt'));
      await scaled.click('#fit');
      await scaled.waitForTimeout(1600);
      assert.equal(await scaled.locator('#feed').innerText(), 'Live · VAG');
      console.log('Veraltete Daten, Wiederverbindung und Mitfahrt OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
