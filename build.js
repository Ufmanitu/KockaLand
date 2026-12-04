// node build.js → dist/index.html  (CSS + JS beágyazva, a template.html helyőrzőibe)
const fs = require('fs'), path = require('path');
const R = p => path.join(__dirname, p);
const readIf = p => fs.existsSync(R(p)) ? fs.readFileSync(R(p), 'utf8') : '';
const JS = ['engine', 'data-base', 'data-randi', 'data-utazas', 'data-kaja', 'data-fozes', 'data-films', 'data-mozi', 'data-kezmuves', 'data-konyv', 'data-meghitt', 'core', 'pwa', 'play', 'editor', 'shelf', 'library', 'spine', 'library-ui', 'decor', 'decor-ghost', 'decor-lantern', 'glass-img', 'decor-glass', 'dragon-img', 'decor-tamasz', 'decor-cat', 'decor-owl', 'decor-plant', 'decor-nook', 'lib3d-sdf', 'lib3d-kit', 'lib3d', 'lib3d-dragon', 'lib3d-lamps', 'lib3d-tamasz', 'lib3d-nook','lib3d-nookzoom', 'lib3d-pets', 'lib3d-pets2',  'misc', 'app'];
const CSS = ['base', 'play', 'editor', 'shelf', 'decor', 'decor2', 'lib3d', 'misc'];
const js = JS.map(f => readIf('src/' + f + '.js')).filter(Boolean).join('\n\n');
const css = CSS.map(f => readIf('src/css/' + f + '.css')).filter(Boolean).join('\n\n');
let out = fs.readFileSync(R('src/template.html'), 'utf8');
out = out.replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js);
fs.mkdirSync(R('dist'), { recursive: true });
fs.writeFileSync(R('dist/index.html'), out);
// önálló oldal (GitHub Pages / közvetlen megnyitás): ugyanaz a váz, amit az Artifact is köré tesz
const skel = '<!doctype html><html lang="hu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body>\n';
// PWA (csak az önálló oldalon): manifest + ikonok + service worker; a window.__PWA jelző kapcsolja be a regisztrációt és a helyi Three.js-t (az Artifactban nincs)
const pwaHead = '<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#eee4d6" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0f0a0c" media="(prefers-color-scheme: dark)">' +
  '<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Kockázzunk"><meta name="apple-mobile-web-app-status-bar-style" content="default">' +
  '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png"><link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png"><script>window.__PWA=1</script>';
const page = skel.replace('</head>', pwaHead + '</head>') + out + '\n</body></html>\n';
fs.writeFileSync(R('dist/standalone.html'), page);
const site = R('dist/site'); fs.rmSync(site, { recursive: true, force: true }); fs.mkdirSync(site + '/icons', { recursive: true }); fs.mkdirSync(site + '/vendor', { recursive: true });
fs.writeFileSync(site + '/index.html', page);
fs.copyFileSync(R('pwa/manifest.webmanifest'), site + '/manifest.webmanifest');
fs.readdirSync(R('pwa/icons')).forEach(f => fs.copyFileSync(R('pwa/icons/' + f), site + '/icons/' + f));
fs.copyFileSync(R('pwa/three.min.js'), site + '/vendor/three.min.js');
const ver = require('crypto').createHash('sha1').update(page).digest('hex').slice(0, 10);
fs.writeFileSync(site + '/sw.js', fs.readFileSync(R('pwa/sw.js'), 'utf8').replace("'__VERSION__'", "'" + ver + "'"));
console.log('dist/site/ (PWA) sw ' + ver + ' · dist/index.html', (out.length / 1024).toFixed(1) + ' KB', '(js ' + (js.length / 1024).toFixed(1) + ' KB, css ' + (css.length / 1024).toFixed(1) + ' KB)');
