self.addEventListener('push', function(event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch(e) {}
  var title = data.title || 'MIA';
  var options = {
    body: data.body || '',
    tag: data.tag || 'mia-lembrete'
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({type: 'window'}).then(function(clientList) {
      for (var i = 0; i < clientList.length; i++) {
        var client = clientList[i];
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('https://caiomancuso.github.io/mia/');
    })
  );
});

/* ── App instalável: casca offline ──
   Página: rede primeiro (sempre pega a versão nova), cache só se estiver sem rede.
   Bibliotecas e fontes de CDN: cache primeiro. Supabase e demais APIs: nunca passam pelo cache. */
var MIA_CACHE = 'mia-shell-v1';
var MIA_SHELL = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
var MIA_CDN = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', function(event) {
  event.waitUntil(caches.open(MIA_CACHE).then(function(c) { return c.addAll(MIA_SHELL); }).catch(function() {}));
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.filter(function(k) { return k.indexOf('mia-shell-') === 0 && k !== MIA_CACHE; }).map(function(k) { return caches.delete(k); }));
    }).then(function() { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (MIA_CDN.indexOf(url.hostname) !== -1) {
    event.respondWith(caches.open(MIA_CACHE).then(function(c) {
      return c.match(req).then(function(hit) {
        return hit || fetch(req).then(function(res) {
          if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone());
          return res;
        });
      });
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(req).then(function(res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(MIA_CACHE).then(function(c) { c.put(req, copy); }); }
      return res;
    }).catch(function() {
      return caches.match(req).then(function(hit) { return hit || (req.mode === 'navigate' ? caches.match('./') : Response.error()); });
    })
  );
});
