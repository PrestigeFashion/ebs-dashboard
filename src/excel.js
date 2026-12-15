/* Botón "📊 Excel": baja en Excel exactamente lo que estás viendo con tus filtros
   (búsqueda, marca, temporada, año, grupo, color, CIA, sin foto, etc.).
   Solo en la vista interna (no sale en los links de cliente). Funciona sin internet si SheetJS ya quedó guardado. */
(function(){
  if(window.__excelUX) return; window.__excelUX = true;
  var $ = function(id){ return document.getElementById(id); };
  var SRC = ['https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
             'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'];

  function cargar(){
    if(window.XLSX) return Promise.resolve();
    return new Promise(function(res, rej){
      var k = 0;
      (function sig(){
        if(k >= SRC.length) return rej(new Error('No se pudo cargar el generador de Excel. Revisa la conexión.'));
        var s = document.createElement('script'); s.src = SRC[k++];
        s.onload = function(){ window.XLSX ? res() : sig(); }; s.onerror = sig;
        document.head.appendChild(s);
      })();
    });
  }
  var MAXF = 3000; /* más fotos que esto pone muy lento a Excel */
  function fotoUrl(p){
    if(!p || !p.url) return '';
    if(typeof p.fo === 'string' && !p.fo) return '';
    var base = String(p.url).split('?')[0];
    if(typeof p.fo === 'string' && p.fo) return base + '?' + p.fo + '&MaxSize=300';
    return String(p.url).replace(/Original=Y/i, 'MaxSize=300');
  }
  window.fotoUrlExcel = fotoUrl;
  function fechaDatos(){ var f = $('fecha-pub'); return f ? f.textContent.replace(/^[^:]*:\s*/, '').trim() : ''; }
  function filtrosTexto(){
    var out = [], N = { cia: 'CIA', marca: 'Marca', temp: 'Temporada', year: 'Año', grupo: 'Grupo', color: 'Color' };
    try { Object.keys(chipFilters).forEach(function(k){ if(chipFilters[k].length) out.push([N[k] || k, chipFilters[k].join(', ')]); }); } catch(e){}
    var q = $('q'), qx = $('qx'), mn = $('f-min'), mx = $('f-max');
    if(q && q.value.trim()) out.push(['Búsqueda', q.value.trim()]);
    if(qx && qx.value.trim()) out.push(['No contiene', qx.value.trim()]);
    if(mn && mn.value) out.push(['Unidades mínimas', mn.value]);
    if(mx && mx.value) out.push(['Unidades máximas', mx.value]);
    try { if(window.estadoTexto && window.estadoTexto()) out.push(['Estado', window.estadoTexto()]); } catch(e){}
    try { var tg = [].map.call(document.querySelectorAll('#tg-sec .tg-b.on:not(.todas)'), function(b){ return b.firstChild.nodeValue.trim(); }); if(tg.length) out.push(['Tallas grandes', tg.join(', ')]); } catch(e){}
    try { if(fotoMode === 'sin') out.push(['Foto', 'Sin foto']); else if(fotoMode === 'con') out.push(['Foto', 'Con foto']); } catch(e){}
    return out;
  }
  function nombreArchivo(){
    var t = 'Grupo Attie';
    try { if(chipFilters.marca.length === 1) t = chipFilters.marca[0]; else if(chipFilters.grupo.length === 1) t = chipFilters.grupo[0]; } catch(e){}
    var d = new Date(), dd = ('0' + d.getDate()).slice(-2), mm = ('0' + (d.getMonth() + 1)).slice(-2);
    return ('Inventario EBS - ' + t + ' - ' + dd + '-' + mm + '-' + d.getFullYear()).replace(/[\\\/:*?"<>|]+/g, ' ') + '.xlsx';
  }

  async function bajar(btn){
    var lista = (typeof filtered !== 'undefined' && filtered) ? filtered.slice() : [];
    if(!lista.length){ alert('No hay productos con los filtros actuales.'); return; }
    var txt = btn ? btn.innerHTML : '';
    if(btn){ btn.disabled = true; btn.innerHTML = '⏳ Generando…'; }
    try {
      await cargar();
      var oferta = lista.some(function(p){ return p.ps > 0 && Math.abs(p.precio - p.ps) > 0.004; });
      var conFoto = lista.length <= MAXF;
      var H = ['Foto', 'CIA', 'Marca', 'Grupo', 'Referencia', 'Descripción', 'Color', 'Temporada', 'Año', 'Estado', 'Disponible (uds)', 'Precio SAP'];
      if(oferta) H.push('Precio oferta');
      H.push('Valor', 'Link foto');
      var rows = [H];
      lista.forEach(function(p){
        var ps = +(p.ps != null ? p.ps : p.precio) || 0, pr = +p.precio || 0;
        var r = ['', p.cia || '', p.marca || '', p.grupo || '', p.ref || '', (p.desc || '').replace(/\s+/g, ' ').trim(), p.color || '',
                 p.temp || '', /^\d{4}$/.test(p.year) ? +p.year : (p.year || ''), p.estado || '', +p.disp || 0, ps];
        if(oferta) r.push(pr);
        r.push(Math.round((+p.disp || 0) * pr * 100) / 100);
        r.push(p.url ? (typeof p.fo === 'string' && !p.fo ? 'Sin foto' : 'Ver foto') : 'Sin foto');
        rows.push(r);
      });
      var n = lista.length, last = n + 1;
      var tot = H.map(function(){ return ''; }); tot[1] = 'TOTAL'; tot[4] = n + ' productos';
      rows.push(tot);
      var ws = XLSX.utils.aoa_to_sheet(rows);
      var col = function(i){ return XLSX.utils.encode_col(i); };
      var iD = H.indexOf('Disponible (uds)'), iV = H.indexOf('Valor'), iF = H.indexOf('Link foto');
      ws[col(iD) + (last + 1)] = { t: 'n', f: 'SUM(' + col(iD) + '2:' + col(iD) + last + ')', z: '#,##0' };
      ws[col(iV) + (last + 1)] = { t: 'n', f: 'SUM(' + col(iV) + '2:' + col(iV) + last + ')', z: '"$"#,##0.00' };
      for(var r = 2; r <= last; r++){
        var c = ws[col(iD) + r]; if(c) c.z = '#,##0';
        ['Precio SAP', 'Precio oferta', 'Valor'].forEach(function(h){ var i = H.indexOf(h); if(i >= 0){ var x = ws[col(i) + r]; if(x) x.z = '"$"#,##0.00'; } });
        var p = lista[r - 2], fc = ws[col(iF) + r];
        if(fc && p.url && fc.v === 'Ver foto') fc.l = { Target: p.url };
      }
      if(conFoto){
        for(var r2 = 2; r2 <= last; r2++){ var u = fotoUrl(lista[r2 - 2]); if(u) ws['A' + r2] = { t: 's', v: '', f: '_xlfn.IMAGE("' + u.replace(/"/g, '') + '")' }; }
        ws['!rows'] = [{ hpt: 18 }].concat(lista.map(function(){ return { hpt: 62 }; }));
      }
      ws['!cols'] = H.map(function(h){ return { wch: ({ 'Foto': conFoto ? 13 : 4, 'Descripción': 46, 'Marca': 22, 'Referencia': 20, 'Grupo': 18, 'Color': 16, 'Disponible (uds)': 15 })[h] || 12 }; });
      ws['!autofilter'] = { ref: 'A1:' + col(H.length - 1) + last };

      var info = [['Catálogo Ventas · Grupo Attie'], [], ['Inventario EBS al', fechaDatos()], ['Descargado', (function(d){ var z = function(n){ return ('0' + n).slice(-2); }; return z(d.getDate()) + '/' + z(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); })(new Date())],
                  ['Productos', n], ['Unidades', lista.reduce(function(s, p){ return s + (+p.disp || 0); }, 0)], [], ['Filtros aplicados']];
      var f = filtrosTexto(); if(!f.length) f = [['(ninguno)', 'todo el inventario']];
      info.splice(6, 0, ['Fotos', conFoto ? 'Columna A (Excel 365 o Google Sheets; si sale un aviso de seguridad, toca "Habilitar contenido")' : 'No incluidas: son más de ' + MAXF + ' productos. Filtra un poco más para que salgan.']);
      var wi = XLSX.utils.aoa_to_sheet(info.concat(f));
      wi['!cols'] = [{ wch: 22 }, { wch: 60 }];

      var wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Inventario');
      XLSX.utils.book_append_sheet(wb, wi, 'Filtros');
      XLSX.writeFile(wb, nombreArchivo());
    } catch(e){
      alert(e.message || String(e));
    } finally {
      if(btn){ btn.disabled = false; btn.innerHTML = txt; }
    }
  }
  window.bajarExcelFiltrado = bajar;

  /* botón en la barra de arriba (vista interna) */
  var b = document.createElement('button');
  b.id = 'xl-btn'; b.type = 'button'; b.className = 'btn-icon cl-internal'; b.title = 'Bajar en Excel lo que estás viendo con tus filtros';
  b.innerHTML = '📊 Excel';
  b.onclick = function(){ bajar(b); };
  var nav = document.querySelector('.nav-right'), ref = $('cart-btn-icon');
  if(nav){ if(ref && ref.parentNode === nav) nav.insertBefore(b, ref); else nav.appendChild(b); }

  /* también dentro de 📋 Catálogo */
  var cat = document.querySelector('#catalog-modal .modal-body');
  if(cat && !$('xl-cat')){
    var b2 = document.createElement('button');
    b2.id = 'xl-cat'; b2.type = 'button'; b2.className = 'btn cl-internal';
    b2.style.cssText = 'width:100%;margin-top:8px;';
    b2.innerHTML = '📊 Descargar Excel (lo filtrado)';
    b2.onclick = function(){ bajar(b2); };
    cat.appendChild(b2);
  }
  var st = document.createElement('style');
  st.textContent = 'html.cl-mode #xl-btn,html.cl-file #xl-btn,html.cl-mode #xl-cat,html.cl-file #xl-cat{display:none!important}';
  document.head.appendChild(st);
})();
