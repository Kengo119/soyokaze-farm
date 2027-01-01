const CACHE_NAME = 'soyokaze-island-v52';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './icon.svg',
  './assets/icon-180.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/ogp.png',
  './assets/title_bg.jpg',
  './assets/portraits/goran.jpg',
  './assets/portraits/chen.jpg',
  './assets/portraits/mirabelle.jpg',
  './assets/portraits/lily.jpg',
  './assets/portraits/lilia.jpg',
  './assets/portraits/ren.jpg',
  './assets/sprites/hero_walk.png',
  './assets/sprites/villagers/goran.png',
  './assets/sprites/villagers/goran_walk.png',
  './assets/sprites/villagers/chen.png',
  './assets/sprites/villagers/chen_walk.png',
  './assets/sprites/villagers/mirabelle.png',
  './assets/sprites/villagers/mirabelle_walk.png',
  './assets/sprites/villagers/lily.png',
  './assets/sprites/villagers/lily_walk.png',
  './assets/sprites/villagers/lilia.png',
  './assets/sprites/villagers/lilia_walk.png',
  './assets/sprites/villagers/ren.png',
  './assets/sprites/villagers/ren_walk.png',
  './assets/sprites/animals/dog.png',
  './assets/sprites/animals/cat.png',
  './assets/sprites/animals/turtle.png',
  './assets/sprites/animals/chicken.png',
  './assets/sprites/animals/cow.png',
  './assets/sprites/buildings/house.png',
  './assets/sprites/buildings/barn.png',
  './assets/sprites/buildings/shop.png',
  './assets/sprites/buildings/shrine.png',
  './assets/sprites/buildings/goran_house.png',
  './assets/sprites/buildings/lily_house.png',
  './assets/sprites/buildings/lilia_house.png',
  './assets/sprites/buildings/ren_house.png',
  './assets/sprites/trees/spring.png',
  './assets/sprites/trees/summer.png',
  './assets/sprites/trees/autumn.png',
  './assets/sprites/trees/winter.png',
  './assets/sprites/props/bin.png',
  './assets/sprites/props/board.png',
  './assets/sprites/props/well.png',
  './assets/sprites/props/lamp.png',
  './js/sound.js',
  './js/data.js',
  './js/varieties.js',
  './js/sprites.js',
  './js/state.js',
  './js/modals.js',
  './js/render.js',
  './js/game.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)));
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then(c => c.put(e.request, clone));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
