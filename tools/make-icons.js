// node tools/make-icons.js → pwa/icons/*.png  (a polc-logó: fa kocka vörös szívvel, sötét borvörös háttéren)
// Playwright rajzolja ki az SVG-t; az eredmény a repóban van, a build nem igényli.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const svg = (size, mode) => {   // mode: 'any' (lekerekített, átlátszó sarok) | 'full' (teli négyzet: maszkolható / iOS)
  const rx = mode === 'any' ? 112 : 0, k = mode === 'any' ? 1 : 0.84;   // a teli változatnál a kocka kisebb (biztonságos zóna)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512"><defs>
<radialGradient id="bg" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#4a2230"/><stop offset="1" stop-color="#1a0c11"/></radialGradient>
<linearGradient id="wd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e7c690"/><stop offset="1" stop-color="#b6844a"/></linearGradient>
<linearGradient id="ht" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="#d4445c"/><stop offset="1" stop-color="#7e1829"/></linearGradient>
<filter id="sh" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="16" stdDeviation="16" flood-color="#000" flood-opacity=".5"/></filter>
<clipPath id="cp"><rect x="116" y="116" width="280" height="280" rx="58"/></clipPath></defs>
<rect width="512" height="512" rx="${rx}" fill="url(#bg)"/>
<g transform="translate(256 256) scale(${k}) rotate(-8) translate(-256 -256)">
<rect x="116" y="116" width="280" height="280" rx="58" fill="url(#wd)" filter="url(#sh)"/>
<g clip-path="url(#cp)" fill="none" stroke="#7a4a1f" stroke-opacity=".16" stroke-width="3">
<path d="M100 160 C 200 140 320 190 420 150"/><path d="M100 205 C 210 185 330 235 420 195"/><path d="M100 250 C 190 232 330 280 420 240"/>
<path d="M100 295 C 200 276 320 326 420 286"/><path d="M100 340 C 210 322 330 372 420 332"/><path d="M100 385 C 190 368 330 416 420 376"/></g>
<rect x="120" y="120" width="272" height="272" rx="54" fill="none" stroke="#fff5dc" stroke-opacity=".55" stroke-width="4"/>
<path d="M124 190 Q124 124 190 124 L330 124" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="6" stroke-linecap="round"/>
<g transform="translate(256 264) scale(11.2) translate(-12 -13.9)"><path d="M12 20.2S4.5 15.6 4.5 9.8A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 2.2c0 5.8-7.5 10.4-7.5 10.4z" fill="url(#ht)" stroke="#4a0d19" stroke-opacity=".45" stroke-width=".35"/>
<ellipse cx="9" cy="9.6" rx="1.7" ry=".95" fill="#fff" fill-opacity=".38" transform="rotate(-28 9 9.6)"/></g>
</g></svg>`;
};
(async () => {
  const out = path.join(__dirname, '..', 'pwa', 'icons'); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), page = await b.newPage();
  for (const [name, size, mode] of [['icon-192.png', 192, 'any'], ['icon-512.png', 512, 'any'], ['icon-maskable-512.png', 512, 'full'], ['apple-touch-icon.png', 180, 'full']]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent('<style>html,body{margin:0;background:transparent}</style>' + svg(size, mode));
    await page.screenshot({ path: path.join(out, name), omitBackground: mode === 'any', clip: { x: 0, y: 0, width: size, height: size } });
    console.log(name, size);
  }
  await b.close();
  // 256 színre kvantálás (PIL, ha van): 680 KB → ~100 KB; a kép lágy színátmenetei így is jól néznek ki
  const py = "import sys\nfrom PIL import Image\nfor f in sys.argv[1:]:\n    im=Image.open(f); q=im.quantize(colors=256, method=Image.FASTOCTREE if im.mode=='RGBA' else Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG); q.save(f, optimize=True)\n";
  const r = require('child_process').spawnSync('python3', ['-c', py].concat(fs.readdirSync(out).filter(f => /\.png$/.test(f)).map(f => path.join(out, f))), { encoding: 'utf8' });
  console.log(r.status === 0 ? 'kvantálva' : 'kvantálás kihagyva: ' + (r.stderr || '').split('\n').slice(-2).join(' '));
})();
