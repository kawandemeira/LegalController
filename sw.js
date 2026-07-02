/* =========================================================
   Pauta — Service Worker
   Estratégia:
   - App shell (index, manifest, ícones): pré-cache na instalação
   - Navegação: rede primeiro, com fallback ao cache (funciona offline)
   - CDNs (Tailwind, FontAwesome, fontes, html2pdf): stale-while-revalidate
   Para publicar uma atualização do app, incremente a VERSION abaixo.
   ========================================================= */

const VERSION = 'pauta-v1';
const SHELL_CACHE = VERSION + '-shell';
const RUNTIME_CACHE = VERSION + '-runtime';

const SHELL = [
    './',
    './index.html',
    './manifest.json',
    './icon.png',
    './icon-192.png',
    './icon-maskable.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(SHELL_CACHE)
            .then((cache) => cache.addAll(SHELL))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    // Navegação (abrir o app): rede primeiro, fallback ao shell em cache
    if (req.mode === 'navigate') {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    const copy = res.clone();
                    caches.open(SHELL_CACHE).then((c) => c.put('./index.html', copy));
                    return res;
                })
                .catch(() => caches.match('./index.html'))
        );
        return;
    }

    // Demais recursos (CDNs, ícones, fontes): stale-while-revalidate
    event.respondWith(
        caches.match(req).then((cached) => {
            const fetched = fetch(req)
                .then((res) => {
                    if (res && (res.status === 200 || res.type === 'opaque')) {
                        const copy = res.clone();
                        caches.open(RUNTIME_CACHE).then((c) => c.put(req, copy));
                    }
                    return res;
                })
                .catch(() => cached);
            return cached || fetched;
        })
    );
});
