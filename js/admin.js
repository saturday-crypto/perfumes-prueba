let DB = load();
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = ds => { const d = new Date(ds + 'T00:00:00'); return DOW[d.getDay()] + ' ' + d.getDate() + '/' + (d.getMonth() + 1); };

/* Login simple (clave guardada en el navegador: sirve para uso básico, no es seguridad real) */
function enter() { $('#login').hidden = true; $('#app').hidden = false; sessionStorage.setItem('adm', '1'); drawAll(); }
$('#enter').onclick = () => { DB = load(); $('#pin').value === DB.settings.pin ? enter() : ($('#lerr').textContent = 'Clave incorrecta'); };
$('#pin').addEventListener('keydown', e => { if (e.key === 'Enter') $('#enter').click(); });
$('#logout').onclick = () => { sessionStorage.removeItem('adm'); location.reload(); };
if (sessionStorage.getItem('adm')) enter();

$$('.tabs button').forEach(b => b.onclick = () => {
  $$('.tabs button').forEach(x => x.classList.toggle('on', x === b));
  $$('.panel').forEach(p => p.classList.toggle('on', p.id === b.dataset.t));
});

function persist() { save(DB); drawAll(); }

/* Turnos */
function drawBookings() {
  const list = [...DB.bookings].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  $('#bk').innerHTML = list.map(b => {
    const br = DB.barbers.find(x => x.id === b.barberId);
    return `<tr><td>${fmt(b.date)}</td><td>${b.time}</td><td>${esc(br ? br.name : '?')}</td>
      <td>${esc(b.name)} ${esc(b.surname)}</td>
      <td>${esc(b.method)} <span class="tag ${b.paid ? 'paid' : ''}">${b.paid ? 'PAGADO' : 'PENDIENTE'}</span></td>
      <td>${esc(b.code)}</td>
      <td><button class="btn ghost" data-pay="${b.code}" style="padding:4px 10px;font-size:13px">${b.paid ? 'Quitar pago' : 'Marcar pagado'}</button>
      <button class="btn red" data-del="${b.code}" style="padding:4px 10px;font-size:13px">Cancelar</button></td></tr>`;
  }).join('');
  $('#bkempty').textContent = list.length ? '' : 'Todavía no hay reservas.';
  $$('[data-pay]').forEach(el => el.onclick = () => { const b = DB.bookings.find(x => x.code === el.dataset.pay); b.paid = !b.paid; persist(); });
  $$('[data-del]').forEach(el => el.onclick = () => {
    if (confirm('¿Cancelar este turno? El horario vuelve a quedar disponible.')) { DB.bookings = DB.bookings.filter(x => x.code !== el.dataset.del); persist(); }
  });
}

/* Disponibilidad */
function drawAvail() {
  const sel = $('#bsel'), cur = sel.value;
  sel.innerHTML = DB.barbers.map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('');
  if (cur && DB.barbers.some(b => b.id === cur)) sel.value = cur;
  const id = sel.value; if (!id) return;
  const days = nextDays();
  $('#avail').innerHTML = `<thead><tr><th>Hora</th>${days.map(d => `<th><button class="cell" data-day="${ymd(d)}" title="Abrir/cerrar el día">${DOW[d.getDay()]}<br>${d.getDate()}</button></th>`).join('')}</tr></thead>
  <tbody>${HOURS.map(h => `<tr><th>${h}</th>${days.map(d => {
    const ds = ymd(d), st = slotState(DB, id, ds, h);
    if (st === 'booked') return `<td><button class="cell booked" disabled>Reserv.</button></td>`;
    const closed = st === 'closed';
    return `<td><button class="cell ${closed ? 'closed' : ''}" data-d="${ds}" data-h="${h}">${closed ? '—' : 'Libre'}</button></td>`;
  }).join('')}</tr>`).join('')}</tbody>`;
  $$('#avail [data-h]').forEach(el => el.onclick = () => {
    const ds = el.dataset.d, h = el.dataset.h;
    DB.closed[id] = DB.closed[id] || {}; DB.closed[id][ds] = DB.closed[id][ds] || {};
    const wasClosed = slotState(DB, id, ds, h) === 'closed';
    // si el día estaba cerrado (ej. domingo) y abre una hora, abrimos el día
    if (wasClosed && ((DB.closedDays[id] || {})[ds] !== false) && new Date(ds + 'T00:00:00').getDay() === 0) { DB.closedDays[id] = DB.closedDays[id] || {}; DB.closedDays[id][ds] = false; }
    if (wasClosed) delete DB.closed[id][ds][h]; else DB.closed[id][ds][h] = true;
    persist();
  });
  $$('#avail [data-day]').forEach(el => el.onclick = () => {
    const ds = el.dataset.day; DB.closedDays[id] = DB.closedDays[id] || {};
    const isSun = new Date(ds + 'T00:00:00').getDay() === 0;
    const cur = DB.closedDays[id][ds];
    const closedNow = cur === true || (isSun && cur !== false);
    DB.closedDays[id][ds] = closedNow ? false : true;
    persist();
  });
}
$('#bsel').onchange = drawAvail;

/* Barberos */
function drawBarbers() {
  $('#blist').innerHTML = DB.barbers.map(b => `<div class="card" data-id="${b.id}">
    <div class="row"><div><label>Nombre</label><input data-f="name" value="${esc(b.name)}"></div>
    <div><label>Especialidad</label><input data-f="spec" value="${esc(b.spec)}"></div></div>
    <label>Info / presentación</label><textarea data-f="bio" rows="2">${esc(b.bio)}</textarea>
    <p style="margin-top:10px"><button class="btn" data-save="${b.id}" style="padding:6px 14px;font-size:14px">Guardar</button>
    <button class="btn red" data-rm="${b.id}" style="padding:6px 14px;font-size:14px">Quitar</button></p></div>`).join('');
  $$('[data-save]').forEach(el => el.onclick = () => {
    const card = el.closest('.card'), b = DB.barbers.find(x => x.id === el.dataset.save);
    card.querySelectorAll('[data-f]').forEach(i => b[i.dataset.f] = i.value.trim());
    persist();
  });
  $$('[data-rm]').forEach(el => el.onclick = () => {
    if (DB.barbers.length > 1 && confirm('¿Quitar este barbero? Se borran también sus reservas.')) {
      DB.barbers = DB.barbers.filter(x => x.id !== el.dataset.rm); DB.bookings = DB.bookings.filter(x => x.barberId !== el.dataset.rm); persist();
    }
  });
}
$('#addb').onclick = () => { DB.barbers.push({ id: 'b' + Date.now(), name: 'Nuevo barbero', spec: 'Especialidad', bio: 'Info del barbero' }); persist(); };

/* Ajustes */
function drawSettings() {
  $('#s_alias').value = DB.settings.alias; $('#s_cbu').value = DB.settings.cbu; $('#s_tit').value = DB.settings.titular; $('#s_pin').value = DB.settings.pin;
}
$('#s_save').onclick = () => {
  DB.settings.alias = $('#s_alias').value.trim(); DB.settings.cbu = $('#s_cbu').value.trim();
  DB.settings.titular = $('#s_tit').value.trim(); DB.settings.pin = $('#s_pin').value.trim() || DB.settings.pin;
  save(DB); $('#s_ok').textContent = 'Guardado ✔';
};
$('#reset').onclick = () => { if (confirm('¿Borrar todas las reservas?')) { DB.bookings = []; persist(); } };

function drawAll() { drawBookings(); drawAvail(); drawBarbers(); drawSettings(); }
window.addEventListener('storage', e => { if (e.key === KEY) { DB = load(); if (!$('#app').hidden) drawAll(); } });
