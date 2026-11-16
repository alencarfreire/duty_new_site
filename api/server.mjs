import http from 'node:http';
import https from 'node:https';

const PORT = Number(process.env.PORT || '3000');
const BREVO_API_KEY = process.env.BREVO_API_KEY;
const LEAD_TO = process.env.LEAD_TO;
const LEAD_FROM = process.env.LEAD_FROM;
const MAX_BODY = 16 * 1024; // 16 KB
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 min
const RATE_LIMIT_MAX = 5;

const PATH = '/api/estimate';

const REQUIRED = ['name', 'email', 'company', 'property', 'service', 'location', 'details'];
const LIMITS = {
  name: 200,
  email: 254,
  company: 200,
  phone: 50,
  property: 200,
  service: 200,
  location: 200,
  details: 5000,
  _gotcha: 200,
};

const rateMap = new Map();

function isConfigured() {
  return Boolean(BREVO_API_KEY && LEAD_TO && LEAD_FROM);
}

function missingVars() {
  const missing = [];
  if (!BREVO_API_KEY) missing.push('BREVO_API_KEY');
  if (!LEAD_TO) missing.push('LEAD_TO');
  if (!LEAD_FROM) missing.push('LEAD_FROM');
  return missing;
}

function getClientIp(req) {
  const raw = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
  return raw.split(',')[0]?.trim() || 'unknown';
}

function truncateIp(ip) {
  if (!ip || ip === 'unknown') return 'unknown';
  // Mostrar apenas o primeiro octeto + último caractere (IPv4) ou primeiro bloco (IPv6)
  if (ip.includes(':')) {
    return ip.split(':')[0] + ':***';
  }
  const parts = ip.split('.');
  if (parts.length === 4) {
    return `${parts[0]}.***.***.${parts[3]}`;
  }
  return ip.slice(0, 4) + '***';
}

function isRateLimited(ip) {
  const now = Date.now();
  const key = ip;
  let record = rateMap.get(key);
  if (!record) {
    record = { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS };
    rateMap.set(key, record);
    return false;
  }
  if (now > record.resetAt) {
    record.count = 1;
    record.resetAt = now + RATE_LIMIT_WINDOW_MS;
    return false;
  }
  record.count += 1;
  return record.count > RATE_LIMIT_MAX;
}

function cleanupRateLimit() {
  const now = Date.now();
  for (const [key, record] of rateMap.entries()) {
    if (now > record.resetAt) rateMap.delete(key);
  }
}

setInterval(cleanupRateLimit, 60_000).unref();

function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(data),
  });
  res.end(data);
}

// No-JS fallback: the same form submits form-urlencoded when the script fails.
// Answering with raw JSON there would hand the visitor a wall of text.
function sendHtml(res, status, ok) {
  const title = ok ? 'Request sent' : 'Request not sent';
  const message = ok
    ? 'Your estimate request reached Duty Connections Corp. We will reply by email.'
    : 'Something went wrong while sending your request. Please try again in a moment.';
  const data = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} | Duty Connections Corp.</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#18212b;color:#f4f5f6;font:16px/1.6 system-ui,sans-serif}.box{max-width:34rem;padding:2rem;border:1px solid #3a4553;border-radius:4px}h1{margin:0 0 .75rem;font-size:1.5rem;color:#edc45d}p{margin:0 0 1.25rem}a{color:#edc45d}</style></head><body><main class="box"><h1>${title}</h1><p>${message}</p><a href="/estimate.html">Back to the estimate form</a></main></body></html>`;
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(data),
  });
  res.end(data);
}

function isPlausibleEmail(email) {
  if (typeof email !== 'string') return false;
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email.trim()) && email.trim().length <= LIMITS.email;
}

function validate(body) {
  const fields = [];
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, fields: ['body'] };
  }
  for (const key of Object.keys(body)) {
    if (!(key in LIMITS)) {
      fields.push(key);
    }
  }
  for (const key of REQUIRED) {
    const value = body[key];
    if (typeof value !== 'string' || value.trim().length === 0) {
      fields.push(key);
      continue;
    }
    if (value.length > LIMITS[key]) {
      fields.push(key);
    }
  }
  if (!isPlausibleEmail(body.email)) {
    if (!fields.includes('email')) fields.push('email');
  }
  for (const key of ['company', 'phone']) {
    const value = body[key];
    if (value !== undefined && value !== null) {
      if (typeof value !== 'string' || value.length > LIMITS[key]) {
        fields.push(key);
      }
    }
  }
  if (typeof body.details === 'string' && body.details.length > LIMITS.details) {
    if (!fields.includes('details')) fields.push('details');
  }
  return { ok: fields.length === 0, fields };
}

async function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let finished = false;
    const finish = (err, data) => {
      if (finished) return;
      finished = true;
      if (err) reject(err);
      else resolve(data);
    };
    req.on('data', (chunk) => {
      if (finished) return;
      total += chunk.length;
      if (total > MAX_BODY) {
        finish(new Error('too_large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      finish(null, Buffer.concat(chunks));
    });
    req.on('error', (err) => {
      finish(err);
    });
  });
}

function buildEmail(payload) {
  const name = (payload.name || '').trim();
  const email = (payload.email || '').trim();
  const company = (payload.company || '').trim() || '—';
  const phone = (payload.phone || '').trim() || '—';
  const property = (payload.property || '').trim();
  const service = (payload.service || '').trim();
  const location = (payload.location || '').trim();
  const details = (payload.details || '').trim();

  const text = [
    'New estimate request from dutyconnections.com',
    '==============================================',
    '',
    `Name: ${name}`,
    `Email: ${email}`,
    `Company: ${company}`,
    `Phone: ${phone}`,
    `Project type: ${property}`,
    `Service: ${service}`,
    `Location: ${location}`,
    '',
    'Details:',
    details,
    '',
    '—',
    'Sent from the estimate form on dutyconnections.com',
  ].join('\n');

  return {
    sender: { email: LEAD_FROM },
    to: [{ email: LEAD_TO }],
    replyTo: { email },
    subject: `New estimate request — ${location}`,
    textContent: text,
  };
}

function brevoSend(payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(buildEmail(payload));
    const req = https.request(
      {
        hostname: 'api.brevo.com',
        port: 443,
        path: '/v3/smtp/email',
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'api-key': BREVO_API_KEY,
          'content-length': Buffer.byteLength(body),
          accept: 'application/json',
        },
        signal: AbortSignal.timeout(8000),
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ ok: true, status: res.statusCode, brevoCode: null });
          } else {
            let brevoCode = null;
            try {
              const parsed = JSON.parse(raw);
              brevoCode = parsed.code || null;
            } catch {}
            reject({ ok: false, status: res.statusCode, brevoCode });
          }
        });
      }
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function handle(req, res) {
  const start = Date.now();
  const ip = getClientIp(req);
  const shortIp = truncateIp(ip);

  // req.url includes the query string; the route is the pathname only.
  const pathname = (req.url || '').split('?')[0];
  if (pathname !== PATH) {
    sendJson(res, 404, { ok: false, code: 'not_found' });
    return;
  }

  if (req.method === 'OPTIONS') {
    // Same-origin call through the nginx proxy: no CORS headers are needed, and
    // reflecting the caller's Origin would advertise the endpoint to any site.
    res.writeHead(204, { Allow: 'POST' });
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.writeHead(405, { Allow: 'POST', 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, code: 'method_not_allowed' }));
    return;
  }

  const contentType = req.headers['content-type'] || '';
  const isFormEncoded = contentType.includes('application/x-www-form-urlencoded');
  const isJson = contentType.includes('application/json');
  if (!isFormEncoded && !isJson) {
    sendJson(res, 400, { ok: false, code: 'bad_body' });
    return;
  }
  // No-JS path: the same form submits form-urlencoded, so answer with a page,
  // not raw JSON.
  const reply = (status, payload) => {
    if (isFormEncoded) sendHtml(res, status, status === 200);
    else sendJson(res, status, payload);
  };

  let raw;
  try {
    raw = await readBody(req);
  } catch (err) {
    if (err.message === 'too_large') {
      console.log(`[request] status=413 code=too_large ip=${shortIp} duration=${Date.now() - start}ms`);
      reply(413, { ok: false, code: 'too_large' });
    } else {
      console.log(`[request] status=400 code=bad_body ip=${shortIp} duration=${Date.now() - start}ms`);
      reply(400, { ok: false, code: 'bad_body' });
    }
    return;
  }

  let body;
  try {
    body = isFormEncoded
      ? Object.fromEntries(new URLSearchParams(raw.toString('utf8')))
      : JSON.parse(raw.toString('utf8'));
  } catch {
    console.log(`[request] status=400 code=bad_body ip=${shortIp} duration=${Date.now() - start}ms`);
    reply(400, { ok: false, code: 'bad_body' });
    return;
  }

  // Honeypot: preenchido => 200 ok sem enviar e sem logar como sucesso real
  const gotcha = body._gotcha;
  if (typeof gotcha === 'string' && gotcha.trim().length > 0) {
    reply(200, { ok: true });
    return;
  }

  if (!isConfigured()) {
    const missing = missingVars();
    console.log(`[request] status=503 code=unconfigured missing=${missing.join(',')} ip=${shortIp} duration=${Date.now() - start}ms`);
    reply(503, { ok: false, code: 'unconfigured' });
    return;
  }

  if (isRateLimited(ip)) {
    console.log(`[request] status=429 code=rate_limited ip=${shortIp} duration=${Date.now() - start}ms`);
    reply(429, { ok: false, code: 'rate_limited' });
    return;
  }

  const validation = validate(body);
  if (!validation.ok) {
    console.log(`[request] status=422 code=invalid fields=${validation.fields.join(',')} ip=${shortIp} duration=${Date.now() - start}ms`);
    reply(422, { ok: false, code: 'invalid', fields: validation.fields });
    return;
  }

  try {
    const result = await brevoSend(body);
    console.log(`[request] status=200 code=ok ip=${shortIp} duration=${Date.now() - start}ms brevo_status=${result.status}`);
    reply(200, { ok: true });
  } catch (err) {
    const status = err.status || 0;
    const brevoCode = err.brevoCode || 'unknown';
    console.log(`[request] status=502 code=provider ip=${shortIp} duration=${Date.now() - start}ms brevo_status=${status} brevo_code=${brevoCode}`);
    reply(502, { ok: false, code: 'provider' });
  }
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((err) => {
    console.error(`[unhandled] ${err.message}`);
    try {
      sendJson(res, 500, { ok: false, code: 'internal_error' });
    } catch {
      res.destroy();
    }
  });
});

function shutdown(signal) {
  console.log(`[server] received ${signal}, shutting down...`);
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[server] listening on 0.0.0.0:${PORT}`);
});
