import { sheets, notifyTelegram } from '../lib/orders.js';
import { safeEqual, makeSessionCookie, clearSessionCookie, isAdmin } from '../lib/admin-auth.js';

const env = process.env;
const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), {
    status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra }
});

const STATUSES = ['PENDING', 'PAID', 'DIPROSES', 'DIKIRIM', 'SELESAI', 'DIBATALKAN', 'EXPIRED', 'Abandoned', 'CREATE_FAILED', 'AMOUNT_MISMATCH'];

// Satu function untuk semua kebutuhan admin (limit 12 function di Vercel Hobby):
//   GET    /api/admin           -> daftar order (?check=1 = cek sesi saja)
//   POST   {action:'login'}     -> login
//   POST   {orderId, ...}       -> ubah order (status/resi/adminNote)
//   DELETE                      -> logout
export async function GET(request) {
    const url = new URL(request.url);
    if (url.searchParams.get('check')) return json({ ok: isAdmin(request, env) });
    if (!isAdmin(request, env)) return json({ error: 'unauthorized' }, 401);
    const limit = Math.min(Number(url.searchParams.get('limit')) || 300, 1000);
    try {
        const r = await sheets(env, 'list', { limit });
        return json({ ok: true, orders: r.orders });
    } catch (e) {
        return json({ error: e.message }, 502);
    }
}

export async function POST(request) {
    let b; try { b = await request.json(); } catch (e) { return json({ error: 'Body tidak valid' }, 400); }

    if (b.action === 'login') {
        if (!env.ADMIN_PASSWORD) return json({ error: 'ADMIN_PASSWORD belum diset' }, 500);
        await new Promise(r => setTimeout(r, 400)); // redam brute force sederhana
        if (!safeEqual(String(b.password || ''), env.ADMIN_PASSWORD)) return json({ error: 'Password salah' }, 401);
        return json({ ok: true }, 200, { 'Set-Cookie': makeSessionCookie(env) });
    }

    if (!isAdmin(request, env)) return json({ error: 'unauthorized' }, 401);
    if (!/^HQ-[A-Z0-9]{8,}$/.test(String(b.orderId || ''))) return json({ error: 'orderId tidak valid' }, 400);
    if (b.status !== undefined && !STATUSES.includes(b.status)) return json({ error: 'Status tidak valid' }, 400);
    const payload = { orderId: b.orderId };
    if (b.status !== undefined) payload.status = b.status;
    if (b.resi !== undefined) payload.resi = String(b.resi).trim().slice(0, 60);
    if (b.adminNote !== undefined) payload.adminNote = String(b.adminNote).slice(0, 500);
    try {
        await sheets(env, 'update', payload);
        if (payload.resi) await notifyTelegram(env, `📦 Resi diisi\nOrder: ${b.orderId}\nResi: ${payload.resi}`);
        return json({ ok: true });
    } catch (e) {
        return json({ error: e.message }, 502);
    }
}

export async function DELETE() { return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie() }); }
