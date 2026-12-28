// The lock on the staging site: a password or a passkey, either one opens it.
//
// The password is short, and this code is public, so two things matter here:
//  • Wrong guesses are limited, per visitor and in total. The total limit can lock out the
//    password for a day; passkeys keep working when it does.
//  • The cookie is a random token looked up in the database. It must never be worked out
//    from the password, or someone could guess cookies without touching the limit.
const COOKIE = "stg_session";
const SESSION_DAYS = 7;
const CHALLENGE_MS = 5 * 60 * 1000;
const PER_VISITOR = { max: 5, ms: 15 * 60 * 1000 };
const IN_TOTAL = { max: 30, ms: 24 * 60 * 60 * 1000 };

const enc = new TextEncoder();
const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const sha256 = async (data) => new Uint8Array(await crypto.subtle.digest("SHA-256", typeof data === "string" ? enc.encode(data) : data));
const randomId = () => b64u(crypto.getRandomValues(new Uint8Array(32)));
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

async function load(env, key) {
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key=?").bind(key).first();
  try { return row ? JSON.parse(row.value) : null; } catch { return null; }
}
const save = (env, key, value) =>
  env.DB.prepare("INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value")
    .bind(key, JSON.stringify(value)).run();
const remove = (env, key) => env.DB.prepare("DELETE FROM settings WHERE key=?").bind(key).run();

// Count this attempt before checking the password, so guesses sent all at once still count.
async function tooManyTries(env, key, limit) {
  const now = Date.now();
  const row = await env.DB.prepare(
    "INSERT INTO settings (key,value) VALUES (?1, json_object('count',1,'since',?2)) " +
    "ON CONFLICT(key) DO UPDATE SET value = CASE WHEN json_extract(value,'$.since') < ?3 " +
    "THEN json_object('count',1,'since',?2) " +
    "ELSE json_set(value,'$.count',json_extract(value,'$.count')+1) END RETURNING value"
  ).bind(key, now, now - limit.ms).first();
  return JSON.parse(row.value).count > limit.max;
}

const sessionKey = async (token) => "stg_session:" + b64u(await sha256(token));
async function unlocked(env, request) {
  const m = (request.headers.get("Cookie") || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)`));
  if (!m) return false;
  const s = await load(env, await sessionKey(m[1]));
  return !!s && s.expires > Date.now();
}
async function newSessionCookie(env) {
  const token = randomId();
  await env.DB.prepare("DELETE FROM settings WHERE key LIKE 'stg_session:%' AND json_extract(value,'$.expires') < ?").bind(Date.now()).run();
  await save(env, await sessionKey(token), { expires: Date.now() + SESSION_DAYS * 86400000 });
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`;
}

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers } });

function page(inner, status = 200) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>KidVibers Staging</title><style>
body{font-family:system-ui,sans-serif;background:#000;color:#eee;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
main{background:#0e131d;border:1px solid #23364d;border-radius:18px;padding:34px 30px;width:300px;text-align:center}
h1{font-size:1.2rem;margin:8px 0}p{color:#b6c4d6;font-size:.88rem;line-height:1.5}
input,button,.b{display:block;width:100%;box-sizing:border-box;padding:12px;border-radius:10px;font:inherit;font-weight:700;margin:10px 0}
input{border:1px solid #23364d;background:#000;color:#fff}button{border:0;background:#177cba;color:#fff;cursor:pointer}
button.alt{background:none;border:1px solid #23364d;color:#e4eef6}a{color:#5fb4e6}#msg{color:#ff8a8a;min-height:1.2em}</style></head>
<body><main>${inner}</main><script>
const enc=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');
const dec=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const msg=t=>{document.getElementById('msg').textContent=t};
const post=async(p,b)=>{const r=await fetch(p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b||{})});const d=await r.json();if(!r.ok)throw new Error(d.error);return d};
const why=e=>e.name==='NotAllowedError'?'Passkey cancelled.':e.name==='InvalidStateError'?'This device already has a passkey here.':e.message;
async function usePasskey(){msg('');try{
  const o=await post('/__passkey/start');
  const c=await navigator.credentials.get({publicKey:{challenge:dec(o.challenge),userVerification:'required',allowCredentials:o.ids.map(id=>({type:'public-key',id:dec(id)}))}});
  await post('/__passkey/login',{id:enc(c.rawId),client:enc(c.response.clientDataJSON),auth:enc(c.response.authenticatorData),sig:enc(c.response.signature)});
  location.href='/';
}catch(e){msg(why(e))}}
async function addPasskey(){msg('');try{
  const o=await post('/__passkey/start');
  const c=await navigator.credentials.create({publicKey:{challenge:dec(o.challenge),rp:{name:'KidVibers Staging'},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'staging',displayName:'KidVibers Staging'},
    pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],excludeCredentials:o.ids.map(id=>({type:'public-key',id:dec(id)})),
    authenticatorSelection:{residentKey:'preferred',userVerification:'required'}}});
  await post('/__passkey/add',{id:enc(c.rawId),client:enc(c.response.clientDataJSON),key:enc(c.response.getPublicKey()),alg:c.response.getPublicKeyAlgorithm()});
  location.reload();
}catch(e){msg(why(e))}}
async function clearPasskeys(){if(!confirm('Remove every passkey for staging?'))return;try{await post('/__passkey/clear');location.reload()}catch(e){msg(why(e))}}
</script></body></html>`, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Frame-Options": "DENY" } });
}

async function lockPage(env, error = "", status = 200) {
  const keys = (await load(env, "stg_passkeys")) || [];
  return page(`<div style="font-size:2.6rem">🔒</div><h1>KidVibers Staging</h1><p>Private preview.</p>
<form method="POST" action="/__unlock"><input name="pw" type="password" autocomplete="current-password" aria-label="Password" placeholder="Password" autofocus><button>Unlock</button></form>
${keys.length ? '<button class="alt" onclick="usePasskey()">🔑 Use a passkey</button>' : ""}<p id="msg" role="alert">${error}</p>`, status);
}
async function passkeyPage(env) {
  const n = ((await load(env, "stg_passkeys")) || []).length;
  return page(`<div style="font-size:2.6rem">🔑</div><h1>Staging passkeys</h1>
<p>${n ? `${n} passkey${n === 1 ? "" : "s"} can open staging.` : "Add one to unlock staging with Face ID, Touch ID or your device PIN."}</p>
<button onclick="addPasskey()">Add a passkey on this device</button>
${n ? '<button class="alt" onclick="clearPasskeys()">Remove all passkeys</button>' : ""}<p id="msg" role="alert"></p><a href="/">Go to the site →</a>`);
}

// The browser's signed statement must be for this site and for a challenge we just issued.
async function checkClient(env, url, client, type) {
  const c = JSON.parse(new TextDecoder().decode(client));
  if (c.type !== type || c.origin !== url.origin) return false;
  const used = await env.DB.prepare("DELETE FROM settings WHERE key=? RETURNING value").bind("stg_challenge:" + c.challenge).first();
  return !!used && JSON.parse(used.value).expires > Date.now();
}
// WebAuthn sends ECDSA signatures as DER; WebCrypto wants the two 32-byte numbers joined.
function derToRaw(der) {
  const out = new Uint8Array(64);
  let at = 2;
  for (let i = 0; i < 2; i++) {
    const len = der[at + 1];
    let n = der.slice(at + 2, at + 2 + len);
    while (n.length > 32) n = n.slice(1);
    out.set(n, 32 * i + 32 - n.length);
    at += 2 + len;
  }
  return out;
}
const importKey = (key, alg) => crypto.subtle.importKey("spki", unb64u(key),
  alg === -7 ? { name: "ECDSA", namedCurve: "P-256" } : { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);

async function passkeyLogin(env, url, data) {
  const cred = ((await load(env, "stg_passkeys")) || []).find((k) => k.id === data.id);
  const client = unb64u(data.client), auth = unb64u(data.auth), sig = unb64u(data.sig);
  if (!cred || !(await checkClient(env, url, client, "webauthn.get"))) return false;
  // 0x05: the person was there AND proved it was them (face, finger or PIN).
  if (!same(auth.slice(0, 32), await sha256(url.hostname)) || (auth[32] & 0x05) !== 0x05) return false;
  const hash = await sha256(client);
  const signed = new Uint8Array(auth.length + hash.length);
  signed.set(auth); signed.set(hash, auth.length);
  const key = await importKey(cred.key, cred.alg);
  return cred.alg === -7
    ? crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, derToRaw(sig), signed)
    : crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sig, signed);
}

async function passkeyRoute(env, request, url, open) {
  if (url.pathname === "/__passkey" && request.method === "GET") return open ? passkeyPage(env) : lockPage(env);
  if (request.method !== "POST" || request.headers.get("Origin") !== url.origin) return json({ error: "Not allowed." }, 403);
  const data = await request.json().catch(() => ({}));
  const keys = (await load(env, "stg_passkeys")) || [];
  if (url.pathname === "/__passkey/start") {
    const challenge = randomId();
    await env.DB.prepare("DELETE FROM settings WHERE key LIKE 'stg_challenge:%' AND json_extract(value,'$.expires') < ?").bind(Date.now()).run();
    await save(env, "stg_challenge:" + challenge, { expires: Date.now() + CHALLENGE_MS });
    return json({ challenge, ids: keys.map((k) => k.id) });
  }
  if (url.pathname === "/__passkey/login") {
    const ok = await passkeyLogin(env, url, data).catch(() => false);
    return ok ? json({ ok: true }, 200, { "Set-Cookie": await newSessionCookie(env) }) : json({ error: "That passkey didn't work." }, 401);
  }
  // Adding and removing passkeys is only for someone already inside.
  if (!open) return json({ error: "Unlock staging first." }, 401);
  if (url.pathname === "/__passkey/add") {
    try {
      if (![-7, -257].includes(data.alg) || !(await checkClient(env, url, unb64u(data.client), "webauthn.create"))) throw 0;
      await importKey(data.key, data.alg);
    } catch { return json({ error: "Couldn't add that passkey. Try again." }, 400); }
    await save(env, "stg_passkeys", [...keys.filter((k) => k.id !== data.id), { id: String(data.id), key: data.key, alg: data.alg }]);
    return json({ ok: true });
  }
  if (url.pathname === "/__passkey/clear") { await remove(env, "stg_passkeys"); return json({ ok: true }); }
  return json({ error: "Not found." }, 404);
}

// Returns a response to show instead of the site, or null when the visitor is let in.
export async function stagingGate(env, request) {
  const url = new URL(request.url);
  if (url.pathname === "/__unlock" && request.method === "POST") {
    // No password set means nobody gets in with one, rather than a blank one working.
    if (!env.STAGING_PASS) return lockPage(env, "No staging password is set yet.", 503);
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (await tooManyTries(env, "stg_try:" + ip, PER_VISITOR)) return lockPage(env, "Too many tries. Wait 15 minutes, or use a passkey.", 429);
    if (await tooManyTries(env, "stg_try_all", IN_TOTAL)) return lockPage(env, "Too many tries today. Use a passkey, or try again tomorrow.", 429);
    const pw = String((await request.formData().catch(() => new FormData())).get("pw") || "");
    if (!same(await sha256(pw), await sha256(env.STAGING_PASS))) return lockPage(env, "Wrong password.", 401);
    // A right password gives its tries back, so normal use never adds up to a lockout.
    await remove(env, "stg_try:" + ip);
    await env.DB.prepare("UPDATE settings SET value=json_set(value,'$.count',max(0,json_extract(value,'$.count')-1)) WHERE key='stg_try_all'").run();
    const hasKey = ((await load(env, "stg_passkeys")) || []).length;
    return new Response(null, { status: 303, headers: { Location: hasKey ? "/" : "/__passkey", "Set-Cookie": await newSessionCookie(env) } });
  }
  const open = await unlocked(env, request);
  if (url.pathname === "/__passkey" || url.pathname.startsWith("/__passkey/")) return passkeyRoute(env, request, url, open);
  return open ? null : lockPage(env);
}
