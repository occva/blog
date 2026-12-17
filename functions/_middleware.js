const COOKIE_NAME = "blog_session";
const FAILURE_KEY = "global-login-failures";
const MAX_FAILURES = 3;
const LOCK_SECONDS = 30 * 60;
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const textEncoder = new TextEncoder();

const noStoreHeaders = {
  "cache-control": "private, no-store",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
};

const base64UrlEncode = (bytes) => {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
};

const base64UrlDecode = (value) => {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const binary = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
};

const constantTimeEqual = (left, right) => {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
};

const hashPassword = async (password, salt) => {
  const passwordBytes = textEncoder.encode(password);
  const input = new Uint8Array(salt.length + passwordBytes.length);
  input.set(salt);
  input.set(passwordBytes, salt.length);
  return new Uint8Array(await crypto.subtle.digest("SHA-256", input));
};

const verifyPassword = async (password, verifier) => {
  const [algorithm, saltText, hashText] = verifier.split("$");
  if (algorithm !== "salted-sha256" || !saltText || !hashText) return false;

  try {
    const actual = await hashPassword(password, base64UrlDecode(saltText));
    return constantTimeEqual(actual, base64UrlDecode(hashText));
  } catch {
    return false;
  }
};

const sign = async (value, secret) => {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return base64UrlEncode(new Uint8Array(await crypto.subtle.sign("HMAC", key, textEncoder.encode(value))));
};

const createSession = async (secret) => {
  const payload = `v1.${Math.floor(Date.now() / 1000) + SESSION_SECONDS}`;
  return `${payload}.${await sign(payload, secret)}`;
};

const verifySession = async (token, secret) => {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const expiresAt = Number(parts[1]);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) return false;
  const expected = await sign(`${parts[0]}.${parts[1]}`, secret);
  return constantTimeEqual(textEncoder.encode(parts[2]), textEncoder.encode(expected));
};

const getCookie = (request, name) => {
  const cookies = request.headers.get("cookie") ?? "";
  for (const item of cookies.split(";")) {
    const [key, ...value] = item.trim().split("=");
    if (key === name) return value.join("=");
  }
  return "";
};


const safeNextPath = (value) =>
  typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : "/";

const loginPage = (nextPath, error = "") => new Response(`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>访问验证</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#f8f8f6;color:#202220;font-family:Manrope,"Segoe UI",sans-serif}.box{width:min(360px,100%);padding:28px;border:1px solid #dedfdb;border-radius:20px;background:#fff;box-shadow:0 16px 40px rgba(32,34,32,.06)}h1{margin:0 0 8px;font-size:1.35rem}p{margin:0 0 22px;color:#747874;font-size:.86rem;line-height:1.6}label{display:block;margin-bottom:8px;font-size:.78rem;font-weight:600}input{width:100%;padding:12px 13px;border:1px solid #cfd1cc;border-radius:10px;background:#fff;color:#202220;font:inherit;outline:none}input:focus{border-color:#5966c8;box-shadow:0 0 0 3px rgba(89,102,200,.12)}button{width:100%;margin-top:12px;padding:12px;border:0;border-radius:10px;background:#5966c8;color:#fff;font:inherit;font-weight:600;cursor:pointer}.error{margin:-8px 0 14px;color:#b42318;font-size:.78rem}
</style>
</head>
<body><main class="box"><h1>访问验证</h1><p>输入密码后继续访问。</p>${error ? `<div class="error" role="alert">${error}</div>` : ""}<form method="post" action="/__auth/login"><input type="hidden" name="next" value="${nextPath.replaceAll("&", "&amp;").replaceAll('"', "&quot;")}"><label for="password">密码</label><input id="password" name="password" type="password" autocomplete="current-password" required autofocus maxlength="128"><button type="submit">进入</button></form></main></body>
</html>`, {
  status: error ? 401 : 200,
  headers: { ...noStoreHeaders, "content-type": "text/html; charset=utf-8" },
});

const lockedResponse = () => new Response("Bad Gateway", {
  status: 502,
  headers: { ...noStoreHeaders, "content-type": "text/plain; charset=utf-8", "retry-after": String(LOCK_SECONDS) },
});

const readFailureState = async (state) => {
  const value = await state.get(FAILURE_KEY, "json");
  if (!value || typeof value !== "object") return { failures: 0, lockedUntil: 0 };
  return {
    failures: Number.isSafeInteger(value.failures) ? value.failures : 0,
    lockedUntil: Number.isSafeInteger(value.lockedUntil) ? value.lockedUntil : 0,
  };
};

const recordFailure = async (state) => {
  const current = await readFailureState(state);
  const failures = current.failures + 1;
  const lockedUntil = failures >= MAX_FAILURES ? Math.floor(Date.now() / 1000) + LOCK_SECONDS : 0;
  await state.put(FAILURE_KEY, JSON.stringify({ failures, lockedUntil }), { expirationTtl: LOCK_SECONDS });
  return lockedUntil > 0;
};

export async function onRequest(context) {
  const { request, env } = context;
  if (!env.AUTH_STATE || !env.AUTH_PASSWORD_VERIFIER || !env.AUTH_SESSION_SECRET) {
    return new Response("Authentication is not configured.", { status: 503, headers: noStoreHeaders });
  }

  let failureState;
  try {
    failureState = await readFailureState(env.AUTH_STATE);
  } catch {
    return new Response("Authentication state is unavailable.", { status: 503, headers: noStoreHeaders });
  }

  if (failureState.lockedUntil > Math.floor(Date.now() / 1000)) return lockedResponse();
  if (failureState.lockedUntil > 0) await env.AUTH_STATE.delete(FAILURE_KEY);

  const url = new URL(request.url);
  if (url.pathname === "/__auth/diagnostic") {
    return new Response("Not Found", { status: 404, headers: noStoreHeaders });
  }
  if (url.pathname === "/__auth/login" && request.method === "POST") {
    const form = await request.formData();
    const password = form.get("password");
    const nextPath = safeNextPath(form.get("next"));
    const valid = typeof password === "string" && password.length <= 128
      && await verifyPassword(password, env.AUTH_PASSWORD_VERIFIER);

    if (!valid) {
      if (await recordFailure(env.AUTH_STATE)) return lockedResponse();
      return loginPage(nextPath, "密码错误");
    }

    await env.AUTH_STATE.delete(FAILURE_KEY);
    const session = await createSession(env.AUTH_SESSION_SECRET);
    const secure = url.protocol === "https:" ? "; Secure" : "";
    return new Response(null, {
      status: 303,
      headers: {
        ...noStoreHeaders,
        location: nextPath,
        "set-cookie": `${COOKIE_NAME}=${session}; Path=/; HttpOnly${secure}; SameSite=Strict; Max-Age=${SESSION_SECONDS}`,
      },
    });
  }

  if (url.pathname === "/__auth/logout") {
    return new Response(null, {
      status: 303,
      headers: {
        ...noStoreHeaders,
        location: "/",
        "set-cookie": `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`,
      },
    });
  }

  if (await verifySession(getCookie(request, COOKIE_NAME), env.AUTH_SESSION_SECRET)) {
    const response = await context.next();
    const headers = new Headers(response.headers);
    headers.set("cache-control", "private, no-store");
    if (response.ok && /^\/posts\/[^/]+\.md$/.test(url.pathname)) {
      // Pages can serve the homepage for a missing static asset.
      if (headers.get("content-type")?.startsWith("text/html")) {
        return new Response("Not Found", { status: 404, headers: noStoreHeaders });
      }
      headers.set("content-type", "text/markdown; charset=utf-8");
    }
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }

  return loginPage(`${url.pathname}${url.search}`);
}
