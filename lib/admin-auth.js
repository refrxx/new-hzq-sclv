// Auth admin sederhana: password (env ADMIN_PASSWORD) -> cookie bertanda tangan HMAC.
import { createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = 'hq_admin';
const TTL = 60 * 60 * 24 * 7; // 7 hari

const secret = env => env.ADMIN_SESSION_SECRET || env.ADMIN_PASSWORD || '';
const sig = (env, payload) => createHmac('sha256', secret(env)).update(payload).digest('base64url');

export function safeEqual(a, b) {
    const x = Buffer.from(String(a)), y = Buffer.from(String(b));
    return x.length === y.length && timingSafeEqual(x, y);
}

export function makeSessionCookie(env) {
    const exp = Math.floor(Date.now() / 1000) + TTL;
    const payload = String(exp);
    return `${COOKIE}=${payload}.${sig(env, payload)}; Path=/; Max-Age=${TTL}; HttpOnly; Secure; SameSite=Strict`;
}

export function clearSessionCookie() {
    return `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}

export function isAdmin(request, env) {
    if (!secret(env)) return false;
    const m = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
    if (!m) return false;
    const [exp, s] = m[1].split('.');
    if (!exp || !s || Number(exp) < Date.now() / 1000) return false;
    return safeEqual(s, sig(env, exp));
}
