const fs = require('node:fs'),
  esbuild = require('esbuild');
const { gzipSync, gunzipSync } = require('node:zlib');
const unpack = (name) => JSON.parse(gunzipSync(fs.readFileSync('data/' + name + '.gz')));
const city = unpack('city');
for (const [k, v] of Object.entries(unpack('extension'))) city[k].push(...v);
Object.assign(city.routes, JSON.parse(fs.readFileSync('data/tram.json', 'utf8')));
const csv = (name) =>
  fs
    .readFileSync('data/' + name + '.csv', 'utf8')
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((s) => s.split(';'));
const types = {},
  fleet = {};
for (const [number, type, length, count, ...doors] of csv('fahrzeugtypen-tram')) {
  fleet[number] = type;
  types[type] = { length: length / 1000, doors: doors.slice(0, Number(count)).map((x) => x / 1000) };
}
const normalize = (s) =>
  s
    .toLowerCase()
    .replace(/^nürnberg[- ]/, '')
    .replace(/str\./g, 'straße')
    .replace(/[ .-]/g, '');
const equipment = {};
for (const row of csv('haltestellen-tram')) {
  const features = [
    'WC',
    null,
    'Barrierefreies WC',
    'Bike & Ride',
    'Fahrradbox',
    'Park & Ride',
    'Taxi',
    'Fahrkartenautomat',
    'Verkaufsstelle',
    'Barrierearm',
  ].filter((x, i) => x && row[i + 2] === 'x' && !(i === 9 && row[12]));
  equipment[normalize(row[1])] = {
    features,
    wc: row[3],
    connections: ['U-Bahn', 'Tram', 'Bus', 'DB'].filter((x, i) => row[i + 13] === 'x'),
  };
}
const tramStops = {};
const aliases = {
  'Nürnberg Hbf': 'Hauptbahnhof',
  'Nürnberg Ost': 'Ostbahnhof',
  'Fliegerstr.': 'Fliegerstraße / EWF',
  'Arminiusstr.': 'Arminusstraße',
};
for (const [line, r] of Object.entries(city.routes)) {
  if (line.startsWith('U')) continue;
  for (const [name, id] of r.stops) {
    const info = equipment[normalize(aliases[name] ?? name)];
    if (info) tramStops[id] = info;
  }
}
const result = esbuild.buildSync({
  entryPoints: ['src/index.js'],
  write: false,
  define: {
    HOSTED: JSON.stringify(process.env.HOSTED === '1'),
    TRAM_TYPES: JSON.stringify(types),
    TRAM_FLEET: JSON.stringify(fleet),
    TRAM_STOPS: JSON.stringify(tramStops),
  },
  bundle: true,
  minify: true,
  legalComments: 'inline',
  target: 'es2022',
});
const script = result.outputFiles[0].text.replaceAll('</script', '<\\/script');
const externalScript = process.env.EXTERNAL_SCRIPT === '1';
if (externalScript) fs.writeFileSync('../app.js', script);
fs.writeFileSync(
  '../Linienblick-Netz.html',
  fs
    .readFileSync('src/index.html', 'utf8')
    .replace(
      'STATION_CSS',
      () => fs.readFileSync('src/station.css', 'utf8') + fs.readFileSync('src/way.css', 'utf8'),
    )
    .replace(
      '</head>',
      process.env.HOSTED === '1'
        ? '<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/icon-192.png"><meta name="theme-color" content="#15293e"></head>'
        : '</head>',
    )
    .replace('WAY_UI', () => fs.readFileSync('src/way.html', 'utf8'))
    .replace('CITY_DATA', gzipSync(JSON.stringify(city)).toString('base64'))
    .replace('<script>MAIN_CODE</script>', () =>
      externalScript ? '<script src="/app.js"></script>' : '<script>' + script + '</script>',
    )
    .replace('</html>', '</html>\n<!--\n' + fs.readFileSync('node_modules/three/LICENSE', 'utf8') + '\n-->'),
);
