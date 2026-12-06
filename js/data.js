/* Datos compartidos entre la página y el panel del barbero.
   OJO: usa localStorage, o sea que solo se comparte en el MISMO navegador/dispositivo.
   Para que el barbero lo vea desde su celu hay que conectar un servidor (ver nota en la entrega). */
const KEY = 'barberia_random_v1';
const HOURS = ['10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00','20:00'];
const DAYS_AHEAD = 14;

const DEFAULTS = {
  settings: { pin: 'random1234', alias: 'tu.alias.mp', cbu: '0000000000000000000000', titular: 'Nombre del titular', whatsapp: '' },
  barbers: [
    { id: 'b1', name: 'Barbero 1', spec: 'Fade & degradé', bio: 'Cambiá acá su info: años de experiencia, estilo, lo que mejor hace.' },
    { id: 'b2', name: 'Barbero 2', spec: 'Barba & perfilado', bio: 'Cambiá acá su info: años de experiencia, estilo, lo que mejor hace.' },
    { id: 'b3', name: 'Barbero 3', spec: 'Cortes clásicos', bio: 'Cambiá acá su info: años de experiencia, estilo, lo que mejor hace.' }
  ],
  closed: {},     // { barberId: { 'YYYY-MM-DD': { 'HH:MM': true } }  -> horas que el barbero cerró
  closedDays: {}, // { barberId: { 'YYYY-MM-DD': true } } -> días completos cerrados
  bookings: []    // { code, barberId, date, time, name, surname, method, paid, createdAt }
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULTS);
    const d = JSON.parse(raw);
    return Object.assign(structuredClone(DEFAULTS), d, { settings: Object.assign({}, DEFAULTS.settings, d.settings) });
  } catch (e) { return structuredClone(DEFAULTS); }
}
function save(d) { localStorage.setItem(KEY, JSON.stringify(d)); }

function ymd(date) {
  const p = n => String(n).padStart(2, '0');
  return date.getFullYear() + '-' + p(date.getMonth() + 1) + '-' + p(date.getDate());
}
function nextDays(n = DAYS_AHEAD) {
  const out = [], base = new Date(); base.setHours(0, 0, 0, 0);
  for (let i = 0; i < n; i++) { const d = new Date(base); d.setDate(base.getDate() + i); out.push(d); }
  return out;
}
const DOW = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
const MONTHS = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];

/* Estado de una hora: 'open' | 'booked' | 'closed' | 'past' */
function slotState(d, barberId, dateStr, hour) {
  if (d.bookings.some(b => b.barberId === barberId && b.date === dateStr && b.time === hour)) return 'booked';
  const date = new Date(dateStr + 'T00:00:00');
  const isSunday = date.getDay() === 0;
  const dayClosed = (d.closedDays[barberId] || {})[dateStr];
  const hourClosed = ((d.closed[barberId] || {})[dateStr] || {})[hour];
  // por defecto: domingo cerrado salvo que el barbero lo abra (closedDays[...] === false)
  if (dayClosed === true) return 'closed';
  if (isSunday && dayClosed !== false) return 'closed';
  if (hourClosed) return 'closed';
  const now = new Date();
  if (dateStr === ymd(now)) {
    const [h] = hour.split(':').map(Number);
    if (h <= now.getHours()) return 'past';
  }
  return 'open';
}

function makeCode(d, name, surname) {
  const clean = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z]/g, '').toUpperCase();
  const base = clean(name) + '-' + clean(surname);
  const used = new Set(d.bookings.map(b => b.code));
  let code;
  do { code = base + '-' + String(Math.floor(1000 + Math.random() * 9000)); } while (used.has(code));
  return code;
}
