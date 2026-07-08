// Cloudflare Worker - serwer sync dla Błędy Kurierów
// Deploy: Edit Code → wklej → Deploy
// PWA hostuj osobno na Cloudflare Pages (sync API jest tutaj)

export default {
  async fetch(request, env, ctx) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Max-Age': '86400',
    };
    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const url = new URL(request.url);
    const path = url.pathname;

    // ====== SYNC API ======
    const TOKEN = (env && env.AUTH_TOKEN) || 'GlsTransport2026-Sync';
    const authHeader = request.headers.get('Authorization') || '';
    const got =
      request.headers.get('X-Auth-Token') ||
      authHeader.replace(/^Bearer\s+/i, '') ||
      url.searchParams.get('t');

    if (got !== TOKEN) {
      return json({
        error: 'Unauthorized',
        token_oczekiwany: TOKEN,
        token_otrzymany: got ? '***' : '(brak)',
      }, 401);
    }

    // ====== WYSYŁKA E-MAIL (Resend) ======
    // Ustaw w Settings → Variables: RESEND_API_KEY oraz EMAIL_FROM (np. "Błędy Kurierów <noreply@twojadomena.pl>")
    // W aplikacji: URL endpointu e-mail = https://TWOJ-WORKER.workers.dev/send-email?t=GlsTransport2026-Sync
    if (path === '/send-email' && (request.method === 'POST' || request.method === 'PUT')) {
      if (!env || !env.RESEND_API_KEY) {
        return json({ error: 'Brak RESEND_API_KEY. Ustaw w Settings → Variables and Secrets.' }, 500);
      }
      let payload;
      try { payload = await request.json(); } catch (e) { return json({ error: 'Invalid JSON' }, 400); }
      const to = payload.to;
      if (!to) return json({ error: 'Brak adresata (to)' }, 400);
      const from = (env && env.EMAIL_FROM) || 'Błędy Kurierów <onboarding@resend.dev>';
      const subject = payload.subject || 'Powiadomienie – Błędy Kurierów';
      const text = payload.body || '';
      const html = `<div style="font-family:Inter,Arial,sans-serif;color:#0f172a">
        <h2 style="color:#2563eb;margin:0 0 8px">${subject}</h2>
        <p style="white-space:pre-line;font-size:14px;line-height:1.5">${text}</p>
        <hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0"/>
        <p style="font-size:12px;color:#64748b">Wiadomość automatyczna z systemu „Błędy Kurierów" — GLS Wrocław / PP Prusice.</p>
      </div>`;
      try {
        const r = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { 'Authorization': 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from, to: [to], subject, text, html }),
        });
        const data = await r.json().catch(() => ({}));
        return json({ ok: r.ok, status: r.status, id: data.id || null, error: r.ok ? null : (data.message || 'Resend error') }, r.ok ? 200 : 502);
      } catch (err) {
        return json({ error: 'Email send failed', message: err.message || String(err) }, 502);
      }
    }

    if (!env || !env.SYNC_KV) {
      return json({ error: 'KV not configured. Settings → Bindings → SYNC_KV' }, 500);
    }

    const filename = path.slice(1);

    try {
      // Status - lista plików
      if (!filename) {
        const list = await env.SYNC_KV.list();
        return json({
          status: 'ok',
          service: 'Courier Sync',
          files: list.keys.map(k => k.name),
          timestamp: new Date().toISOString(),
        });
      }

      // Walidacja nazwy pliku
      if (!/^[a-zA-Z0-9._-]+$/.test(filename)) return json({ error: 'Bad filename' }, 400);

      // ====== GET - odczytaj ======
      if (request.method === 'GET') {
        const data = await env.SYNC_KV.get(filename);
        if (!data) return json({ error: 'Not found', file: filename }, 404);
        return new Response(data, { headers: { ...cors, 'Content-Type': 'application/json' }});
      }

      // ====== PUT/POST - zapisz ======
      if (request.method === 'PUT' || request.method === 'POST') {
        const body = await request.text();
        const sizeBytes = body.length;

        // Sprawdź rozmiar (KV ma limit 25 MB)
        if (sizeBytes > 25 * 1024 * 1024) {
          return json({
            error: 'Data too large for KV',
            size_mb: (sizeBytes / 1024 / 1024).toFixed(2),
            limit_mb: 25,
          }, 413);
        }

        // Sprawdź czy to JSON
        if (sizeBytes > 0 && !body.startsWith('{') && !body.startsWith('[')) {
          return json({
            error: 'Invalid JSON format',
            hint: 'Body must start with { or [',
            size: sizeBytes,
          }, 400);
        }

        try {
          await env.SYNC_KV.put(filename, body);
        } catch (kvErr) {
          return json({
            error: 'KV.put failed',
            message: kvErr.message || String(kvErr),
            size_bytes: sizeBytes,
            size_mb: (sizeBytes / 1024 / 1024).toFixed(2),
          }, 500);
        }

        return json({
          ok: true,
          file: filename,
          size: sizeBytes,
          savedAt: new Date().toISOString(),
        });
      }

      // ====== DELETE - usuń ======
      if (request.method === 'DELETE') {
        await env.SYNC_KV.delete(filename);
        return json({ ok: true, file: filename });
      }

      return json({ error: 'Method not allowed', method: request.method }, 405);
    } catch (err) {
      return json({
        error: 'Worker exception',
        message: err.message || String(err),
        stack: err.stack ? err.stack.split('\n').slice(0, 5).join('\n') : '',
      }, 500);
    }
  },
};