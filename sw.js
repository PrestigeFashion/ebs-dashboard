/* Catálogo Ventas — rápido con wifi malo y sin internet.
   - La página se abre al instante desde lo guardado en el equipo; por detrás se revisa
     si hay una versión nueva (inventario del día). Si la hay, se guarda y la página avisa
     para actualizar. Así nunca se queda esperando una señal mala.
   - Si el equipo todavía no tiene nada guardado, se baja de internet normal.
   - Las fotos se guardan cuando se ven (o con "📥 Sin internet") y salen de lo guardado.
   - La librería de Excel se guarda la primera vez que se usa. */
var PAGINA = 'cv-pagina-v1', FOTOS = 'cv-fotos-v1', LIBS = 'cv-libs-v1';
var MAX_FOTOS = 3000;

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(PAGINA).then(function(c){
    return c.match('./').then(function(hit){
      var lista = ['./manifest.webmanifest', './icon-192.png', './icon-512.png'];
      if(!hit) lista.unshift('./');
      return c.addAll(lista).catch(function(){});
    });
  }).then(function(){ return self.skipWaiting(); }));
});

self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){ return [PAGINA, FOTOS, LIBS].indexOf(k) < 0 && k.indexOf('cv-') === 0; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

function fechaDe(txt){ var m = /Actualizado:\s*([0-9\/]+)/.exec(txt || ''); return m ? m[1] : ''; }

/* baja la página de internet y, si cambió, la guarda y avisa a las pestañas abiertas */
var revisando = null, revisandoDesde = 0;
var servido = {};   /* qué versión (ETag) se le dio a cada pestaña al abrir */
function revisar(){
  if(revisando && Date.now() - revisandoDesde < 20000) return revisando;   // una revisión colgada no frena las siguientes
  revisandoDesde = Date.now();
  var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  if(ctl) setTimeout(function(){ ctl.abort(); }, 180000);
  var esta = revisando = caches.open(PAGINA).then(function(c){
    return c.match('./').then(function(vieja){
      /* URL única: así una descarga colgada no bloquea la siguiente. Primero solo la
         cabecera (ETag): si no cambió, no se baja nada. */
      var etv = vieja && vieja.headers.get('etag'), op = { cache: 'no-store', signal: ctl ? ctl.signal : undefined };
      var cab = etv ? fetch('./?cv=' + Date.now(), Object.assign({ method: 'HEAD' }, op)).then(function(h){ return h.ok ? h.headers.get('etag') : null; }, function(){ return null; }) : Promise.resolve(null);
      return cab.then(function(et){
        if(et && et === etv) return null;                        // no cambió
        return fetch('./?cv=' + Date.now(), op);
      }).then(function(r){
        if(!r || !r.ok) return;
        return r.clone().text().then(function(txt){
          if(txt.length < 100000 || txt.indexOf('const PRODUCTS=') < 0) return;   // respuesta rara: no se guarda
          var nueva = fechaDe(txt);
          return (vieja ? vieja.clone().text() : Promise.resolve('')).then(function(vtxt){
            var antes = fechaDe(vtxt), cambio = !vieja || vtxt.length !== txt.length || vtxt !== txt;
            return c.put('./', r).then(function(){
              if(vieja && cambio) return self.clients.matchAll({ type: 'window' }).then(function(cs){
                cs.forEach(function(cl){ cl.postMessage({ tipo: 'nueva-version', fecha: nueva, antes: antes }); });
              });
            });
          });
        });
      });
    });
  }).catch(function(){}).then(function(){ if(revisando === esta) revisando = null; });
  return esta;
}

var recortando = false;
function recortar(){
  if(recortando) return; recortando = true;
  caches.open(FOTOS).then(function(c){
    return c.keys().then(function(ks){
      var sobran = ks.length - MAX_FOTOS;
      return Promise.all(ks.slice(0, Math.max(0, sobran)).map(function(k){ return c.delete(k); }));
    });
  }).then(function(){ recortando = false; }, function(){ recortando = false; });
}

/* La página pide 'revisar': se revisa internet y se le contesta qué versión tiene guardada el equipo,
   para que la página sepa si ella es vieja (aunque el aviso de la revisión al abrir no le haya llegado). */
self.addEventListener('message', function(e){
  var d = e.data, tipo = typeof d === 'string' ? d : (d && d.tipo);
  if(tipo !== 'revisar') return;
  var src = e.source;
  var p = revisar().then(function(){
    return caches.open(PAGINA).then(function(c){ return c.match('./'); }).then(function(r){
      if(!r || !src) return;
      var et = r.headers.get('etag') || '';
      return r.clone().text().then(function(t){ src.postMessage({ tipo: 'estado', servido: servido[src.id] || null, actual: et, fecha: fechaDe(t) }); });
    });
  }).catch(function(){});
  if(e.waitUntil) e.waitUntil(p);
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if(req.method !== 'GET') return;
  var url = new URL(req.url);

  /* la página (con o sin ?c= del link del cliente) */
  if(req.mode === 'navigate' && url.origin === self.location.origin){
    e.respondWith(caches.open(PAGINA).then(function(c){
      return c.match('./').then(function(hit){
        if(hit){ var id = e.resultingClientId || e.clientId; if(id) servido[id] = hit.headers.get('etag') || ''; e.waitUntil(revisar()); return hit; }       // al instante desde el equipo
        return fetch(req).then(function(r){
          if(r && r.ok){ var copia = r.clone(); c.put('./', copia); }
          return r;
        }).catch(function(){
          return new Response('<meta name="viewport" content="width=device-width"><h2 style="font-family:sans-serif;padding:20px">Sin internet y el catálogo todavía no está guardado en este equipo. Ábrelo una vez con internet.</h2>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        });
      });
    }));
    return;
  }

  /* fotos */
  if(url.hostname === 'tmpmulimph2.olk.topmanage.cloud' && url.pathname.toLowerCase().indexOf('pic.aspx') >= 0){
    e.respondWith(caches.open(FOTOS).then(function(c){
      return c.match(req.url).then(function(hit){
        if(hit) return hit;
        return fetch(req.url, { mode: 'no-cors' }).then(function(r){
          c.put(req.url, r.clone()).then(recortar, function(){});
          return r;
        });
      });
    }));
    return;
  }

  /* librería de Excel */
  if(url.hostname === 'cdn.sheetjs.com' || url.hostname === 'cdn.jsdelivr.net'){
    e.respondWith(caches.open(LIBS).then(function(c){
      return c.match(req.url).then(function(hit){
        if(hit) return hit;
        return fetch(req).then(function(r){ c.put(req.url, r.clone()); return r; });
      });
    }));
    return;
  }

  /* archivos propios (manifest, íconos): de internet si hay, si no lo guardado */
  if(url.origin === self.location.origin && url.pathname.indexOf('sw.js') < 0){
    e.respondWith(fetch(req).catch(function(){ return caches.match(req, { ignoreSearch: true }); }));
  }
});
