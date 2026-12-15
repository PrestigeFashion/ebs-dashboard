/* Filtro "Estado": Disponible / En camino (viene de EBS en el campo estado). */
(function(){
  if(window.__estadoUX) return; window.__estadoUX = true;
  var $ = function(id){ return document.getElementById(id); };
  if(typeof PRODUCTS === 'undefined' || !$('sidebar')) return;
  var OPC = [['DISPONIBLE', '✅ Disponible'], ['EN CAMINO', '🚢 En camino']];
  var cuenta = {}, uds = {};
  PRODUCTS.forEach(function(p){ var e = p.estado || 'DISPONIBLE'; cuenta[e] = (cuenta[e] || 0) + 1; uds[e] = (uds[e] || 0) + (+p.disp || 0); });
  if(!cuenta['EN CAMINO']) return;
  var sel = {};
  function activos(){ return Object.keys(sel).filter(function(k){ return sel[k]; }); }
  window.estadoActivo = function(){ return activos().length ? 1 : 0; };
  function fmt(n){ if(n >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M'; return n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'K' : String(n); }

  var st = document.createElement('style');
  st.textContent =
    '#es-sec{border:1px solid var(--border);border-radius:10px;padding:10px;background:var(--surface2,transparent);margin-bottom:10px;}' +
    '#es-sec .es-t{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;}' +
    '#es-sec .es-t b{font-size:11px;letter-spacing:.8px;text-transform:uppercase;color:var(--muted);}' +
    '#es-sec .es-t button{background:none;border:none;color:var(--accent);font-size:11px;cursor:pointer;padding:0;}' +
    '#es-sec .es-c{display:flex;gap:6px;}' +
    '#es-sec .es-b{flex:1;border:1px solid var(--border);background:var(--bg);color:var(--text);border-radius:10px;padding:7px 8px;font-size:12px;font-weight:600;cursor:pointer;text-align:center;line-height:1.3;}' +
    '#es-sec .es-b small{display:block;font-size:10px;font-weight:400;color:var(--muted);}' +
    '#es-sec .es-b.on{background:var(--accent);border-color:var(--accent);color:#fff;}' +
    '#es-sec .es-b.on small{color:rgba(255,255,255,.8);}';
  document.head.appendChild(st);

  var sec = document.createElement('div'); sec.id = 'es-sec';
  /* Lo que viene en camino llega de EBS sin cantidad (0 uds): en ese caso los filtros cuentan referencias. */
  var origAv = window.updateChipAvailability;
  if(typeof origAv === 'function') window.updateChipAvailability = function(q, minV, maxV){
    var r = origAv.apply(this, arguments);
    var a = activos(); if(!(a.length === 1 && a[0] === 'EN CAMINO') || typeof matchesFilters !== 'function') return r;
    ['cia', 'marca', 'temp', 'year', 'grupo', 'color'].forEach(function(f){
      var n = new Map();
      for(var i = 0; i < PRODUCTS.length; i++){ var p = PRODUCTS[i]; if(matchesFilters(p, f, q, minV, maxV)) n.set(p[f], (n.get(p[f]) || 0) + 1); }
      document.querySelectorAll('[data-filter="' + f + '"]').forEach(function(ch){ var b = ch.querySelector('.chip-badge'); if(b) b.textContent = (typeof fmtK === 'function' ? fmtK(n.get(ch.dataset.val) || 0) : (n.get(ch.dataset.val) || 0)) + ' refs'; });
    });
    return r;
  };
  sec.innerHTML = '<div class="es-t"><b>📦 Estado</b><button type="button" id="es-limpiar">Limpiar</button></div><div class="es-c">' +
    OPC.map(function(o){ return '<button type="button" class="es-b" data-v="' + o[0] + '">' + o[1] + '<small>' + fmt(cuenta[o[0]] || 0) + ' refs · ' + fmt(uds[o[0]] || 0) + ' uds</small></button>'; }).join('') + '</div>';
  var sb = $('sidebar'), ancla = $('tg-sec') || sb.querySelector('.filter-section');
  if(ancla) ancla.parentNode.insertBefore(sec, ancla); else sb.appendChild(sec);

  function pintar(){
    sec.querySelectorAll('.es-b').forEach(function(b){ b.classList.toggle('on', !!sel[b.dataset.v]); });
    $('es-limpiar').style.visibility = activos().length ? 'visible' : 'hidden';
  }
  sec.addEventListener('click', function(e){
    var b = e.target.closest('.es-b');
    if(b) sel[b.dataset.v] = !sel[b.dataset.v];
    else if(e.target.id === 'es-limpiar') sel = {};
    else return;
    if(activos().length === OPC.length) sel = {}; /* los dos = todo */
    pintar();
    if(typeof applyFilters === 'function') applyFilters();
  });
  pintar();

  var origEx = window.exOut;
  if(typeof origEx === 'function') window.exOut = function(p){
    if(origEx.apply(this, arguments)) return true;
    var a = activos(); return a.length > 0 && a.indexOf(p.estado || 'DISPONIBLE') < 0;
  };
  var origAll = window.clearAllFilters;
  if(typeof origAll === 'function') window.clearAllFilters = function(){ sel = {}; pintar(); return origAll.apply(this, arguments); };
  window.estadoTexto = function(){ var a = activos(); return a.length ? a.map(function(k){ return k === 'EN CAMINO' ? 'En camino' : 'Disponible'; }).join(', ') : ''; };
})();
