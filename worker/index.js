// CAIRO Says worker: serves the static site (assets run first) and
// handles POST /api/send, emailing form submissions through
// Cloudflare Email Routing from says@cairocoaching.com.
import { EmailMessage } from 'cloudflare:email';

const MAX_FIELD = 4000;
const MAX_FIELDS = 20;

function allowedOrigin(origin, host) {
  if (!origin) return true; // same-origin form posts from some browsers omit it
  try {
    const h = new URL(origin).hostname;
    return h === host || h.endsWith('.cairocoachingltd.workers.dev') || /(^|\.)cairo(coaching|says)\.(com|co\.uk|uk)$/.test(h) || h === 'localhost' || h === '127.0.0.1';
  } catch { return false; }
}

const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const encodeHeader = s => /^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + b64(s) + '?=';
const clean = s => String(s ?? '').replace(/[\r\n]+/g, ' ').trim();
const wrap = s => s.replace(/.{1,76}/g, '$&\r\n');

function buildMime({ from, to, replyTo, subject, text }) {
  const id = crypto.randomUUID() + '@cairocoaching.com';
  const headers = [
    'From: ' + encodeHeader('CAIRO Says') + ' <' + from + '>',
    'To: <' + to + '>',
    replyTo ? 'Reply-To: <' + replyTo + '>' : null,
    'Subject: ' + encodeHeader(subject),
    'Date: ' + new Date().toUTCString(),
    'Message-ID: <' + id + '>',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
  ].filter(Boolean);
  return headers.join('\r\n') + '\r\n\r\n' + wrap(b64(text));
}

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export async function handleSend(request, env) {
  const url = new URL(request.url);
  if (!allowedOrigin(request.headers.get('Origin'), url.hostname)) return json({ ok: false, error: 'origin' }, 403);

  let data;
  const type = request.headers.get('Content-Type') || '';
  try {
    if (type.includes('application/json')) data = await request.json();
    else data = Object.fromEntries((await request.formData()).entries());
  } catch { return json({ ok: false, error: 'bad request' }, 400); }
  if (!data || typeof data !== 'object') return json({ ok: false, error: 'bad request' }, 400);

  if (data._gotcha) return json({ ok: true }); // bots fill the hidden field; pretend it worked

  const entries = Object.entries(data).filter(([k, v]) => k !== '_gotcha' && k !== '_subject' && typeof v === 'string' && v.trim());
  if (!entries.length || entries.length > MAX_FIELDS) return json({ ok: false, error: 'empty' }, 400);
  if (entries.some(([k, v]) => k.length > 60 || v.length > MAX_FIELD)) return json({ ok: false, error: 'too long' }, 413);

  const subject = clean(data._subject || 'CAIRO Says: website message').slice(0, 150);
  const email = clean(data.email || data.Email || '');
  const replyTo = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ? email : '';
  const text = entries.map(([k, v]) => k + ':\n' + v.trim()).join('\n\n') +
    '\n\n--\nSent from the CAIRO Says website (' + url.hostname + ') at ' + new Date().toISOString();

  const from = env.MAIL_FROM || 'says@cairocoaching.com';
  const to = env.MAIL_TO || 'cairocoachingltd@gmail.com';
  try {
    await env.SAYS_MAIL.send(new EmailMessage(from, to, buildMime({ from, to, replyTo, subject, text })));
  } catch (e) {
    console.error('send failed', e && e.message);
    return json({ ok: false, error: 'send failed' }, 502);
  }
  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/send') {
      if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
      return handleSend(request, env);
    }
    return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });
  }
};
