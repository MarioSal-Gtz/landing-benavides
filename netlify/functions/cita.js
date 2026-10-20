// Backend de citas para Dr. Carlos Benavides (Netlify Function, sin dependencias).
// GET  /.netlify/functions/cita?start=YYYY-MM-DD&end=YYYY-MM-DD  -> { "YYYY-MM-DD": ["10:00", ...], ... }
// POST /.netlify/functions/cita  { date, time, name, phone, reason, nota } -> crea evento en Google Calendar
//
// Env vars necesarias en Netlify:
//   GOOGLE_CLIENT_EMAIL  -> email de la service account (xxx@proj.iam.gserviceaccount.com)
//   GOOGLE_PRIVATE_KEY   -> private_key del JSON de la service account (con \n o saltos reales)
//   CALENDAR_ID          -> correo del calendario (ej. cb192402@gmail.com) compartido con la service account
//
// Jalisco no usa horario de verano: offset fijo -06:00 (America/Mexico_City).

const crypto = require('crypto');

const TZ  = 'America/Mexico_City';
const OFF = '-06:00';
const DUR_MIN = 30; // duración de la cita
// Disponibilidad: Lun–Jue 10–12 (cada 30 min), Vie cada 2 h
const RULES = {
  1: ['10:00','10:30','11:00','11:30'],
  2: ['10:00','10:30','11:00','11:30'],
  3: ['10:00','10:30','11:00','11:30'],
  4: ['10:00','10:30','11:00','11:30'],
  5: ['09:00','11:00','13:00','15:00','17:00'],
};

const JSON_HEADERS = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' };

function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/=+$/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function getAccessToken() {
  const email = process.env.GOOGLE_CLIENT_EMAIL;
  let key = process.env.GOOGLE_PRIVATE_KEY || '';
  key = key.replace(/\\n/g, '\n'); // Netlify suele guardar \n literales
  if (!email || !key) throw new Error('Faltan GOOGLE_CLIENT_EMAIL / GOOGLE_PRIVATE_KEY');

  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({
    iss: email,
    scope: 'https://www.googleapis.com/auth/calendar',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now, exp: now + 3600,
  }));
  const signingInput = header + '.' + claim;
  const signature = b64url(crypto.createSign('RSA-SHA256').update(signingInput).sign(key));
  const jwt = signingInput + '.' + signature;

  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }),
  });
  const data = await resp.json();
  if (!data.access_token) throw new Error('Token error: ' + JSON.stringify(data));
  return data.access_token;
}

function pad(n) { return (n < 10 ? '0' : '') + n; }
function addMinutesISO(dateStr, timeStr, mins) {
  const [h, m] = timeStr.split(':').map(Number);
  const d = new Date(`${dateStr}T${pad(h)}:${pad(m)}:00${OFF}`);
  const e = new Date(d.getTime() + mins * 60000);
  // devolver "YYYY-MM-DDThh:mm:00-06:00" en hora local MX
  const loc = new Date(e.getTime() - 6 * 3600000); // a componentes "UTC" que representan hora MX
  return `${loc.getUTCFullYear()}-${pad(loc.getUTCMonth() + 1)}-${pad(loc.getUTCDate())}T${pad(loc.getUTCHours())}:${pad(loc.getUTCMinutes())}:00${OFF}`;
}
function slotStartISO(dateStr, timeStr) { return `${dateStr}T${timeStr}:00${OFF}`; }
function dowOf(dateStr) { return new Date(`${dateStr}T12:00:00${OFF}`).getUTCDay(); }
function eachDate(start, end) {
  const out = [];
  let d = new Date(`${start}T12:00:00${OFF}`);
  const last = new Date(`${end}T12:00:00${OFF}`);
  while (d <= last) {
    out.push(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`);
    d = new Date(d.getTime() + 86400000);
  }
  return out;
}

async function getBusy(token, calId, timeMin, timeMax) {
  const resp = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ timeMin, timeMax, timeZone: TZ, items: [{ id: calId }] }),
  });
  const data = await resp.json();
  const cal = data.calendars && data.calendars[calId];
  if (!cal) throw new Error('freeBusy: ' + JSON.stringify(data));
  return (cal.busy || []).map(b => [new Date(b.start).getTime(), new Date(b.end).getTime()]);
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: JSON_HEADERS, body: '' };
  const calId = process.env.CALENDAR_ID;
  try {
    const token = await getAccessToken();
    if (!calId) throw new Error('Falta CALENDAR_ID');

    if (event.httpMethod === 'GET') {
      const q = event.queryStringParameters || {};
      const start = q.start, end = q.end || q.start;
      if (!start) return { statusCode: 400, headers: JSON_HEADERS, body: JSON.stringify({ error: 'falta start' }) };
      const timeMin = `${start}T00:00:00${OFF}`;
      const timeMax = `${end}T23:59:59${OFF}`;
      const busy = await getBusy(token, calId, timeMin, timeMax);
      const now = Date.now();
      const result = {};
      for (const date of eachDate(start, end)) {
        const slots = RULES[dowOf(date)] || [];
        const free = [];
        for (const s of slots) {
          const st = new Date(slotStartISO(date, s)).getTime();
          const en = st + DUR_MIN * 60000;
          if (st <= now) continue; // ya pasó
          const overlap = busy.some(([bs, be]) => st < be && en > bs);
          if (!overlap) free.push(s);
        }
        result[date] = free;
      }
      return { statusCode: 200, headers: JSON_HEADERS, body: JSON.stringify(result) };
    }

    if (event.httpMethod === 'POST') {
      const body = JSON.parse(event.body || '{}');
      const { date, time, name, phone, reason, nota } = body;
      if (!date || !time || !name || !phone) {
        return { statusCode: 400, headers: JSON_HEADERS, body: JSON.stringify({ error: 'faltan datos' }) };
      }
      // validar que el slot siga libre
      const startISO = slotStartISO(date, time);
      const endISO = addMinutesISO(date, time, DUR_MIN);
      const st = new Date(startISO).getTime(), en = new Date(endISO).getTime();
      const busy = await getBusy(token, calId, startISO, endISO);
      if (busy.some(([bs, be]) => st < be && en > bs)) {
        return { statusCode: 409, headers: JSON_HEADERS, body: JSON.stringify({ error: 'ocupado' }) };
      }
      const ev = {
        summary: `Cita dental — ${name}`,
        description: `Tel: ${phone}\nMotivo: ${reason || 'No especificado'}${nota ? '\nNota: ' + nota : ''}\n\nAgendada desde drbenavides.netlify.app`,
        start: { dateTime: startISO, timeZone: TZ },
        end: { dateTime: endISO, timeZone: TZ },
      };
      const resp = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events`, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(ev),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error('insert: ' + JSON.stringify(data));
      return { statusCode: 200, headers: JSON_HEADERS, body: JSON.stringify({ ok: true, id: data.id }) };
    }

    return { statusCode: 405, headers: JSON_HEADERS, body: JSON.stringify({ error: 'método no permitido' }) };
  } catch (e) {
    return { statusCode: 500, headers: JSON_HEADERS, body: JSON.stringify({ error: String(e.message || e) }) };
  }
};
