/* Usar sin internet (para vendedores de viaje):
   - registra sw.js: la página y las fotos vistas quedan guardadas en el equipo;
   - botón "📥 Sin internet" para guardar de una vez las fotos de lo filtrado;
   - el pedido (carrito) se guarda en el equipo y no se pierde al cerrar;
   - sin internet, WhatsApp se abre directo en la app (el mensaje sale cuando vuelva la señal);
   - aviso arriba cuando no hay conexión, con la fecha de los datos. */
(function(){
  var $ = function(id){ return document.getElementById(id); };
  var http = location.protocol === 'https:' || location.hostname === 'localhost';
  document.querySelectorAll('#off-css,#off-pill,#off-modal,#off-btn,#off-new').forEach(function(e){ e.remove(); });

  if(http && 'serviceWorker' in navigator){
    navigator.serviceWorker.register('sw.js').catch(function(e){ console.warn('sw', e); });
    /* la página sale al instante de lo guardado; si llega inventario nuevo, avisar o recargar */
    var t0 = Date.now();
    function fechaNum(t){ var m = String(t || '').match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? +(m[3] + m[2] + m[1]) : 0; }
    var miFecha = fechaNum(($('fecha-pub') || {}).textContent);
    /* ¿Se puede recargar sin molestar? El pedido queda guardado en el equipo, así que solo esperamos
       si la persona está escribiendo o tiene una ventana abierta. */
    function libre(){
      var a = document.activeElement;
      if(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return false;
      return ![].some.call(document.querySelectorAll('.modal-overlay,#qs-ov,#off-modal,#alex-modal'), function(e){ return getComputedStyle(e).display !== 'none'; });
    }
    var autoHasta = Date.now() + 10000; /* recarga sola solo al abrir o al volver a la app; si ya está usándola, avisa */
    function hayNueva(fecha){
      if(document.visibilityState === 'visible' && Date.now() < autoHasta && libre()){ location.reload(); return; }
      if(document.visibilityState !== 'visible'){ pendiente = true; return; }
      var nb = $('off-new');
      if(!nb){ nb = document.createElement('div'); nb.id = 'off-new'; document.body.appendChild(nb); }
      nb.innerHTML = (fecha && fechaNum(fecha) > miFecha ? '📦 Hay inventario nuevo (' + fecha + ')' : '✨ Hay una versión nueva de la página') + ' <button type="button">Actualizar</button><button type="button" class="nx">✕</button>';
      nb.querySelector('button').onclick = function(){ location.reload(); };
      nb.querySelector('.nx').onclick = function(){ nb.remove(); };
    }
    var pendiente = false;
    navigator.serviceWorker.addEventListener('message', function(ev){
      var d = ev.data || {};
      if(d.tipo === 'estado'){
        /* respuesta a 'revisar': ¿lo que tiene guardado el equipo es distinto de esta página? */
        var mio = d.servido || miEtag;
        if(!mio || !d.actual || mio === d.actual) return;
        if(d.fecha && fechaNum(d.fecha) && fechaNum(d.fecha) < miFecha) return;
        hayNueva(d.fecha); return;
      }
      if(d.tipo !== 'nueva-version') return;
      if(d.fecha && fechaNum(d.fecha) && fechaNum(d.fecha) < miFecha) return;
      hayNueva(d.fecha);
    });
    /* Si el equipo ya bajó una versión más nueva (p. ej. la página quedó abierta días), cambiar a esa. */
    /* Qué versión es esta página: la que estaba guardada al abrirla (la página se sirve desde lo guardado). */
    var miEtag = null;
    try { caches.open('cv-pagina-v1').then(function(c){ return c.match('./'); }).then(function(r){ if(r && miEtag === null) miEtag = r.headers.get('etag') || ''; }); } catch(e){}
    async function comparar(){
      try {
        var c = await caches.open('cv-pagina-v1'), r = await c.match('./'); if(!r) return;
        var et = r.headers.get('etag') || '';
        if(miEtag === null){ miEtag = et; return; }
        if(!et || et === miEtag) return;
        var t = await r.text(), m = t.match(/Actualizado: ([0-9\/]+)/);
        if(m && fechaNum(m[1]) < miFecha) return;
        hayNueva(m ? m[1] : '');
      } catch(e){}
    }
    setTimeout(comparar, 3000);
    setTimeout(function(){ pedirRevision(); }, 1200);   /* al abrir: revisar y que el equipo conteste si esta página es vieja */
    var oculto = 0;
    document.addEventListener('visibilitychange', function(){
      if(document.visibilityState === 'hidden'){ oculto = Date.now(); return; }
      if(pendiente){ pendiente = false; if(libre()){ location.reload(); return; } }
      if(Date.now() - oculto > 2 * 60 * 1000){ autoHasta = Date.now() + 10000; pedirRevision(); setTimeout(comparar, 1500); }
    });
    function pedirRevision(){ if(navigator.onLine && navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage('revisar'); }
    window.addEventListener('online', pedirRevision);
    setInterval(function(){ pedirRevision(); setTimeout(comparar, 60000); }, 30 * 60 * 1000);
    var mf = document.querySelector('link[rel=manifest]');
    if(!mf){ mf = document.createElement('link'); mf.rel = 'manifest'; mf.href = 'manifest.webmanifest'; document.head.appendChild(mf); }
    if(!document.querySelector('meta[name=theme-color]')){ var tc = document.createElement('meta'); tc.name = 'theme-color'; tc.content = '#0f1117'; document.head.appendChild(tc); }
    if(!document.querySelector('link[rel=apple-touch-icon]')){ var ai = document.createElement('link'); ai.rel = 'apple-touch-icon'; ai.href = 'icon-192.png'; document.head.appendChild(ai); }
  }

  var st = document.createElement('style'); st.id = 'off-css';
  st.textContent =
    '#off-pill{position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:400;background:#f59e0b;color:#111;font-size:12px;font-weight:700;border-radius:999px;padding:5px 14px;box-shadow:0 4px 14px rgba(0,0,0,.3);display:none;}' +
    '#off-pill.on{display:block;}' +
    '@media(max-width:768px){#off-pill{top:auto;bottom:78px;font-size:11px;padding:4px 12px;}}' +
    '#off-modal{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:250;display:none;align-items:center;justify-content:center;}' +
    '#off-modal.on{display:flex;}' +
    '#off-modal .om{background:var(--surface);border:1px solid var(--border);border-radius:14px;width:min(440px,calc(100vw - 24px));padding:20px;max-height:90vh;overflow:auto;}' +
    '#off-modal h3{margin:0 0 10px;font-size:17px;}' +
    '#off-modal p,#off-modal li{font-size:13px;color:var(--muted);line-height:1.45;}' +
    '#off-modal ol{padding-left:18px;margin:6px 0 12px;}' +
    '#off-modal b{color:var(--text);}' +
    '#off-modal .om-go{width:100%;padding:12px;border:none;border-radius:10px;background:var(--accent);color:#fff;font-weight:700;font-size:14px;cursor:pointer;margin-top:6px;}' +
    '#off-modal .om-go:disabled{opacity:.5;cursor:default;}' +
    '#off-modal .om-x{float:right;background:none;border:none;color:var(--muted);font-size:20px;cursor:pointer;}' +
    '#off-modal .om-p{height:8px;background:var(--border);border-radius:4px;overflow:hidden;margin:10px 0 4px;display:none;}' +
    '#off-modal .om-p i{display:block;height:100%;width:0;background:var(--accent);transition:width .2s;}' +
    '#off-modal .om-st{font-size:12px;color:var(--muted);min-height:16px;}' +
    '#off-btn{white-space:nowrap;}' +
    '#off-new{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:400;background:var(--accent);color:#fff;font-size:13px;font-weight:600;border-radius:12px;padding:10px 12px 10px 16px;box-shadow:0 8px 24px rgba(0,0,0,.35);display:flex;align-items:center;gap:10px;max-width:calc(100vw - 24px);}' +
    '#off-new button{background:#fff;color:var(--accent);border:none;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer;}' +
    '#off-new button.nx{background:none;color:#fff;padding:4px 6px;}' +
    '@media(max-width:768px){#off-new{bottom:80px;}}';
  document.head.appendChild(st);

  /* ---- aviso sin conexión ---- */
  var pill = document.createElement('div'); pill.id = 'off-pill'; document.body.appendChild(pill);
  function fechaDatos(){ var f = $('fecha-pub'); return f ? f.textContent.replace(/^Actualizado:\s*/, '') : ''; }
  function estado(){ pill.textContent = 'Sin internet · datos del ' + fechaDatos(); pill.classList.toggle('on', !navigator.onLine); }
  window.addEventListener('online', estado); window.addEventListener('offline', estado); estado();

  /* ---- pedido guardado en el equipo ---- */
  if(typeof cart !== 'undefined' && typeof updateCart === 'function'){
    var qs = new URLSearchParams(location.search), cp = qs.get('c') || '';
    var KEY = 'cv_pedido_' + (cp ? cp.slice(-24) : (document.documentElement.classList.contains('cl-file') ? 'archivo' : 'interno'));
    var restaurando = false;
    function guardar(){
      if(restaurando) return;
      try {
        var items = Object.keys(cart).map(function(k){ return [k, cart[k].qty]; });
        if(items.length) localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), i: items,
          cl: typeof orderCliente !== 'undefined' ? orderCliente : '', vd: typeof orderVendedor !== 'undefined' ? orderVendedor : '' }));
        else localStorage.removeItem(KEY);
      } catch(e){}
    }
    var _uc = window.updateCart;
    window.updateCart = function(){ var r = _uc.apply(this, arguments); guardar(); return r; };
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if(s && !Object.keys(cart).length && !qs.get('o') && Date.now() - s.t < 30 * 864e5){
        restaurando = true;
        s.i.forEach(function(x){ var p = PRODUCTS.find(function(q){ return q.ref === x[0]; }); if(p) cart[p.ref] = Object.assign({}, p, { qty: x[1] }); });
        try { if(s.cl && !orderCliente){ orderCliente = s.cl; clientAsked = true; } if(s.vd && !orderVendedor) orderVendedor = s.vd; } catch(e){}
        var info = $('cart-client-info');
        if(info && (s.cl || s.vd)){ info.style.display = 'block'; info.textContent = (s.cl || 'Sin nombre') + (s.vd ? ' · ' + s.vd : ''); }
        restaurando = false;
        updateCart();
      }
    } catch(e){ restaurando = false; }
  }

  /* ---- WhatsApp sin internet: abrir la app directo ---- */
  var movil = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  var _open = window.open;
  window.open = function(u){
    if(typeof u === 'string' && !navigator.onLine && movil && u.indexOf('https://wa.me/') === 0){
      var m = /^https:\/\/wa\.me\/(\d*)\??(.*)$/.exec(u), ph = m ? m[1] : '', q = m ? m[2] : '';
      location.href = 'whatsapp://send?' + (ph ? 'phone=' + ph + '&' : '') + q;
      return window;
    }
    return _open.apply(window, arguments);
  };

  /* ---- guardar fotos de lo filtrado ---- */
  if(!http || !('caches' in window)) return;
  var PIC = 'https://tmpmulimph2.olk.topmanage.cloud/agent/pic.aspx', MAXF = 3000;
  function parse(u){
    var m = /[?&]ID=(\d+)/i.exec(u || ''), f = /[?&]filename=([^&]*)/i.exec(u || '');
    if(!m || !f) return null; var fn = f[1]; try { fn = decodeURIComponent(fn); } catch(e){}
    return { id: m[1], fn: fn };
  }
  function fotoDe(p){
    var c = null;
    if(typeof p.fo === 'string') c = p.fo ? parse(PIC + '?' + p.fo) : null;
    else {
      try { var cc = (JSON.parse(localStorage.getItem('fotoCache_v2') || '{}').d || {})[p.ref]; if(cc === '') return null; if(cc) c = parse(PIC + '?' + cc); } catch(e){}
      if(!c) c = parse(p.url);
    }
    return c ? PIC + '?ID=' + c.id + '&Original=N&MaxSize=400&filename=' + encodeURIComponent(c.fn) : null;
  }

  var modal = document.createElement('div'); modal.id = 'off-modal';
  modal.innerHTML = '<div class="om"><button type="button" class="om-x">✕</button><h3>📥 Usar sin internet</h3>' +
    '<p>La página y los precios ya quedan guardados en este equipo cada vez que la abres con internet. Para ver también las fotos sin señal:</p>' +
    '<ol><li>Filtra lo que vas a vender (marca, temporada…).</li><li>Toca <b>Guardar fotos</b> y espera a que termine.</li>' +
    '<li>En el celular, agrégala a la pantalla de inicio (Compartir → <b>Agregar a pantalla de inicio</b> en iPhone; menú ⋮ → <b>Instalar app</b> en Android).</li></ol>' +
    '<p>Sin internet puedes armar el pedido normal. Queda guardado en el equipo y, al enviarlo por WhatsApp, el mensaje sale apenas vuelva la señal.</p>' +
    '<div class="om-st" id="om-st"></div><div class="om-p"><i></i></div>' +
    '<button type="button" class="om-go" id="om-go">Guardar fotos</button></div>';
  document.body.appendChild(modal);
  modal.addEventListener('click', function(e){ if(e.target === modal || e.target.closest('.om-x')) modal.classList.remove('on'); });

  function lista(){
    var set = (typeof filtered !== 'undefined' ? filtered : PRODUCTS), urls = [], vis = {};
    set.forEach(function(p){ var u = fotoDe(p); if(u && !vis[u]){ vis[u] = 1; urls.push(u); } });
    return urls;
  }
  function info(){
    var u = lista(), n = (typeof filtered !== 'undefined' ? filtered.length : PRODUCTS.length);
    $('om-go').disabled = !u.length;
    $('om-go').textContent = u.length > MAXF ? 'Guardar las primeras ' + MAXF.toLocaleString('en-US') + ' fotos' : 'Guardar fotos (' + u.length.toLocaleString('en-US') + ')';
    $('om-st').innerHTML = '<b>' + n.toLocaleString('en-US') + '</b> productos con los filtros puestos · ' + u.length.toLocaleString('en-US') + ' fotos' +
      (u.length > MAXF ? '. Son muchas: filtra más para que entren todas.' : '');
    try { var g = JSON.parse(localStorage.getItem('cv_off_ult') || 'null'); if(g) $('om-st').innerHTML += '<br>Último guardado: ' + g.f + ' · ' + g.n.toLocaleString('en-US') + ' fotos'; } catch(e){}
  }
  var corriendo = false;
  $('om-go').onclick = async function(){
    if(corriendo) return; corriendo = true;
    var urls = lista().slice(0, MAXF), hechas = 0, malas = 0, bar = modal.querySelector('.om-p');
    bar.style.display = 'block'; $('om-go').disabled = true;
    try {
      if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function(){});
      var c = await caches.open('cv-fotos-v1');
      try { var pg = await caches.open('cv-pagina-v1'); var r0 = await fetch('./', { cache: 'no-store' }); if(r0.ok) await pg.put('./', r0); } catch(e){}
      try { var lb = await caches.open('cv-libs-v1'); var xs = ['https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js'].concat(window.__pedidoLibs || []); for(var xi = 0; xi < xs.length; xi++){ var x = xs[xi]; try { if(!(await lb.match(x))) await lb.put(x, await fetch(x, { mode: 'no-cors' })); } catch(e){} } } catch(e){}
      var i = 0;
      async function w(){
        while(i < urls.length){
          var u = urls[i++];
          try { if(!(await c.match(u))){ var r = await fetch(u, { mode: 'no-cors' }); await c.put(u, r); } hechas++; }
          catch(e){ malas++; if(e && e.name === 'QuotaExceededError'){ i = urls.length; } }
          var n = hechas + malas;
          if(n % 10 === 0 || n === urls.length){ bar.querySelector('i').style.width = Math.round(n / urls.length * 100) + '%'; $('om-st').textContent = 'Guardando fotos… ' + n + ' de ' + urls.length; }
        }
      }
      await Promise.all([w(), w(), w(), w(), w(), w()]);
      var hoy = new Date(); var f = hoy.getDate() + '/' + (hoy.getMonth() + 1) + '/' + hoy.getFullYear();
      try { localStorage.setItem('cv_off_ult', JSON.stringify({ f: f, n: hechas })); } catch(e){}
      $('om-st').innerHTML = '✅ Listo: <b>' + hechas.toLocaleString('en-US') + '</b> fotos guardadas en este equipo' + (malas ? ' · ' + malas + ' no se pudieron bajar' : '') + '. Ya puedes usar el catálogo sin internet.';
    } catch(e){
      $('om-st').textContent = 'No se pudo guardar: ' + (e && e.message || e);
    }
    corriendo = false; $('om-go').disabled = false; $('om-go').textContent = 'Guardar de nuevo';
  };

  var btn = document.createElement('button');
  btn.id = 'off-btn'; btn.type = 'button'; btn.className = 'btn-icon'; btn.title = 'Usar el catálogo sin internet';
  btn.textContent = '📥 Sin internet';
  btn.onclick = function(){ info(); modal.classList.add('on'); };
  var nav = document.querySelector('.nav-right'), cartBtn = $('cart-btn-icon');
  if(nav){ if(cartBtn && cartBtn.parentNode === nav) nav.insertBefore(btn, cartBtn); else nav.appendChild(btn); }
})();
