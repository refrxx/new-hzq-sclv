import { safeEqual, makeSessionCookie, clearSessionCookie, isAdmin } from '../lib/admin-auth.js';

const env = process.env;
const H = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const json = (obj, status = 200, extra = {}) =>
    new Response(JSON.stringify(obj), { status, headers: { ...H, ...extra } });

// GET = cek sesi, POST = login, DELETE = logout
export async function GET(request) { return json({ ok: isAdmin(request, env) }); }

export async function POST(request) {
    if (!env.ADMIN_PASSWORD) return json({ error: 'ADMIN_PASSWORD belum diset' }, 500);
    let b; try { b = await request.json(); } catch (e) { return json({ error: 'Body tidak valid' }, 400); }
    // Redam brute force sederhana
    await new Promise(r => setTimeout(r, 400));
    if (!safeEqual(String(b.password || ''), env.ADMIN_PASSWORD)) return json({ error: 'Password salah' }, 401);
    return json({ ok: true }, 200, { 'Set-Cookie': makeSessionCookie(env) });
}

export async function DELETE() { return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie() }); }
