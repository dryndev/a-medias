'use strict';

/* =========================================================
   A medias — gastos compartidos con Google Sheets por detrás
   ========================================================= */

/** URL del Apps Script de vuestra hoja. Sale ya escrita en Ajustes: solo hay que poner la clave. */
const URL_POR_DEFECTO = 'https://script.google.com/macros/s/AKfycbyfc-bvI6d7dYErVOYRk3PMUrvbBBTwoA0OU7nB3mzF7O91tKU2oIuBa-eTiQydwXFT/exec';

/* ---------- Utilidades ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID()
  : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
const ahora = () => new Date().toISOString();

const EUR = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const fmt = c => EUR.format((c || 0) / 100);

/** "12,5" | "12.50" | "1.234,56" -> céntimos (entero) o null */
function aCent(txt) {
  let t = String(txt ?? '').trim().replace(/\s|€/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d{0,2})?$/.test(t)) return null;
  const [e, d = ''] = t.split('.');
  return parseInt(e, 10) * 100 + parseInt((d + '00').slice(0, 2), 10);
}
const aTexto = c => (c / 100).toFixed(2);            // para la hoja: "12.50"
const aInput = c => aTexto(c).replace('.', ',');     // para los campos: "12,50"
const parseJSON = (t, def) => { try { return t ? JSON.parse(t) : def; } catch { return def; } };

const fDia = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fHora = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });
const fFecha = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const mayus = s => s.charAt(0).toUpperCase() + s.slice(1);
function etiquetaDia(iso) {
  const d = new Date(iso), hoy = new Date(), ayer = new Date();
  ayer.setDate(hoy.getDate() - 1);
  if (d.toDateString() === hoy.toDateString()) return 'Hoy';
  if (d.toDateString() === ayer.toDateString()) return 'Ayer';
  return mayus(fDia.format(d));
}
function hace(iso) {
  if (!iso) return 'nunca';
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return 'hace un momento';
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  return fFecha.format(new Date(iso));
}

function colorDe(id) { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) % 360; return `hsl(${h} 55% 44%)`; }
const avatar = (m, cls = '') =>
  `<span class="av ${cls}" style="--c:${colorDe(m.id)}" aria-hidden="true">${esc((m.nombre || '?').trim().charAt(0).toUpperCase() || '?')}</span>`;

const I = {
  atras: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  ajustes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  camara: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
  flecha: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  reloj: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('on'), 2600);
}

/* ---------- Almacenamiento local (IndexedDB) ---------- */
const DB = (() => {
  let p;
  const abrir = () => p ||= new Promise((res, rej) => {
    const r = indexedDB.open('a-medias', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('kv');
      r.result.createObjectStore('fotos', { keyPath: 'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  async function tx(store, modo, fn) {
    const db = await abrir();
    return new Promise((res, rej) => {
      const t = db.transaction(store, modo);
      const req = fn(t.objectStore(store));
      t.oncomplete = () => res(req ? req.result : undefined);
      t.onerror = () => rej(t.error);
    });
  }
  return {
    get: k => tx('kv', 'readonly', s => s.get(k)),
    set: (k, v) => tx('kv', 'readwrite', s => s.put(v, k)),
    foto: id => tx('fotos', 'readonly', s => s.get(id)),
    guardarFoto: f => tx('fotos', 'readwrite', s => s.put(f)),
    fotos: () => tx('fotos', 'readonly', s => s.getAll()),
  };
})();

/* ---------- Estado ---------- */
const S = { grupos: {}, gastos: {}, pendientes: {}, ultimaSync: null, ultimoPagador: {} };
let CONFIG = null;          // { url, clave }
const guardarEstado = () => DB.set('estado', S);

function marcar(tabla, reg) {
  reg.modificado = ahora();
  S[tabla][reg.id] = reg;
  S.pendientes[`${tabla}:${reg.id}`] = reg.modificado;
  guardarEstado();
  programarSync(300);
}

const listaGrupos = () => Object.values(S.grupos).filter(g => !g.borrado).sort((a, b) => b.creado.localeCompare(a.creado));
const gastosDe = gid => Object.values(S.gastos).filter(e => e.grupoId === gid && !e.borrado).sort((a, b) => b.creado.localeCompare(a.creado));
const miembro = (g, id) => g.miembros.find(m => m.id === id) || { id, nombre: '¿?' };
const activos = g => g.miembros.filter(m => !m.archivado);
const pendiente = (tabla, id) => !!S.pendientes[`${tabla}:${id}`];
const principal = e => Object.keys(e.pagadores)[0];
/** "Adrián", "Adrián y Laura", "Adrián, Laura y Marta" */
function listaNombres(nombres) {
  return nombres.length < 2 ? (nombres[0] || '') : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
}
const quienPago = (g, e) => {
  const ids = Object.keys(e.pagadores);
  return `${esc(listaNombres(ids.map(id => miembro(g, id).nombre)))} ${ids.length > 1 ? 'pagaron' : 'pagó'}`;
};
/** En la hoja, "pagadoPor" es un id si pagó una persona, o {"id":céntimos,...} si pagaron varias */
function leerPagadores(texto, importe) {
  const t = String(texto || '');
  if (t.startsWith('{')) return parseJSON(t, {});
  return t ? { [t]: importe } : {};
}

function saldos(g) {
  const s = Object.fromEntries(g.miembros.map(m => [m.id, 0]));
  for (const e of gastosDe(g.id)) {
    for (const [id, c] of Object.entries(e.pagadores)) s[id] = (s[id] || 0) + c;
    for (const [id, c] of Object.entries(e.reparto.p)) s[id] = (s[id] || 0) - c;
  }
  return s;
}

/** Mínimo número de pagos (aprox.) para quedar en paz */
function liquidar(s) {
  const deu = [], acr = [];
  for (const [id, v] of Object.entries(s)) { if (v < 0) deu.push({ id, v: -v }); else if (v > 0) acr.push({ id, v }); }
  const out = [];
  while (deu.length && acr.length) {
    deu.sort((a, b) => b.v - a.v); acr.sort((a, b) => b.v - a.v);
    const d = deu[0], a = acr[0], x = Math.min(d.v, a.v);
    out.push({ de: d.id, a: a.id, c: x });
    d.v -= x; a.v -= x;
    if (!d.v) deu.shift();
    if (!a.v) acr.shift();
  }
  return out;
}

function repartirIgual(total, ids) {
  const base = Math.floor(total / ids.length);
  let resto = total - base * ids.length;
  return Object.fromEntries(ids.map(id => [id, base + (resto-- > 0 ? 1 : 0)]));
}

/* ---------- Conversión hoja <-> app ---------- */
function deHoja(tabla, r) {
  if (tabla === 'grupos') return {
    id: r.id, nombre: r.nombre, miembros: parseJSON(r.miembros, []),
    creado: r.creado, modificado: r.modificado, borrado: r.borrado === '1',
  };
  const importe = aCent(r.importe) ?? 0;
  return {
    id: r.id, grupoId: r.grupoId, tipo: r.tipo || 'gasto', concepto: r.concepto,
    importe, pagadores: leerPagadores(r.pagadoPor, importe),
    reparto: parseJSON(r.reparto, { m: 'igual', p: {} }), fotoId: r.fotoId || '',
    creado: r.creado, modificado: r.modificado, borrado: r.borrado === '1',
  };
}
function aHoja(tabla, r) {
  if (tabla === 'grupos') return { ...r, miembros: JSON.stringify(r.miembros), borrado: r.borrado ? '1' : '' };
  const { pagadores, ...resto } = r;
  const ids = Object.keys(pagadores);
  return {
    ...resto, importe: aTexto(r.importe), reparto: JSON.stringify(r.reparto), borrado: r.borrado ? '1' : '',
    pagadoPor: ids.length === 1 ? ids[0] : JSON.stringify(pagadores),
  };
}

/* ---------- Sincronización ---------- */
let sincronizando = false, otraVez = false, estadoSync = 'ok', ultimoError = '', timerSync;

async function api(cuerpo) {
  const r = await fetch(CONFIG.url, { method: 'POST', body: JSON.stringify({ ...cuerpo, clave: CONFIG.clave }) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  let j;
  try { j = await r.json(); } catch { throw new Error('La URL no devuelve datos válidos. ¿Está bien publicada?'); }
  if (!j.ok) throw new Error(j.error || 'Error desconocido');
  return j;
}

function programarSync(ms = 0) { clearTimeout(timerSync); timerSync = setTimeout(sincronizar, ms); }
const numPendientes = () => Object.keys(S.pendientes).length;

async function sincronizar() {
  if (!CONFIG?.url) { estadoSync = 'local'; return pintarEstado(); }
  if (sincronizando) { otraVez = true; return; }
  if (!navigator.onLine) { estadoSync = 'offline'; return pintarEstado(); }
  sincronizando = true; estadoSync = 'sync'; pintarEstado();
  const antes = JSON.stringify([S.grupos, S.gastos]);
  try {
    // 1) Fotos pendientes
    for (const f of (await DB.fotos()).filter(f => !f.subida)) {
      const [cab, datos] = f.dataUrl.split(',');
      await api({ accion: 'subirFoto', id: f.id, tipo: cab.slice(5, cab.indexOf(';')), datos });
      f.subida = true;
      await DB.guardarFoto(f);
    }
    // 2) Registros pendientes + descarga de todo
    const enviados = { ...S.pendientes };
    const cambios = Object.keys(enviados).map(k => {
      const [tabla, id] = k.split(':');
      return S[tabla][id] && { tabla, datos: aHoja(tabla, S[tabla][id]) };
    }).filter(Boolean);
    const res = await api({ accion: 'sync', cambios });
    for (const k of Object.keys(enviados)) if (S.pendientes[k] === enviados[k]) delete S.pendientes[k];
    for (const tabla of ['grupos', 'gastos']) {
      const nuevo = {};
      for (const r of res[tabla] || []) { const o = deHoja(tabla, r); nuevo[o.id] = o; }
      for (const k of Object.keys(S.pendientes)) {           // lo que se editó mientras tanto
        const [t, id] = k.split(':');
        if (t === tabla && S[tabla][id]) nuevo[id] = S[tabla][id];
      }
      S[tabla] = nuevo;
    }
    S.ultimaSync = ahora();
    await guardarEstado();
    estadoSync = numPendientes() ? 'pendiente' : 'ok';
    ultimoError = '';
  } catch (e) {
    // TypeError = fallo de red (sin cobertura, wifi sin internet…): se reintenta solo
    estadoSync = !navigator.onLine || e instanceof TypeError ? 'offline' : 'error';
    ultimoError = e.message;
    console.warn('Sync:', e);
  } finally {
    sincronizando = false;
    pintarEstado();
    if (JSON.stringify([S.grupos, S.gastos]) !== antes && !vistaActual.formulario) render();
    if (otraVez) { otraVez = false; programarSync(); }
  }
}

function textoEstado() {
  const n = numPendientes();
  switch (estadoSync) {
    case 'local': return 'Solo en este móvil';
    case 'sync': return 'Sincronizando…';
    case 'offline': return n ? `Sin conexión · ${n} pendiente${n > 1 ? 's' : ''}` : 'Sin conexión';
    case 'error': return n ? `Error · ${n} pendiente${n > 1 ? 's' : ''}` : 'Error al sincronizar';
    case 'pendiente': return `${n} pendiente${n > 1 ? 's' : ''}`;
    default: return 'Sincronizado';
  }
}
function pintarEstado() {
  const el = $('#sync');
  if (!el) return;
  if (estadoSync === 'ok' && numPendientes()) estadoSync = 'pendiente';
  el.className = 'sync e-' + estadoSync;
  el.textContent = textoEstado();
  el.title = ultimoError || '';
}

/* ---------- Fotos ---------- */
function comprimir(file, max = 1400, calidad = 0.72) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', calidad));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('No se pudo leer la imagen')); };
    img.src = url;
  });
}
async function obtenerFoto(id) {
  const f = await DB.foto(id);
  if (f) return f.dataUrl;
  if (!CONFIG?.url || !navigator.onLine) return null;
  try {
    const r = await api({ accion: 'foto', id });
    const dataUrl = `data:${r.tipo};base64,${r.datos}`;
    await DB.guardarFoto({ id, dataUrl, subida: true });
    return dataUrl;
  } catch (e) { console.warn(e); return null; }
}
function verFoto(src) {
  const v = document.createElement('div');
  v.className = 'visor';
  v.innerHTML = `<img src="${esc(src)}" alt="Foto del ticket">`;
  v.onclick = () => v.remove();
  document.body.append(v);
}

/* ---------- Vistas ---------- */
const cabecera = (titulo, { atras, derecha = '' } = {}) => `
  <header class="top">
    ${atras ? `<a class="icon-btn" href="${atras}" aria-label="Atrás">${I.atras}</a>` : ''}
    <h1>${esc(titulo)}</h1>
    <button id="sync" class="sync" type="button"></button>
    ${derecha}
  </header>`;

function vistaInicio() {
  const gs = listaGrupos();
  const html = `
    ${cabecera('A medias', { derecha: `<a class="icon-btn" href="#/ajustes" aria-label="Ajustes">${I.ajustes}</a>` })}
    <main class="wrap">
      ${!CONFIG?.url ? `<div class="aviso"><b>Modo local.</b> Los datos solo se guardan en este móvil.
        <a href="#/ajustes">Conectar con la hoja (solo hace falta la clave)</a></div>` : ''}
      ${gs.length ? gs.map(g => {
        const es = gastosDe(g.id).filter(e => e.tipo === 'gasto');
        const total = es.reduce((a, e) => a + e.importe, 0);
        return `<a class="card grupo" href="#/g/${g.id}">
          <h2>${esc(g.nombre)}</h2>
          <div class="meta">
            <span class="avs">${activos(g).slice(0, 6).map(m => avatar(m)).join('')}</span>
            <span>${es.length} gasto${es.length === 1 ? '' : 's'} · <b>${fmt(total)}</b></span>
          </div></a>`;
      }).join('') : `<div class="vacio"><p>Todavía no hay ningún grupo.</p></div>`}
    </main>
    <a class="fab" href="#/nuevo-grupo">${I.mas} Nuevo grupo</a>`;
  return { html };
}

function vistaGrupo(g, pestana) {
  const es = gastosDe(g.id);
  const total = es.filter(e => e.tipo === 'gasto').reduce((a, e) => a + e.importe, 0);
  let cuerpo = '';

  if (pestana === 'saldos') {
    const s = saldos(g);
    const visibles = g.miembros.filter(m => !m.archivado || s[m.id]);
    const max = Math.max(1, ...visibles.map(m => Math.abs(s[m.id])));
    const pagos = liquidar(s);
    cuerpo = `
      <div class="card">${visibles.map(m => {
        const v = s[m.id], pct = Math.abs(v) / max * 50;
        return `<div class="saldo">
          ${avatar(m)}
          <div><div class="nom">${esc(m.nombre)}</div>
            <div class="bar"><i style="background:var(${v >= 0 ? '--pos' : '--neg'});${v >= 0 ? 'left:50%' : `right:50%`};width:${pct}%"></i></div></div>
          <div class="val ${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${fmt(Math.abs(v))}
            <small>${v > 0 ? 'le deben' : v < 0 ? 'debe' : 'en paz'}</small></div>
        </div>`;
      }).join('')}</div>
      <h3>Para quedar en paz</h3>
      <div class="card">${pagos.length ? pagos.map((p, i) => `
        <div class="trans">
          ${avatar(miembro(g, p.de), 'peq')}
          <div class="txt"><b>${esc(miembro(g, p.de).nombre)}</b> paga <b>${fmt(p.c)}</b> a <b>${esc(miembro(g, p.a).nombre)}</b></div>
          <button class="btn peq" type="button" data-pagar="${i}">Hecho</button>
        </div>`).join('') : `<div class="paz">Estáis en paz. Nadie debe nada.</div>`}</div>`;
    return {
      html: marco(g, pestana, total, cuerpo),
      bind() {
        $$('[data-pagar]').forEach(b => b.onclick = () => {
          const p = pagos[+b.dataset.pagar];
          const de = miembro(g, p.de).nombre, a = miembro(g, p.a).nombre;
          if (!confirm(`¿Registrar que ${de} ha pagado ${fmt(p.c)} a ${a}?`)) return;
          marcar('gastos', {
            id: uid(), grupoId: g.id, tipo: 'pago', concepto: 'Pago', importe: p.c,
            pagadores: { [p.de]: p.c }, reparto: { m: 'importes', p: { [p.a]: p.c } }, fotoId: '',
            creado: ahora(), borrado: false,
          });
          toast('Pago registrado');
          render();
        });
      },
    };
  }

  // Pestaña de gastos, agrupados por día de creación
  let dia = '';
  const filas = [];
  for (const e of es) {
    const d = etiquetaDia(e.creado);
    if (d !== dia) { if (dia) filas.push('</div>'); filas.push(`<div class="dia">${d}</div><div class="card">`); dia = d; }
    const pend = pendiente('gastos', e.id) ? '<span class="pend" title="Pendiente de sincronizar"></span>' : '';
    if (e.tipo === 'pago') {
      const a = Object.keys(e.reparto.p)[0];
      filas.push(`<a class="gasto pago" href="#/g/${g.id}/e/${e.id}">
        <span class="icono-pago">${I.flecha}</span>
        <div class="cuerpo"><div class="tit">${esc(miembro(g, principal(e)).nombre)} pagó a ${esc(miembro(g, a).nombre)} ${pend}</div>
          <div class="sub">${fHora.format(new Date(e.creado))}</div></div>
        <div class="imp">${fmt(e.importe)}</div></a>`);
    } else {
      const n = Object.values(e.reparto.p).filter(c => c > 0).length;
      filas.push(`<a class="gasto" href="#/g/${g.id}/e/${e.id}">
        ${avatar(miembro(g, principal(e)))}
        <div class="cuerpo"><div class="tit">${esc(e.concepto)} ${e.fotoId ? I.camara : ''} ${pend}</div>
          <div class="sub">${quienPago(g, e)} · entre ${n}</div></div>
        <div class="imp">${fmt(e.importe)}<div class="hora">${fHora.format(new Date(e.creado))}</div></div></a>`);
    }
  }
  if (dia) filas.push('</div>');
  cuerpo = es.length ? filas.join('') : `<div class="vacio"><p>Aún no hay gastos en este grupo.</p></div>`;
  return { html: marco(g, pestana, total, cuerpo) };
}

const marco = (g, pestana, total, cuerpo) => `
  ${cabecera(g.nombre, { atras: '#/', derecha: `<a class="icon-btn" href="#/g/${g.id}/ajustes" aria-label="Ajustes del grupo">${I.ajustes}</a>` })}
  <nav class="tabs">
    <a href="#/g/${g.id}" class="${pestana !== 'saldos' ? 'on' : ''}">Gastos</a>
    <a href="#/g/${g.id}/saldos" class="${pestana === 'saldos' ? 'on' : ''}">Saldos</a>
  </nav>
  <div class="resumen"><span>Total gastado</span><b>${fmt(total)}</b></div>
  <main class="wrap">${cuerpo}</main>
  <a class="fab" href="#/g/${g.id}/nuevo">${I.mas} Gasto</a>`;

function vistaDetalle(g, e) {
  const esPago = e.tipo === 'pago';
  const creado = new Date(e.creado);
  const editado = e.modificado && Math.abs(new Date(e.modificado) - creado) > 60000;
  const reparto = Object.entries(e.reparto.p).filter(([, c]) => c > 0);
  const html = `
    ${cabecera(esPago ? 'Pago' : e.concepto, { atras: `#/g/${g.id}` })}
    <main class="wrap">
      ${e.fotoId ? `<div id="det-foto"><div class="det-foto-vacia">Cargando foto…</div></div>` : ''}
      <section class="card det">
        ${esPago
          ? `<p class="conc">${esc(miembro(g, principal(e)).nombre)} pagó a ${esc(miembro(g, reparto[0]?.[0]).nombre)}</p>`
          : `<p class="conc">${esc(e.concepto)}</p>`}
        <div class="total">${fmt(e.importe)}</div>
        ${esPago ? '' : `<dl>
          <div><dt>Pagado por</dt><dd>${Object.entries(e.pagadores).map(([id, c], _, todos) => `<div class="rep-l">${avatar(miembro(g, id), 'peq')}<span>${esc(miembro(g, id).nombre)}</span>${todos.length > 1 ? `<b>${fmt(c)}</b>` : ''}</div>`).join('')}</dd></div>
          <div><dt>Dividido entre ${reparto.length} ${e.reparto.m === 'igual' ? '(a partes iguales)' : '(importes exactos)'}</dt>
            <dd>${reparto.map(([id, c]) => `<div class="rep-l">${avatar(miembro(g, id), 'peq')}<span>${esc(miembro(g, id).nombre)}</span><b>${fmt(c)}</b></div>`).join('')}</dd></div>
        </dl>`}
      </section>
      <section class="card fecha-creacion">
        ${I.reloj}
        <div><b>Creado el ${fFecha.format(creado)} a las ${fHora.format(creado)}</b>
          ${editado ? `<small>Editado el ${fFecha.format(new Date(e.modificado))} a las ${fHora.format(new Date(e.modificado))}</small>` : ''}
          ${pendiente('gastos', e.id) ? '<small>Pendiente de sincronizar con la hoja</small>' : ''}</div>
      </section>
      <div class="acciones">
        ${esPago ? '' : `<a class="btn" href="#/g/${g.id}/e/${e.id}/editar">Editar</a>`}
        <button class="btn peligro" id="borrar" type="button">Borrar</button>
      </div>
    </main>`;
  return {
    html,
    async bind() {
      $('#borrar').onclick = () => {
        if (!confirm(esPago ? '¿Borrar este pago?' : `¿Borrar «${e.concepto}»?`)) return;
        marcar('gastos', { ...e, borrado: true });
        toast('Borrado');
        location.replace(`#/g/${g.id}`);
      };
      if (e.fotoId) {
        const src = await obtenerFoto(e.fotoId);
        const zona = $('#det-foto');
        if (!zona) return;
        zona.innerHTML = src
          ? `<img class="det-foto" src="${src}" alt="Foto del ticket">`
          : `<div class="det-foto-vacia">La foto se verá cuando haya conexión</div>`;
        if (src) $('img', zona).onclick = () => verFoto(src);
      }
    },
  };
}

function vistaFormGasto(g, e) {
  const ms = g.miembros.filter(m => !m.archivado || (e && (e.pagadores[m.id] || e.reparto.p[m.id])));
  let modo = e?.reparto.m || 'igual';
  const ultimo = ms.some(m => m.id === S.ultimoPagador[g.id]) ? S.ultimoPagador[g.id] : ms[0]?.id;
  const pagIni = e?.pagadores || { [ultimo]: 0 };
  const variosIni = Object.keys(pagIni).length > 1;
  const enReparto = id => (e ? (e.reparto.p[id] || 0) > 0 : true);
  let foto = e?.fotoId ? { id: e.fotoId, dataUrl: null, nueva: false } : null;

  const html = `
    ${cabecera(e ? 'Editar gasto' : 'Nuevo gasto', { atras: e ? `#/g/${g.id}/e/${e.id}` : `#/g/${g.id}` })}
    <main class="wrap">
      <form id="f" novalidate>
        <label class="campo"><span>Importe (€)</span>
          <input class="grande" name="importe" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${e ? aInput(e.importe) : ''}"></label>
        <label class="campo"><span>Concepto</span>
          <input name="concepto" maxlength="80" autocomplete="off" placeholder="Cena, súper, gasolina…" value="${esc(e?.concepto || '')}"></label>
        <fieldset><legend>Pagado por</legend>
          <div class="chips">${ms.map(m => `<label class="chip"><input type="checkbox" name="pagador" value="${m.id}" ${m.id in pagIni ? 'checked' : ''}>${avatar(m, 'peq')}${esc(m.nombre)}</label>`).join('')}</div>
          <p class="nota" id="nota-pag">Si pagasteis entre varios, marca a cada uno: se reparte a partes iguales y puedes cambiar la cantidad de cada uno.</p>
          <div class="card reparto" id="pag-importes">${ms.map(m => `
            <label class="fila-rep" data-fila-pag="${m.id}">${avatar(m, 'peq')}<span class="n">${esc(m.nombre)} pagó</span>
              <input class="imp-m" data-pag="${m.id}" inputmode="decimal" placeholder="0,00" value="${variosIni && pagIni[m.id] ? aInput(pagIni[m.id]) : ''}"></label>`).join('')}</div>
          <p class="resto" id="resto-pag"></p>
        </fieldset>
        <fieldset><legend>Dividir entre</legend>
          <div class="seg"><button type="button" data-modo="igual">A partes iguales</button><button type="button" data-modo="importes">Importes exactos</button></div>
          <div class="card reparto" id="rep-igual">${ms.map(m => `
            <label class="fila-rep">${avatar(m, 'peq')}<span class="n">${esc(m.nombre)}</span>
              <span class="parte" data-parte="${m.id}"></span>
              <input type="checkbox" name="entre" value="${m.id}" ${enReparto(m.id) ? 'checked' : ''}></label>`).join('')}</div>
          <div class="card reparto" id="rep-importes">${ms.map(m => `
            <label class="fila-rep">${avatar(m, 'peq')}<span class="n">${esc(m.nombre)}</span>
              <input class="imp-m" data-imp="${m.id}" inputmode="decimal" placeholder="0,00" value="${e && e.reparto.m === 'importes' && e.reparto.p[m.id] ? aInput(e.reparto.p[m.id]) : ''}"></label>`).join('')}</div>
          <p class="resto" id="resto"></p>
        </fieldset>
        <fieldset><legend>Foto del ticket</legend>
          <div class="foto-zona" id="foto-zona"></div>
          <input type="file" accept="image/*" id="foto-input" hidden>
        </fieldset>
        <p class="err" id="err" hidden></p>
        <button class="btn primario ancho" type="submit">Guardar</button>
      </form>
    </main>`;

  return {
    html,
    formulario: true,
    async bind() {
      const f = $('#f');
      const total = () => aCent(f.importe.value);

      const pagSel = () => $$('input[name=pagador]:checked', f).map(i => i.value);
      const textoResto = dif => dif === 0 ? 'Cuadra con el total ✓' : dif > 0 ? `Faltan ${fmt(dif)}` : `Te pasas en ${fmt(-dif)}`;

      // Pagadores cuyo importe ha escrito el usuario a mano; el resto se reparte solo.
      // Al editar un gasto, solo cuentan como "a mano" si no era un reparto a partes iguales.
      const manualPag = new Set();
      if (variosIni) {
        const ids = Object.keys(pagIni);
        const igual = repartirIgual(e.importe, ids);
        if (ids.some(id => igual[id] !== pagIni[id])) ids.forEach(id => manualPag.add(id));
      }
      const campoPag = id => $(`[data-pag="${id}"]`);

      function actualizar(ev) {
        // Si el usuario escribe en el importe de un pagador, ese queda fijo (vacío = vuelve a automático)
        const tocado = ev?.target?.dataset?.pag;
        if (tocado) ev.target.value.trim() ? manualPag.add(tocado) : manualPag.delete(tocado);

        // Pagadores: con más de uno, lo que falta se reparte a partes iguales entre los automáticos
        const sel = pagSel();
        const varios = sel.length > 1;
        $('#pag-importes').hidden = !varios;
        $('#nota-pag').hidden = varios;
        $$('[data-fila-pag]').forEach(r => r.hidden = !sel.includes(r.dataset.filaPag));
        for (const id of [...manualPag]) if (!sel.includes(id)) { manualPag.delete(id); campoPag(id).value = ''; }
        const restoPag = $('#resto-pag');
        if (varios) {
          const t = total() || 0;
          const auto = sel.filter(id => !manualPag.has(id));
          const fijo = sel.filter(id => manualPag.has(id)).reduce((a, id) => a + (aCent(campoPag(id).value) || 0), 0);
          const partes = auto.length ? repartirIgual(Math.max(0, t - fijo), auto) : {};
          for (const id of sel) {
            const c = campoPag(id);
            c.classList.toggle('auto', !manualPag.has(id));
            if (!manualPag.has(id)) c.value = t ? aInput(partes[id]) : '';
          }
          const suma = sel.reduce((a, id) => a + (aCent($(`[data-pag="${id}"]`).value) || 0), 0);
          const dif = (total() || 0) - suma;
          restoPag.textContent = textoResto(dif);
          restoPag.className = 'resto' + (dif ? ' mal' : '');
        } else { restoPag.textContent = ''; }

        $$('.seg button').forEach(b => b.classList.toggle('on', b.dataset.modo === modo));
        $('#rep-igual').hidden = modo !== 'igual';
        $('#rep-importes').hidden = modo !== 'importes';
        const t = total() || 0;
        const resto = $('#resto');
        if (modo === 'igual') {
          const ids = $$('input[name=entre]:checked', f).map(i => i.value);
          const partes = ids.length ? repartirIgual(t, ids) : {};
          $$('[data-parte]').forEach(s => s.textContent = partes[s.dataset.parte] != null ? fmt(partes[s.dataset.parte]) : '');
          resto.textContent = ''; resto.className = 'resto';
        } else {
          const suma = $$('[data-imp]').reduce((a, i) => a + (aCent(i.value) || 0), 0);
          const dif = t - suma;
          resto.textContent = textoResto(dif);
          resto.className = 'resto' + (dif ? ' mal' : '');
        }
      }
      f.addEventListener('input', actualizar);
      $$('.seg button').forEach(b => b.onclick = () => { modo = b.dataset.modo; actualizar(); });
      actualizar();

      async function pintarFoto() {
        const zona = $('#foto-zona');
        if (foto && !foto.dataUrl) foto.dataUrl = await obtenerFoto(foto.id);
        zona.innerHTML = foto
          ? `${foto.dataUrl ? `<img src="${foto.dataUrl}" alt="Foto del ticket">` : '<span class="nota">Foto guardada (sin conexión para verla)</span>'}
             <button class="btn peq" type="button" id="foto-cambiar">Cambiar</button>
             <button class="btn peq peligro" type="button" id="foto-quitar">Quitar</button>`
          : `<button class="btn foto-btn" type="button" id="foto-cambiar">${I.camara} Añadir foto</button>`;
        $('#foto-cambiar').onclick = () => $('#foto-input').click();
        if ($('#foto-quitar')) $('#foto-quitar').onclick = () => { foto = null; pintarFoto(); };
        const img = $('img', zona); if (img) img.onclick = () => verFoto(foto.dataUrl);
      }
      $('#foto-input').onchange = async ev => {
        const file = ev.target.files[0];
        ev.target.value = '';
        if (!file) return;
        try {
          foto = { id: uid(), dataUrl: await comprimir(file), nueva: true };
          pintarFoto();
        } catch (err) { toast(err.message); }
      };
      pintarFoto();

      f.onsubmit = async ev => {
        ev.preventDefault();
        const err = $('#err');
        const fallo = m => { err.textContent = m; err.hidden = false; };
        const t = total();
        const concepto = f.concepto.value.trim();
        const sel = pagSel();
        if (!t) return fallo('Escribe un importe válido (por ejemplo 12,50).');
        if (!concepto) return fallo('Escribe un concepto.');
        if (!sel.length) return fallo('Elige quién pagó.');
        let pagadores = { [sel[0]]: t };
        if (sel.length > 1) {
          pagadores = {};
          for (const id of sel) {
            const c = aCent($(`[data-pag="${id}"]`).value);
            if (c == null) return fallo('Escribe cuánto pagó cada persona.');
            if (c > 0) pagadores[id] = c;
          }
          if (Object.values(pagadores).reduce((a, c) => a + c, 0) !== t) return fallo('Lo que pagó cada uno debe sumar el total.');
        }
        let p;
        if (modo === 'igual') {
          const ids = $$('input[name=entre]:checked', f).map(i => i.value);
          if (!ids.length) return fallo('Marca al menos una persona para dividir.');
          p = repartirIgual(t, ids);
        } else {
          p = {};
          for (const i of $$('[data-imp]')) {
            if (!i.value.trim()) continue;
            const c = aCent(i.value);
            if (c == null) return fallo('Hay un importe individual que no es válido.');
            if (c > 0) p[i.dataset.imp] = c;
          }
          const suma = Object.values(p).reduce((a, c) => a + c, 0);
          if (suma !== t) return fallo('Los importes individuales deben sumar el total.');
        }
        if (foto?.nueva) await DB.guardarFoto({ id: foto.id, dataUrl: foto.dataUrl, subida: false });
        const reg = {
          id: e?.id || uid(), grupoId: g.id, tipo: 'gasto', concepto, importe: t,
          pagadores, reparto: { m: modo, p }, fotoId: foto?.id || '',
          creado: e?.creado || ahora(), borrado: false,
        };
        S.ultimoPagador[g.id] = principal(reg);
        marcar('gastos', reg);
        toast(e ? 'Gasto actualizado' : 'Gasto guardado');
        location.replace(e ? `#/g/${g.id}/e/${reg.id}` : `#/g/${g.id}`);
      };
      if (!e) f.importe.focus();
    },
  };
}

function vistaFormGrupo(g) {
  const usados = new Set();
  if (g) for (const e of gastosDe(g.id)) { Object.keys(e.pagadores).forEach(id => usados.add(id)); Object.keys(e.reparto.p).forEach(id => usados.add(id)); }
  const fila = m => `<div class="fila-m ${m.archivado ? 'arch' : ''}" data-id="${m.id}" data-arch="${m.archivado ? 1 : ''}">
      ${avatar(m)}<input value="${esc(m.nombre)}" maxlength="40" aria-label="Nombre">
      <button class="icon-btn" type="button" data-quitar title="${m.archivado ? 'Recuperar' : 'Quitar'}">${m.archivado ? '↺' : I.x}</button></div>`;

  const html = `
    ${cabecera(g ? 'Ajustes del grupo' : 'Nuevo grupo', { atras: g ? `#/g/${g.id}` : '#/' })}
    <main class="wrap">
      <form id="f" novalidate>
        <label class="campo"><span>Nombre del grupo</span>
          <input name="nombre" maxlength="60" placeholder="Casa, Viaje a Lisboa…" value="${esc(g?.nombre || '')}"></label>
        <fieldset><legend>Personas</legend>
          <div id="miembros" style="display:grid;gap:8px">${(g?.miembros || []).map(fila).join('')}</div>
          <div class="anadir"><input id="nuevo-m" maxlength="40" placeholder="Añadir persona"><button class="btn" type="button" id="add-m">Añadir</button></div>
          ${g ? '<p class="nota">Quien ya aparece en gastos no se borra: se archiva (no sale al crear gastos nuevos).</p>' : ''}
        </fieldset>
        <p class="err" id="err" hidden></p>
        <button class="btn primario ancho" type="submit">${g ? 'Guardar' : 'Crear grupo'}</button>
        ${g ? '<button class="btn peligro ancho" type="button" id="borrar-g">Borrar grupo</button>' : ''}
      </form>
    </main>`;

  return {
    html,
    formulario: true,
    bind() {
      const f = $('#f'), lista = $('#miembros'), nuevo = $('#nuevo-m');
      function anadir() {
        const nombre = nuevo.value.trim();
        if (!nombre) return nuevo.focus();
        lista.insertAdjacentHTML('beforeend', fila({ id: uid(), nombre }));
        nuevo.value = ''; nuevo.focus();
      }
      $('#add-m').onclick = anadir;
      nuevo.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); anadir(); } };
      lista.onclick = ev => {
        const b = ev.target.closest('[data-quitar]');
        if (!b) return;
        const row = b.closest('.fila-m');
        if (!usados.has(row.dataset.id)) return row.remove();
        const arch = !row.dataset.arch;
        row.dataset.arch = arch ? 1 : '';
        row.classList.toggle('arch', arch);
        b.innerHTML = arch ? '↺' : I.x;
        b.title = arch ? 'Recuperar' : 'Quitar';
      };
      f.onsubmit = ev => {
        ev.preventDefault();
        if (nuevo.value.trim()) anadir();
        const err = $('#err');
        const nombre = f.nombre.value.trim();
        const miembros = $$('.fila-m', lista).map(r => ({
          id: r.dataset.id, nombre: $('input', r).value.trim() || 'Sin nombre',
          ...(r.dataset.arch ? { archivado: true } : {}),
        }));
        if (!nombre) { err.textContent = 'Ponle un nombre al grupo.'; err.hidden = false; return; }
        if (!miembros.some(m => !m.archivado)) { err.textContent = 'Añade al menos una persona.'; err.hidden = false; return; }
        const reg = { id: g?.id || uid(), nombre, miembros, creado: g?.creado || ahora(), borrado: false };
        marcar('grupos', reg);
        toast(g ? 'Grupo guardado' : 'Grupo creado');
        location.replace(`#/g/${reg.id}`);
      };
      if ($('#borrar-g')) $('#borrar-g').onclick = () => {
        if (!confirm(`¿Borrar el grupo «${g.nombre}» y todos sus gastos? (Seguirán en la hoja marcados como borrados.)`)) return;
        marcar('grupos', { ...g, borrado: true });
        location.replace('#/');
      };
      if (!g) f.nombre.focus();
    },
  };
}

function enlaceConfig(cfg) {
  const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(cfg))));
  return `${location.origin}${location.pathname}#config=${b64}`;
}

function vistaAjustes() {
  const html = `
    ${cabecera('Ajustes', { atras: '#/' })}
    <main class="wrap">
      <form id="f" novalidate>
        <label class="campo"><span>URL del script de la hoja</span>
          <input type="url" name="url" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(CONFIG?.url || URL_POR_DEFECTO)}" autocomplete="off"></label>
        <label class="campo"><span>Clave</span>
          <input type="password" name="clave" placeholder="La misma que pusiste en el script" value="${esc(CONFIG?.clave || '')}" autocomplete="off"></label>
        <p class="err" id="err" hidden></p>
        <button class="btn primario ancho" type="submit">Guardar y probar conexión</button>
      </form>
      <h3>Estado</h3>
      <div class="card" style="padding:14px 16px;display:grid;gap:4px;font-size:15px">
        <div>Última sincronización: <b>${esc(hace(S.ultimaSync))}</b></div>
        <div>Cambios pendientes de subir: <b>${numPendientes()}</b></div>
        ${ultimoError ? `<div class="err" style="padding:0">Último error: ${esc(ultimoError)}</div>` : ''}
      </div>
      <div style="display:grid;gap:10px;margin-top:14px">
        <button class="btn ancho" type="button" id="sync-ya" ${CONFIG?.url ? '' : 'disabled'}>Sincronizar ahora</button>
        <button class="btn ancho" type="button" id="compartir" ${CONFIG?.url ? '' : 'disabled'}>Enviar la configuración a otro móvil</button>
        <p class="nota">Ese enlace lleva la URL y la clave: mándalo solo a quien vaya a usar la app contigo.</p>
      </div>
    </main>`;
  return {
    html,
    formulario: true,
    bind() {
      const f = $('#f');
      f.onsubmit = async ev => {
        ev.preventDefault();
        const err = $('#err'); err.hidden = true;
        const url = f.url.value.trim(), clave = f.clave.value.trim();
        if (!url) { CONFIG = null; await DB.set('config', null); toast('Desconectado: modo local'); return render(); }
        if (!/^https?:\/\//.test(url)) { err.textContent = 'La URL debe empezar por https://'; err.hidden = false; return; }
        const previo = CONFIG;
        CONFIG = { url, clave };
        try {
          await api({ accion: 'ping' });
        } catch (e) {
          CONFIG = previo;
          err.textContent = 'No se pudo conectar: ' + e.message; err.hidden = false; return;
        }
        await DB.set('config', CONFIG);
        toast('Conectado con la hoja');
        await sincronizar();
        render();
      };
      $('#sync-ya').onclick = async () => { await sincronizar(); render(); toast(estadoSync === 'error' ? 'Error: ' + ultimoError : 'Sincronizado'); };
      $('#compartir').onclick = async () => {
        const link = enlaceConfig(CONFIG);
        try {
          if (navigator.share) await navigator.share({ title: 'A medias', text: 'Abre este enlace para conectar la app', url: link });
          else { await navigator.clipboard.writeText(link); toast('Enlace copiado'); }
        } catch { /* cancelado */ }
      };
    },
  };
}

/* ---------- Router ---------- */
let vistaActual = {};

async function render() {
  const p = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  let v;
  if (p[0] === 'ajustes') v = vistaAjustes();
  else if (p[0] === 'nuevo-grupo') v = vistaFormGrupo(null);
  else if (p[0] === 'g' && S.grupos[p[1]] && !S.grupos[p[1]].borrado) {
    const g = S.grupos[p[1]];
    if (p[2] === 'ajustes') v = vistaFormGrupo(g);
    else if (p[2] === 'nuevo') v = vistaFormGasto(g, null);
    else if (p[2] === 'e' && S.gastos[p[3]] && !S.gastos[p[3]].borrado) {
      v = p[4] === 'editar' ? vistaFormGasto(g, S.gastos[p[3]]) : vistaDetalle(g, S.gastos[p[3]]);
    } else if (p[2] === 'e') { location.replace(`#/g/${g.id}`); return; }
    else v = vistaGrupo(g, p[2]);
  } else {
    if (location.hash && location.hash !== '#/') { location.replace('#/'); return; }
    v = vistaInicio();
  }
  vistaActual = v;
  $('#app').innerHTML = v.html;
  const s = $('#sync');
  if (s) s.onclick = () => (CONFIG?.url ? programarSync() : (location.hash = '#/ajustes'));
  pintarEstado();
  v.bind?.();
}

/* ---------- Actualizaciones de la app ---------- */
async function registrarSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  let reg;
  try { reg = await navigator.serviceWorker.register('sw.js'); } catch { return; }

  const avisar = () => { if (reg.waiting && navigator.serviceWorker.controller) mostrarActualizacion(reg); };
  avisar();
  reg.addEventListener('updatefound', () => {
    const nuevo = reg.installing;
    nuevo?.addEventListener('statechange', () => { if (nuevo.state === 'installed') avisar(); });
  });
  // Cuando la versión nueva toma el control (tras pulsar "Actualizar"), se recarga la página
  let recargando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recargando || !mostrarActualizacion.pulsado) return;
    recargando = true;
    location.reload();
  });
  // Buscar versión nueva al volver a la app (en el móvil la app se "reanuda", no se recarga)
  const comprobar = () => reg.update().catch(() => {});
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') comprobar(); });
  setInterval(comprobar, 30 * 60 * 1000);
}

function mostrarActualizacion(reg) {
  if ($('#actualizar')) return;
  const b = document.createElement('div');
  b.id = 'actualizar';
  b.innerHTML = '<span>Hay una versión nueva de la app</span><button class="btn peq primario" type="button">Actualizar</button>';
  $('button', b).onclick = () => {
    mostrarActualizacion.pulsado = true;
    $('button', b).disabled = true;
    $('button', b).textContent = 'Actualizando…';
    if (reg.waiting) reg.waiting.postMessage('actualizar');
    else location.reload();
  };
  document.body.append(b);
}

/* ---------- Arranque ---------- */
async function iniciar() {
  try {
    const e = await DB.get('estado');
    if (e) Object.assign(S, e);
    CONFIG = (await DB.get('config')) || null;
  } catch (err) { console.error(err); toast('No se pudo abrir el almacenamiento local'); }

  // Enlace de configuración compartido: #config=...
  if (location.hash.startsWith('#config=')) {
    try {
      const cfg = JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(8)))));
      if (cfg.url && confirm('¿Conectar esta app con la hoja compartida?')) {
        CONFIG = { url: cfg.url, clave: cfg.clave || '' };
        await DB.set('config', CONFIG);
        toast('Conectado con la hoja');
      }
    } catch { toast('Enlace de configuración no válido'); }
    history.replaceState(null, '', location.pathname + '#/');
  }

  // Datos guardados con versiones antiguas (un solo pagador en "pagadoPor")
  for (const e of Object.values(S.gastos)) {
    if (!e.pagadores) { e.pagadores = leerPagadores(e.pagadoPor, e.importe); delete e.pagadoPor; }
  }

  navigator.storage?.persist?.().catch(() => {});
  registrarSW();

  addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
  addEventListener('online', () => programarSync());
  addEventListener('offline', () => { estadoSync = 'offline'; pintarEstado(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') programarSync(); });
  setInterval(() => { if (document.visibilityState === 'visible') sincronizar(); }, 60000);

  estadoSync = CONFIG?.url ? 'ok' : 'local';
  render();
  sincronizar();
}
iniciar();
