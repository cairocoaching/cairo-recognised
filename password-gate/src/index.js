export default {
  async fetch(request, env, ctx) {
      const PASSWORD = env.SITE_PASSWORD;
          const COOKIE_NAME = "cairosays_auth";
              const COOKIE_VALUE = "granted-8f14e45fceea167a";
                  const UPSTREAM_HOST = "cairo-recognised.cairocoachingltd.workers.dev";
                  const url = new URL(request.url);
                  const cookieHeader = request.headers.get("Cookie") || "";
                  const isAuthed = cookieHeader.split(";").map(c => c.trim()).includes(COOKIE_NAME + "=" + COOKIE_VALUE);
                  if (url.pathname === "/__auth" && request.method === "POST") {
                  const form = await request.formData();
                  const submitted = form.get("password");
                  if (PASSWORD && submitted === PASSWORD) {
                  const headers = new Headers();
                  headers.append("Set-Cookie", COOKIE_NAME + "=" + COOKIE_VALUE + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000");
                  headers.set("Location", "/");
                  return new Response(null, { status: 302, headers });
                  }
                  return new Response(loginPage(true), { status: 401, headers: { "Content-Type": "text/html;charset=UTF-8" } });
                  }
                  if (!isAuthed) {
                  return new Response(loginPage(false), { status: 401, headers: { "Content-Type": "text/html;charset=UTF-8" } });
                  }
                  const upstream = new URL(request.url);
                  upstream.hostname = UPSTREAM_HOST;
                  const proxied = new Request(upstream.toString(), request);
                  return fetch(proxied);
                  }
                  };

                  function loginPage(failed) {
                  return '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Password required</title>' +
                  '<style>body{font-family:system-ui,sans-serif;background:#111;color:#eee;display:flex;align-items:center;justify-content:center;height:100vh;margin:0}' +
                  'form{background:#1c1c1c;padding:2rem;border-radius:12px;width:280px;box-shadow:0 4px 20px rgba(0,0,0,.4)}' +
                  'h1{font-size:1.1rem;margin:0 0 1rem}' +
                  'input[type=password]{width:100%;padding:.6rem;border-radius:6px;border:1px solid #333;background:#0c0c0c;color:#eee;margin-bottom:1rem;box-sizing:border-box}' +
                  'button{width:100%;padding:.6rem;border:none;border-radius:6px;background:#f38020;color:#fff;font-weight:600;cursor:pointer}' +
                  '.err{color:#ff8080;font-size:.85rem;margin:0 0 1rem}</style></head><body>' +
                  '<form method="POST" action="/__auth"><h1>This site is password protected</h1>' +
                  (failed ? '<p class="err">Incorrect password, try again.</p>' : '') +
'<input type="password" name="password" placeholder="Password" autofocus required>' +
'<button type="submit">Enter</button></form></body></html>';
}
