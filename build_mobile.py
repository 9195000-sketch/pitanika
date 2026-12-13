#!/usr/bin/env python3
"""Телефонная версия прототипа «Питаника».

Берёт свежую сборку ../pitanika-app.html (её делает основная сборка, build.mjs)
и кладёт в dist/ всё, что нужно для установки на iPhone как приложение:
index.html (с правками под весь экран и безопасные зоны), manifest, иконки, sw.js.
Сам прототип не меняется: после каждой новой сборки просто запустить этот скрипт ещё раз.

  python3 build_mobile.py
"""
import hashlib, json, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'pitanika-app.html')
RING = os.path.join(HERE, '..', '..', 'design', 'assets', 'pitanika-ring.png')
DIST = os.path.join(HERE, 'dist')

HEAD = '''<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Питаника">
<meta name="theme-color" content="#ffffff">
<meta name="format-detection" content="telephone=no">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="icon" type="image/png" href="icon-192.png">
<link rel="manifest" href="manifest.webmanifest">'''

CSS = '''<style id="mobile-shell">
/* телефонная версия: экран на всю ширину, сверху вырез, снизу полоса «домой» */
html.m-app,html.m-app body{background:var(--m-top,#fff);touch-action:manipulation}
html.m-app body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
html.m-app input,html.m-app textarea{-webkit-user-select:text;user-select:text}
html.m-app input,html.m-app textarea,html.m-app select{font-size:max(16px,1em)}
@media (min-width:441px){html.m-app:not(.m-wide),html.m-app:not(.m-wide) body{background:#e9efe9}}
html.m-wide #m-bot{display:none}
#m-bot{position:fixed;left:0;right:0;bottom:0;height:var(--m-sab,0px);background:var(--m-bot,#fff);z-index:0}
html.m-app body.mob #phone{top:var(--m-sat,0px)}
</style>'''

JS = r'''
;(function () {
  // безопасные зоны iPhone (вырез сверху, полоса снизу) в пикселях экрана
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
  document.body.appendChild(probe);
  const bot = document.createElement('div'); bot.id = 'm-bot'; document.body.insertBefore(bot, document.body.firstChild);
  document.documentElement.classList.add('m-app');
  const safe = () => { const cs = getComputedStyle(probe); return { t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0 }; };
  const baseLayout = layout;
  layout = function () {
    const w = innerWidth, h = innerHeight, phone = $('#phone'), root = document.documentElement.style, H = document.documentElement.classList;
    // планшет и компьютер: широкий режим основной сборки (меню слева, правая панель)
    if (w >= 744 && h >= 560) {
      H.add('m-wide'); phone.style.left = ''; phone.style.removeProperty('--tb');
      root.setProperty('--m-sat', '0px'); root.setProperty('--m-sab', '0px');
      return baseLayout();
    }
    H.remove('m-wide');
    // телефон и узкое окно: вид приложения без рамки и правой панели; шире iPhone — колонка по центру
    const W = Math.min(w, 440), B = document.body.classList;
    B.add('mob'); ['desk', 'wide', 'wl', 'wp', 'web'].forEach((c) => B.remove(c));
    const sa = safe(), z = W / 390;
    // экран приложения: от выреза до полосы «домой»; таб-бар стоит над полосой, как в нативных приложениях
    const bottom = sa.b ? Math.max(sa.b - 12, 0) : 0;
    const ph = Math.round((h - sa.t - bottom) / z);
    root.setProperty('--m-sat', sa.t + 'px'); root.setProperty('--m-sab', bottom + 'px');
    phone.style.setProperty('--ph', ph + 'px'); phone.style.setProperty('--z', z);
    phone.style.setProperty('--tb', (sa.b ? 53 : 63) + 'px');
    phone.style.height = ph + 'px'; phone.style.left = Math.round((w - W) / 2) + 'px';
    const was = app.wide; app.z = z; app.ph = ph; app.wide = false;
    if (was && app.root) app.refresh();
    if (typeof renderNav === 'function') renderNav();
  };
  // цвет полос над и под экраном берём с края текущего экрана (тёмные экраны — тёмные полосы)
  const colorAt = (x, y) => {
    let el = document.elementFromPoint(x, y);
    while (el && el !== document.body) { const c = getComputedStyle(el).backgroundColor; if (c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)) return c; el = el.parentElement; }
    return '#fff';
  };
  setInterval(() => {
    if (document.hidden || document.documentElement.classList.contains('m-wide')) return;
    const r = $('#phone').getBoundingClientRect(), x = r.left + r.width / 2;
    const root = document.documentElement.style;
    root.setProperty('--m-top', colorAt(x, r.top + 2)); root.setProperty('--m-bot', colorAt(x, r.bottom - 2));
  }, 300);
  // двойной тап не масштабирует страницу
  let lastTap = 0; document.addEventListener('touchend', (e) => { const n = Date.now(); if (n - lastTap < 300 && !e.target.closest('input,textarea')) e.preventDefault(); lastTap = n; }, { passive: false });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
'''

SW = '''// офлайн: сначала сеть (чтобы обновления приходили сразу), без сети — сохранённая копия
const CACHE = 'pitanika-%s';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))));
});
'''


def icon(size, pad=0.16):
    ring = Image.open(RING).convert('RGBA')
    img = Image.new('RGBA', (size, size), (255, 255, 255, 255))
    inner = int(size * (1 - 2 * pad))
    r = ring.resize((inner, inner), Image.LANCZOS)
    off = (size - inner) // 2
    img.alpha_composite(r, (off, off))
    return img.convert('RGB')


def main():
    html = open(SRC, encoding='utf-8').read()
    vp = '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">'
    if vp not in html or ';BOOT();' not in html or 'function layout()' not in html:
        sys.exit('Сборка прототипа изменилась: не нашёл viewport / BOOT / layout, обнови build_mobile.py')
    html = html.replace(vp, HEAD, 1)
    html = html.replace('</head>', CSS + '\n</head>', 1)
    i = html.rindex(';BOOT();')
    html = html[:i] + JS + html[i:]
    os.makedirs(DIST, exist_ok=True)
    open(os.path.join(DIST, 'index.html'), 'w', encoding='utf-8').write(html)
    for s in (180, 192, 512):
        icon(s).save(os.path.join(DIST, f'icon-{s}.png'))
    icon(512, pad=0.24).save(os.path.join(DIST, 'icon-maskable-512.png'))
    manifest = {
        'name': 'Питаника', 'short_name': 'Питаника', 'lang': 'ru',
        'start_url': './', 'scope': './', 'display': 'standalone', 'orientation': 'portrait',
        'background_color': '#ffffff', 'theme_color': '#ffffff',
        'icons': [
            {'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
            {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
            {'src': 'icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'},
        ],
    }
    json.dump(manifest, open(os.path.join(DIST, 'manifest.webmanifest'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    ver = hashlib.sha1(html.encode()).hexdigest()[:10]
    open(os.path.join(DIST, 'sw.js'), 'w').write(SW % ver)
    open(os.path.join(DIST, '.nojekyll'), 'w').write('')
    print('готово:', DIST, 'версия', ver)


if __name__ == '__main__':
    main()
