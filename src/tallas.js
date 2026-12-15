/* Filtro "Tallas grandes" en el panel de filtros.
   La talla no viene en un campo propio: se saca del grupo (ej. "CAMISA CASUAL T/G M/C 2XL"),
   de la descripción ("TALLA GRANDE", "3XL", "PLUS SIZE") o del final de la referencia ("-XXL", "-3XL").
   1X · 2X/XXL · 3X/XXXL · 4X o más · T/G sin talla (dice talla grande pero no qué talla). */
(function(){
  if(window.__tallasUX) return; window.__tallasUX = true;
  var $ = function(id){ return document.getElementById(id); };
  if(typeof PRODUCTS === 'undefined' || !$('sidebar')) return;

  function talla(p){
    var g = String(p.grupo || '').toUpperCase(), d = String(p.desc || '').toUpperCase(), r = String(p.ref || '').toUpperCase();
    var n = 0, big = false, m;
    if(/(^|\s)T\/G(\s|$)/.test(g) || /TALLA GRANDE|BIG SIZE|PLUS SIZE|BIG ?& ?TALL|(^|\s)T\/G(\s|$)/.test(d)) big = true;
    if(g.indexOf('T/G') >= 0 && (m = g.match(/\b([1-6])XL?\b/))) n = +m[1];
    if(!n && (m = d.match(/\b([1-6])XL\b/))) n = +m[1];
    if(!n){
      if(/\bXXXL\b/.test(d) || /-XXXL$/.test(r)) n = 3;
      else if(/\bXXL\b/.test(d) || /-XXL$/.test(r)) n = 2;
      else if((m = r.match(/-([1-6])XL?$/))) n = +m[1];
    }
    if(n) big = true;
    if(!big) return '';
    return n >= 4 ? '4X' : (n ? n + 'X' : 'TG');
  }
  var cuenta = { '1X': 0, '2X': 0, '3X': 0, '4X': 0, 'TG': 0 }, total = 0;
  PRODUCTS.forEach(function(p){ var t = talla(p); p._tg = t; if(t){ cuenta[t]++; total++; } });
  if(!total) return;

  var OPC = [['1X', '1X'], ['2X', '2X · XXL'], ['3X', '3X · XXXL'], ['4X', '4X o más'], ['TG', 'T/G sin talla']];
  var sel = {};
  function activos(){ return Object.keys(sel).filter(function(k){ return sel[k]; }); }
  window.tallasActivas = function(){ return activos().length ? 1 : 0; };

  var st = document.createElement('style');
  st.textContent =
    '#tg-sec{border:1px solid var(--border);border-radius:10px;padding:10px;background:var(--surface2,transparent);}' +
    '#tg-sec .tg-t{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;}' +
    '#tg-sec .tg-t b{font-size:11px;letter-spacing:.8px;text-transform:uppercase;color:var(--muted);}' +
    '#tg-sec .tg-t button{background:none;border:none;color:var(--accent);font-size:11px;cursor:pointer;padding:0;}' +
    '#tg-sec .tg-c{display:flex;flex-wrap:wrap;gap:6px;}' +
    '#tg-sec .tg-b{border:1px solid var(--border);background:var(--bg);color:var(--text);border-radius:999px;padding:5px 10px;font-size:12px;cursor:pointer;display:inline-flex;gap:5px;align-items:center;}' +
    '#tg-sec .tg-b small{font-size:10px;color:var(--muted);background:var(--surface);border-radius:999px;padding:1px 6px;}' +
    '#tg-sec .tg-b.on{background:var(--accent);border-color:var(--accent);color:#fff;}' +
    '#tg-sec .tg-b.on small{background:rgba(255,255,255,.25);color:#fff;}' +
    '#tg-sec .tg-b.todas{font-weight:700;}';
  document.head.appendChild(st);

  var sec = document.createElement('div'); sec.id = 'tg-sec';
  function fmt(n){ return n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'K' : String(n); }
  sec.innerHTML = '<div class="tg-t"><b>📏 Tallas grandes</b><button type="button" id="tg-limpiar">Limpiar</button></div>' +
    '<div class="tg-c"><button type="button" class="tg-b todas" data-v="*">Todas <small>' + fmt(total) + '</small></button>' +
    OPC.filter(function(o){ return cuenta[o[0]]; }).map(function(o){ return '<button type="button" class="tg-b" data-v="' + o[0] + '">' + o[1] + ' <small>' + fmt(cuenta[o[0]]) + '</small></button>'; }).join('') +
    '</div>';
  var sb = $('sidebar'), primera = sb.querySelector('.filter-section');
  if(primera) sb.insertBefore(sec, primera); else sb.appendChild(sec);

  function pintar(){
    var a = activos(), todas = OPC.every(function(o){ return !cuenta[o[0]] || sel[o[0]]; });
    sec.querySelectorAll('.tg-b').forEach(function(b){ var v = b.dataset.v; b.classList.toggle('on', v === '*' ? todas : !!sel[v]); });
    $('tg-limpiar').style.visibility = a.length ? 'visible' : 'hidden';
  }
  sec.addEventListener('click', function(e){
    var b = e.target.closest('.tg-b');
    if(b){
      var v = b.dataset.v;
      if(v === '*'){ var todas = OPC.every(function(o){ return !cuenta[o[0]] || sel[o[0]]; }); OPC.forEach(function(o){ if(cuenta[o[0]]) sel[o[0]] = !todas; }); }
      else sel[v] = !sel[v];
    } else if(e.target.id === 'tg-limpiar') sel = {};
    else return;
    pintar();
    if(typeof applyFilters === 'function') applyFilters();
  });
  pintar();

  /* Se engancha al filtro "No contiene", que applyFilters ya consulta producto por producto
     (así también cuentan bien los demás filtros). */
  var origEx = window.exOut;
  if(typeof origEx === 'function') window.exOut = function(p){
    if(origEx.apply(this, arguments)) return true;
    var a = activos(); return a.length > 0 && a.indexOf(p._tg) < 0;
  };
  var origAll = window.clearAllFilters;
  if(typeof origAll === 'function') window.clearAllFilters = function(){ sel = {}; pintar(); return origAll.apply(this, arguments); };
})();
