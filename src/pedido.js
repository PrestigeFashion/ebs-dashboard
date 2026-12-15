/* Pedido: bajar la orden en Excel (.xlsx) y en PDF.
   Reemplaza el viejo "⬇ XLSX" (que bajaba un HTML) por dos botones en el carrito: "⬇ Excel" y "⬇ PDF".
   Sirve en la vista interna, en el link del cliente y en la orden que le llega al vendedor.
   Las librerías (SheetJS, jsPDF) se bajan la primera vez y quedan guardadas para usar sin internet. */
(function(){
  if(window.__pedidoUX) return; window.__pedidoUX = true;
  var $ = function(id){ return document.getElementById(id); };
  var LIBS = {
    xlsx: { ok: function(){ return !!window.XLSX; }, src: ['https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js', 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'] },
    pdf: { ok: function(){ return !!(window.jspdf && window.jspdf.jsPDF); }, src: ['https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'] },
    tabla: { ok: function(){ return !!(window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API.autoTable); }, src: ['https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js'] }
  };
  window.__pedidoLibs = [].concat(LIBS.xlsx.src.slice(0, 1), LIBS.pdf.src, LIBS.tabla.src);
  function cargar(k){
    var L = LIBS[k]; if(L.ok()) return Promise.resolve();
    return new Promise(function(res, rej){
      var i = 0;
      (function sig(){
        if(i >= L.src.length) return rej(new Error('No se pudo preparar el archivo. Revisa la conexión e intenta de nuevo.'));
        var s = document.createElement('script'); s.src = L.src[i++];
        s.onload = function(){ L.ok() ? res() : sig(); }; s.onerror = sig;
        document.head.appendChild(s);
      })();
    });
  }

  function z(n){ return ('0' + n).slice(-2); }
  function hoy(){ var d = new Date(); return z(d.getDate()) + '/' + z(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function money(n){ return '$' + (+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function fechaDatos(){ var f = $('fecha-pub'); return f ? f.textContent.replace(/^[^:]*:\s*/, '').trim() : ''; }
  function datos(){
    var items = (typeof cart === 'object' && cart) ? Object.values(cart).filter(function(i){ return i && i.qty > 0; }) : [];
    var cl = (typeof orderCliente === 'string' && orderCliente.trim()) || '';
    var vd = (typeof orderVendedor === 'string' && orderVendedor.trim()) || '';
    var rows = items.map(function(i){
      var pr = +i.precio || 0, reg = +(i.ps != null ? i.ps : (i.precio0 != null ? i.precio0 : pr)) || pr;
      return { ref: i.ref || '', marca: i.marca || '', desc: String(i.desc || '').replace(/\s+/g, ' ').trim(), color: i.color || '', grupo: i.grupo || '',
               temp: i.temp || '', year: i.year || '', precio: pr, reg: reg > pr + 0.004 ? reg : pr, qty: +i.qty || 0, url: i.url || '',
               img: window.fotoUrlExcel ? window.fotoUrlExcel(i) : '' };
    });
    var uds = rows.reduce(function(s, r){ return s + r.qty; }, 0);
    var tot = rows.reduce(function(s, r){ return s + r.qty * r.precio; }, 0);
    var totReg = rows.reduce(function(s, r){ return s + r.qty * r.reg; }, 0);
    return { rows: rows, cl: cl, vd: vd, uds: uds, tot: Math.round(tot * 100) / 100, ahorro: Math.round((totReg - tot) * 100) / 100,
             oferta: rows.some(function(r){ return r.reg > r.precio + 0.004; }) };
  }
  function nombre(D, ext){
    var d = new Date();
    return ('Pedido' + (D.cl ? ' - ' + D.cl : '') + ' - ' + z(d.getDate()) + '-' + z(d.getMonth() + 1) + '-' + d.getFullYear()).replace(/[\\\/:*?"<>|]+/g, ' ').slice(0, 120) + '.' + ext;
  }
  async function conBoton(btn, fn){
    var D = datos();
    if(!D.rows.length){ alert('La orden está vacía.'); return; }
    var t = btn ? btn.innerHTML : '';
    if(btn){ btn.disabled = true; btn.innerHTML = '⏳'; }
    try { await fn(D); } catch(e){ alert(e.message || String(e)); }
    finally { if(btn){ btn.disabled = false; btn.innerHTML = t; } }
  }

  /* ---------- Excel ---------- */
  async function excel(D){
    await cargar('xlsx');
    var H = ['#', 'Foto', 'Referencia', 'Marca', 'Descripción', 'Color', 'Grupo', 'Temporada', 'Año'];
    if(D.oferta) H.push('Precio regular');
    H.push('Precio', 'Cantidad', 'Subtotal', 'Link foto');
    var top = [['Orden de compra · Grupo Attie'], ['Cliente', D.cl || '—'], ['Vendedor', D.vd || '—'], ['Fecha', hoy()], ['Inventario al', fechaDatos()], []];
    var aoa = top.concat([H]);
    D.rows.forEach(function(r, k){
      var row = [k + 1, '', r.ref, r.marca, r.desc, r.color, r.grupo, r.temp, /^\d{4}$/.test(r.year) ? +r.year : r.year];
      if(D.oferta) row.push(r.reg);
      row.push(r.precio, r.qty, Math.round(r.qty * r.precio * 100) / 100, r.url ? 'Ver foto' : '');
      aoa.push(row);
    });
    var h0 = top.length + 1, f1 = h0 + 1, f2 = h0 + D.rows.length;
    var tot = H.map(function(){ return ''; }); tot[2] = 'TOTAL'; tot[4] = D.rows.length + ' referencias';
    aoa.push(tot);
    var ws = XLSX.utils.aoa_to_sheet(aoa);
    var C = function(h){ return XLSX.utils.encode_col(H.indexOf(h)); };
    var fila = f2 + 1;
    ws[C('Cantidad') + fila] = { t: 'n', f: 'SUM(' + C('Cantidad') + f1 + ':' + C('Cantidad') + f2 + ')', z: '#,##0' };
    ws[C('Subtotal') + fila] = { t: 'n', f: 'SUM(' + C('Subtotal') + f1 + ':' + C('Subtotal') + f2 + ')', z: '"$"#,##0.00' };
    for(var r = f1; r <= f2; r++){
      ['Precio regular', 'Precio', 'Subtotal'].forEach(function(h){ if(H.indexOf(h) >= 0){ var c = ws[C(h) + r]; if(c) c.z = '"$"#,##0.00'; } });
      var it = D.rows[r - f1], fc = ws[XLSX.utils.encode_col(H.length - 1) + r]; if(fc && it.url) fc.l = { Target: it.url };
      if(it.img) ws['B' + r] = { t: 's', v: '', f: '_xlfn.IMAGE("' + it.img.replace(/"/g, '') + '")' };
    }
    ws['!rows'] = []; for(var q = 0; q < aoa.length; q++) ws['!rows'].push(q >= f1 - 1 && q <= f2 - 1 ? { hpt: 62 } : { hpt: 18 });
    ws['!cols'] = H.map(function(h){ return { wch: ({ '#': 5, 'Foto': 13, 'Referencia': 20, 'Marca': 20, 'Descripción': 44, 'Color': 16, 'Grupo': 20, 'Precio regular': 14 })[h] || 11 }; });
    ws['!autofilter'] = { ref: 'A' + h0 + ':' + XLSX.utils.encode_col(H.length - 1) + f2 };
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Pedido');
    XLSX.writeFile(wb, nombre(D, 'xlsx'));
  }

  /* ---------- PDF ---------- */
  function lat(s){ return String(s == null ? '' : s).replace(/[‘’´`]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[^\x00-\xFF]/g, ''); }
  async function pdf(D){
    await cargar('pdf'); await cargar('tabla');
    var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    var W = doc.internal.pageSize.getWidth(), M = 12, AC = [79, 110, 247], OSC = [26, 29, 46], GR = [107, 114, 138];
    doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.setTextColor.apply(doc, AC); doc.text('Catálogo Ventas', M, 17);
    var w1 = doc.getTextWidth('Catálogo Ventas ');
    doc.setTextColor.apply(doc, OSC); doc.text('·  Grupo Attie', M + w1 + 1.5, 17);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor.apply(doc, GR); doc.text('Orden de compra', M, 23);
    doc.setFontSize(9); doc.text('Fecha: ' + hoy(), W - M, 15, { align: 'right' }); doc.text('Inventario al: ' + fechaDatos(), W - M, 20, { align: 'right' });
    doc.setDrawColor(221, 225, 240); doc.line(M, 27, W - M, 27);
    /* cliente y vendedor */
    doc.setFillColor(238, 241, 255); doc.roundedRect(M, 31, W - 2 * M, 16, 2, 2, 'F');
    doc.setFontSize(7.5); doc.setTextColor.apply(doc, GR); doc.text('CLIENTE', M + 5, 37); doc.text('VENDEDOR', M + (W - 2 * M) / 2, 37);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor.apply(doc, OSC);
    doc.text(lat(D.cl || '—').slice(0, 45), M + 5, 43.5); doc.text(lat(D.vd || '—').slice(0, 40), M + (W - 2 * M) / 2, 43.5);
    /* resumen */
    var cajas = [['REFERENCIAS', String(D.rows.length), AC], ['UNIDADES', D.uds.toLocaleString('en-US'), OSC], ['TOTAL', money(D.tot), [22, 163, 74]]];
    if(D.ahorro > 0.004) cajas.push(['AHORRO', money(D.ahorro), [225, 29, 72]]);
    var cw = (W - 2 * M - (cajas.length - 1) * 4) / cajas.length;
    cajas.forEach(function(c, k){
      var x = M + k * (cw + 4);
      doc.setDrawColor(221, 225, 240); doc.roundedRect(x, 51, cw, 15, 2, 2, 'S');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor.apply(doc, GR); doc.text(c[0], x + cw / 2, 56, { align: 'center' });
      doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor.apply(doc, c[2]); doc.text(c[1], x + cw / 2, 62.5, { align: 'center' });
    });
    /* tabla */
    var head = ['#', 'Referencia', 'Descripción', 'Color'];
    if(D.oferta) head.push('Regular');
    head.push('Precio', 'Cant.', 'Subtotal');
    var body = D.rows.map(function(r, k){
      var row = [k + 1, lat(r.ref) + (r.marca ? '\n' + lat(r.marca) : ''), lat(r.desc), lat(r.color)];
      if(D.oferta) row.push(r.reg > r.precio + 0.004 ? money(r.reg) : '');
      row.push(money(r.precio), r.qty.toLocaleString('en-US'), money(r.qty * r.precio));
      return row;
    });
    var foot = head.map(function(){ return ''; });
    foot[1] = 'TOTAL'; foot[head.length - 2] = D.uds.toLocaleString('en-US'); foot[head.length - 1] = money(D.tot);
    var num = {}; for(var k = head.length - (D.oferta ? 4 : 3); k < head.length; k++) num[k] = { halign: 'right' };
    num[0] = { halign: 'center', cellWidth: 8 }; num[1] = { cellWidth: 34, fontStyle: 'bold' }; num[3] = { cellWidth: 24 };
    doc.autoTable({
      startY: 71, head: [head], body: body, foot: [foot], showFoot: 'lastPage', margin: { left: M, right: M, bottom: 16 },
      styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.8, textColor: OSC, lineColor: [230, 233, 245], lineWidth: 0.1, overflow: 'linebreak' },
      headStyles: { fillColor: OSC, textColor: 255, fontStyle: 'bold', fontSize: 7.5 },
      footStyles: { fillColor: [238, 241, 255], textColor: OSC, fontStyle: 'bold', fontSize: 9 },
      alternateRowStyles: { fillColor: [249, 250, 255] },
      columnStyles: num,
      didParseCell: function(h){ if(h.section !== 'body') { if(num[h.column.index] && num[h.column.index].halign === 'right') h.cell.styles.halign = 'right'; return; }
        if(head[h.column.index] === 'Regular') { h.cell.styles.textColor = GR; h.cell.styles.fontStyle = 'normal'; }
        if(head[h.column.index] === 'Subtotal') h.cell.styles.fontStyle = 'bold'; }
    });
    var n = doc.internal.getNumberOfPages();
    for(var p = 1; p <= n; p++){
      doc.setPage(p); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, GR);
      var H = doc.internal.pageSize.getHeight();
      doc.text(lat('Grupo Attie · ' + (D.cl ? 'Cliente: ' + D.cl + ' · ' : '') + D.rows.length + ' referencias · ' + D.uds + ' uds · ' + money(D.tot)), M, H - 8);
      doc.text('Página ' + p + ' de ' + n, W - M, H - 8, { align: 'right' });
    }
    doc.save(nombre(D, 'pdf'));
  }

  window.exportXLSX = function(){ conBoton($('ped-xl'), excel); };
  window.exportPedidoPDF = function(){ conBoton($('ped-pdf'), pdf); };

  /* botones en el carrito */
  var viejo = document.querySelector('.cart-header button[onclick^="exportXLSX"]');
  if(viejo && !$('ped-pdf')){
    viejo.id = 'ped-xl'; viejo.innerHTML = '⬇ Excel'; viejo.title = 'Bajar el pedido en Excel';
    var b = viejo.cloneNode(true); b.id = 'ped-pdf'; b.innerHTML = '⬇ PDF'; b.title = 'Bajar el pedido en PDF';
    b.removeAttribute('onclick'); b.onclick = function(){ window.exportPedidoPDF(); };
    viejo.parentNode.insertBefore(b, viejo.nextSibling);
  }
  var st = document.createElement('style');
  st.textContent = '#ped-xl,#ped-pdf{white-space:nowrap}@media(max-width:768px){#ped-xl,#ped-pdf{padding:5px 8px!important}#cart-total-units{font-size:12px!important}}';
  document.head.appendChild(st);
})();
