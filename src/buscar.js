/* Celular: barra fija arriba (siempre visible, aunque bajes) con buscador + botón Filtros (abre/cierra el panel) + carrito.
   - Solo en pantallas ≤ 768px; en computadora no cambia nada.
   - El buscador de arriba es el mismo de los filtros (#q): lo que escribas en uno sale en el otro.
   - El panel de filtros se abre justo debajo de la barra, esté donde esté la página. */
(function(){
  if(window.__buscarUX) return; window.__buscarUX = true;
  var $ = function(id){ return document.getElementById(id); };
  var q = $('q'); if(!q) return;

  var st = document.createElement('style');
  st.textContent =
    '#mb{display:none;}' +
    '@media(max-width:768px){' +
      'nav{position:static!important;}' +
      'body{padding-top:var(--mb-h,57px);}' +
      '#mb{display:flex;align-items:center;gap:8px;position:fixed;top:0;left:0;right:0;z-index:120;background:var(--surface);' +
        'border-bottom:1px solid var(--border);padding:8px 10px;box-shadow:0 4px 12px rgba(0,0,0,.18);}' +
      '#mb .mb-s{flex:1;min-width:0;position:relative;display:flex;align-items:center;}' +
      '#mb .mb-s span{position:absolute;left:10px;font-size:14px;opacity:.7;pointer-events:none;}' +
      '#mb input{width:100%;height:40px;border-radius:10px;border:1px solid var(--border);background:var(--bg);color:var(--text);' +
        'font-size:16px;padding:0 34px 0 32px;outline:none;-webkit-appearance:none;}' +
      '#mb input:focus{border-color:var(--accent);}' +
      '#mb input::-webkit-search-cancel-button{-webkit-appearance:none;display:none;}' +
      '#mb .mb-x{position:absolute;right:4px;width:30px;height:30px;border:none;background:none;color:var(--muted);font-size:16px;display:none;cursor:pointer;}' +
      '#mb .mb-s.lleno .mb-x{display:block;}' +
      '#mb .mb-b{flex:none;height:40px;border-radius:10px;border:1px solid var(--border);background:var(--surface2,var(--bg));color:var(--text);' +
        'font-size:14px;font-weight:700;padding:0 12px;display:flex;align-items:center;gap:5px;cursor:pointer;white-space:nowrap;}' +
      '#mb .mb-b.on{background:var(--accent);border-color:var(--accent);color:#fff;}' +
      '#mb .mb-n{background:var(--accent);color:#fff;border-radius:999px;font-size:11px;min-width:18px;height:18px;padding:0 5px;display:inline-flex;align-items:center;justify-content:center;}' +
      '#mb .mb-b.on .mb-n{background:#fff;color:var(--accent);}' +
      '#mb .mb-n:empty{display:none;}' +
      '#fab-filtros{display:none!important;}' +
      '#sidebar .search-wrap:has(#q){display:none;}' +
    '}';
  document.head.appendChild(st);

  var bar = document.createElement('div'); bar.id = 'mb';
  bar.innerHTML =
    '<div class="mb-s"><span>🔍</span><input id="mb-q" type="search" enterkeyhint="search" autocomplete="off" placeholder="Buscar ref, descripción, color…">' +
    '<button class="mb-x" type="button" aria-label="Borrar">✕</button></div>' +
    '<button class="mb-b" id="mb-f" type="button">⚙️ Filtros <span class="mb-n" id="mb-fn"></span></button>' +
    '<button class="mb-b" id="mb-c" type="button">🛒 <span class="mb-n" id="mb-cn"></span></button>';
  var nav = document.querySelector('nav');
  if(nav && nav.parentNode) nav.parentNode.insertBefore(bar, nav.nextSibling); else document.body.prepend(bar);

  var inp = $('mb-q'), caja = bar.querySelector('.mb-s');
  function marca(){ caja.classList.toggle('lleno', !!inp.value); }
  inp.value = q.value; marca();
  inp.addEventListener('input', function(){
    q.value = inp.value; marca();
    if(typeof applyFilters === 'function') applyFilters();
  });
  inp.addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); inp.blur(); } });
  bar.querySelector('.mb-x').onclick = function(){ inp.value = ''; q.value = ''; marca(); if(typeof applyFilters === 'function') applyFilters(); };

  /* El panel y el carrito empiezan justo debajo de la barra. */
  var movil = window.matchMedia('(max-width:768px)');
  function alto(){
    if(!movil.matches) return;
    var b = Math.max(0, Math.round(bar.getBoundingClientRect().bottom));
    var r = document.documentElement.style;
    r.setProperty('--mb-h', bar.offsetHeight + 'px');
    r.setProperty('--fx-top', b + 'px'); r.setProperty('--fx-nav', b + 'px');
  }
  var pend = false;
  function altoLuego(){ if(pend) return; pend = true; requestAnimationFrame(function(){ pend = false; alto(); }); }
  window.addEventListener('scroll', altoLuego, { passive: true });
  window.addEventListener('resize', function(){ setTimeout(alto, 60); });
  setTimeout(alto, 0); setTimeout(alto, 600);

  /* Filtros: abrir / cerrar */
  var fb = $('mb-f');
  function abierto(){ var s = $('sidebar'); return !!s && !s.classList.contains('hidden'); }
  function pinta(){
    var on = abierto();
    fb.classList.toggle('on', on);
    fb.firstChild.nodeValue = on ? '✕ Cerrar ' : '⚙️ Filtros ';
  }
  fb.onclick = function(){ alto(); if(typeof toggleSidebar === 'function') toggleSidebar(); };
  var origToggle = window.toggleSidebar;
  if(typeof origToggle === 'function') window.toggleSidebar = function(){ alto(); var r = origToggle.apply(this, arguments); pinta(); return r; };
  var sb = $('sidebar');
  if(sb) new MutationObserver(pinta).observe(sb, { attributes: true, attributeFilter: ['class'] });
  pinta();

  /* Cuántos filtros hay puestos */
  function cuenta(){
    var n = document.querySelectorAll('#sidebar .fx-pill').length;
    if(!n && typeof chipFilters === 'object' && chipFilters) Object.keys(chipFilters).forEach(function(k){ n += (chipFilters[k] || []).length; });
    var qx = $('qx'); if(qx && qx.value.trim()) n++;
    if(typeof window.tallasActivas === 'function') n += window.tallasActivas();
    if(typeof window.estadoActivo === 'function') n += window.estadoActivo();
    $('mb-fn').textContent = n ? n : '';
    if(document.activeElement !== inp && inp.value !== q.value){ inp.value = q.value; marca(); }
  }
  var origApply = window.applyFilters;
  if(typeof origApply === 'function') window.applyFilters = function(){ var r = origApply.apply(this, arguments); try { cuenta(); } catch(e){} return r; };
  q.addEventListener('input', function(){ if(document.activeElement !== inp){ inp.value = q.value; marca(); } });
  setTimeout(cuenta, 300);

  /* Carrito */
  var cb = $('mb-c'), badge = $('cart-badge');
  cb.onclick = function(){ alto(); if(abierto() && typeof toggleSidebar === 'function') toggleSidebar(); if(typeof toggleCart === 'function') toggleCart(); };
  function carrito(){ var t = badge ? badge.textContent.trim() : ''; $('mb-cn').textContent = (t && t !== '0') ? t : ''; }
  if(badge) new MutationObserver(carrito).observe(badge, { childList: true, characterData: true, subtree: true });
  carrito();
})();
