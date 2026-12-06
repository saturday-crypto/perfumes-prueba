const state = { barber: null, date: null, time: null, method: null };
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
let DB = load();

/* ---- Navegación / efecto de secciones ----
   No se puede pasar deslizando: solo con los botones. Cada botón desbloquea la sección siguiente. */
const deck = $('#deck');
const sections = $$('section');
const ids = sections.map(s => s.id);
let maxStep = 0;      // hasta qué sección ya se desbloqueó
let current = 0;      // sección que se está viendo

function setActive(i) {
  current = i;
  sections.forEach((s, k) => { k === i ? s.removeAttribute('inert') : s.setAttribute('inert', ''); });
}
function go(i) {
  if (i < 0 || i > maxStep) return;
  setActive(i);
  deck.scrollTo({ top: sections[i].offsetTop, behavior: 'smooth' });
}
setActive(0);

const io = new IntersectionObserver(es => {
  es.forEach(e => {
    if (e.isIntersecting && e.intersectionRatio > .55) {
      e.target.classList.add('in');
      $$('.dots button').forEach(b => b.classList.toggle('on', b.dataset.go === e.target.id));
    } else if (!e.isIntersecting) {
      e.target.classList.remove('in'); // se re-dispara el efecto al volver
    }
  });
}, { root: deck, threshold: [0, .55] });
sections.forEach(s => io.observe(s));

/* Botones que avanzan (los únicos que desbloquean la siguiente sección) */
$$('[data-go]').forEach(b => b.addEventListener('click', ev => {
  ev.preventDefault();
  if (b.style.pointerEvents === 'none') return; // botón todavía deshabilitado
  const target = ids.indexOf(b.dataset.go);
  if (target > maxStep) {
    // solo avanza si es un botón "siguiente" habilitado (el de reservar o los #to3 / #to4)
    if (!b.classList.contains('btn')) return;
    maxStep = target;
  }
  go(target);
}));

/* Por las dudas: si algo mueve el deck sin pasar por los botones, vuelve a la sección actual */
deck.addEventListener('scroll', () => {
  const want = sections[current].offsetTop;
  if (Math.abs(deck.scrollTop - want) > 2) {
    clearTimeout(deck._t);
    deck._t = setTimeout(() => { if (Math.abs(deck.scrollTop - sections[current].offsetTop) > 2) deck.scrollTo({ top: sections[current].offsetTop }); }, 900);
  }
});
['wheel', 'touchmove'].forEach(t => deck.addEventListener(t, e => {
  if (e.target.closest('.daysrow')) return;          // la fila de días sí se desliza de costado
  if (e.target.closest('section').scrollHeight <= e.target.closest('section').clientHeight) e.preventDefault();
}, { passive: false }));

/* ---- Sección 2: barberos ---- */
function renderBarbers() {
  $('#barbers').innerHTML = DB.barbers.map(b => `
    <button class="barber ${state.barber === b.id ? 'sel' : ''}" data-id="${b.id}">
      <div class="ph">${b.photo ? `<img src="${b.photo}" alt="${b.name}">` : 'foto'}</div>
      <h3>${esc(b.name)}</h3><div class="spec">${esc(b.spec)}</div><p>${esc(b.bio)}</p>
    </button>`).join('');
  $$('.barber').forEach(el => el.addEventListener('click', () => {
    state.barber = el.dataset.id; state.date = null; state.time = null;
    renderBarbers(); renderDays(); renderHours(); renderSummary();
    const a = $('#to3'); a.style.pointerEvents = 'auto'; a.style.opacity = 1;
  }));
}
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

/* ---- Sección 3: días y horas ---- */
function renderDays() {
  const box = $('#days');
  if (!state.barber) { box.innerHTML = ''; $('#hours').innerHTML = ''; return; }
  const b = DB.barbers.find(x => x.id === state.barber);
  $('#s3who').textContent = 'Turnos de ' + b.name + '. Elegí el día que quieras venir.';
  box.innerHTML = nextDays().map(d => {
    const ds = ymd(d);
    const free = HOURS.some(h => slotState(DB, state.barber, ds, h) === 'open');
    return `<button class="day ${state.date === ds ? 'sel' : ''}" data-d="${ds}" ${free ? '' : 'disabled'}>
      <small>${DOW[d.getDay()]}</small><b>${d.getDate()}</b><small>${MONTHS[d.getMonth()]}</small></button>`;
  }).join('');
  $$('.day').forEach(el => el.addEventListener('click', () => {
    state.date = el.dataset.d; state.time = null; renderDays(); renderHours(); renderSummary();
  }));
}
function renderHours() {
  const box = $('#hours'), hint = $('#s3hint');
  if (!state.barber || !state.date) { box.innerHTML = ''; hint.textContent = state.barber ? 'Elegí un día para ver los horarios.' : ''; setTo4(); return; }
  box.innerHTML = HOURS.map(h => {
    const st = slotState(DB, state.barber, state.date, h);
    if (st === 'booked') return `<button class="hour booked" disabled>${h}<br>Reservado</button>`;
    if (st !== 'open') return `<button class="hour" disabled>${h}</button>`;
    return `<button class="hour ${state.time === h ? 'sel' : ''}" data-h="${h}">${h}</button>`;
  }).join('');
  hint.textContent = 'Los horarios tachados o en rojo no están disponibles.';
  $$('.hour[data-h]').forEach(el => el.addEventListener('click', () => {
    state.time = el.dataset.h; renderHours(); renderSummary();
  }));
  setTo4();
}
function setTo4() {
  const a = $('#to4'), ok = state.barber && state.date && state.time;
  a.style.pointerEvents = ok ? 'auto' : 'none'; a.style.opacity = ok ? 1 : .35;
}

/* ---- Sección 4: pago ---- */
function fmtDate(ds) { const d = new Date(ds + 'T00:00:00'); return DOW[d.getDay()] + ' ' + d.getDate() + ' de ' + MONTHS[d.getMonth()]; }
function renderSummary() {
  const s = $('#sum'), pd = $('#paydata');
  if (!(state.barber && state.date && state.time)) { s.textContent = 'Todavía no elegiste barbero, día y hora.'; pd.innerHTML = ''; return; }
  const b = DB.barbers.find(x => x.id === state.barber);
  s.innerHTML = `<span class="sumline"><b>Barbero:</b> ${esc(b.name)}</span><br><span class="sumline"><b>Día:</b> ${fmtDate(state.date)}</span><br><span class="sumline"><b>Hora:</b> ${state.time}</span>`;
  const st = DB.settings;
  if (state.method === 'transferencia')
    pd.innerHTML = `<p style="margin-top:12px"><b>Datos para transferir</b><br>Alias: ${esc(st.alias)}<br>CBU: ${esc(st.cbu)}<br>Titular: ${esc(st.titular)}<br>Al confirmar te damos un código: ponelo en el concepto de la transferencia.</p>`;
  else if (state.method === 'efectivo')
    pd.innerHTML = `<p style="margin-top:12px">Pagás en el local el día del turno. Mostrá tu código al llegar.</p>`;
  else pd.innerHTML = '';
}
$$('.method').forEach(b => b.addEventListener('click', () => {
  state.method = b.dataset.m; $$('.method').forEach(x => x.classList.toggle('sel', x === b)); renderSummary();
}));
$('#confirm').addEventListener('click', () => {
  const err = $('#err'); err.textContent = '';
  DB = load(); // releo por si el barbero cambió algo
  const name = $('#nm').value.trim(), surname = $('#ap').value.trim();
  if (!(state.barber && state.date && state.time)) return err.textContent = 'Elegí barbero, día y hora primero.';
  if (!state.method) return err.textContent = 'Elegí efectivo o transferencia.';
  if (name.length < 2 || surname.length < 2) return err.textContent = 'Poné tu nombre y apellido.';
  if (slotState(DB, state.barber, state.date, state.time) !== 'open') {
    state.time = null; renderHours(); renderSummary();
    return err.textContent = 'Ese horario se acaba de ocupar. Elegí otro.';
  }
  const code = makeCode(DB, name, surname);
  DB.bookings.push({ code, barberId: state.barber, date: state.date, time: state.time, name, surname, method: state.method, paid: false, createdAt: Date.now() });
  save(DB);
  const b = DB.barbers.find(x => x.id === state.barber);
  $('#side').innerHTML = `<span class="ok-badge">RESERVADO</span><h3>¡Listo, ${esc(name)}!</h3>
    <p>${esc(b.name)} · ${fmtDate(state.date)} · ${state.time}</p>
    <p>Tu código de reserva:</p><div class="code">${code}</div>
    <p>${state.method === 'transferencia'
      ? `Transferí a <b>${esc(DB.settings.alias)}</b> y poné este código en el concepto.`
      : 'Pagás en el local. Mostrá este código al llegar.'}</p>
    <p>Sacale captura a este código.</p>`;
  state.time = null; state.date = null;
});

/* ---- Sincronizar si el barbero cambia algo en otra pestaña ---- */
function refresh() { DB = load(); renderBarbers(); renderDays(); renderHours(); renderSummary(); }
window.addEventListener('storage', e => { if (e.key === KEY) refresh(); });
window.addEventListener('focus', refresh);
renderBarbers(); renderDays(); renderHours();
