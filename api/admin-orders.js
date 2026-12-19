import { sheets, notifyTelegram } from '../lib/orders.js';
import { isAdmin } from '../lib/admin-auth.js';

const env = process.env;
const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
    status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
});

const STATUSES = ['PENDING', 'PAID', 'DIPROSES', 'DIKIRIM', 'SELESAI', 'DIBATALKAN', 'EXPIRED', 'Abandoned', 'CREATE_FAILED', 'AMOUNT_MISMATCH'];

// GET  /api/admin-orders?limit=300  -> daftar order (terbaru dulu)
export async function GET(request) {
    if (!isAdmin(request, env)) return json({ error: 'unauthorized' }, 401);
    const limit = Math.min(Number(new URL(request.url).searchParams.get('limit')) || 300, 1000);
    try {
        const r = await sheets(env, 'list', { limit });
        return json({ ok: true, orders: r.orders });
    } catch (e) {
        return json({ error: e.message }, 502);
    }
}

// POST { orderId, status?, resi?, adminNote? } -> ubah order
export async function POST(request) {
    if (!isAdmin(request, env)) return json({ error: 'unauthorized' }, 401);
    let b; try { b = await request.json(); } catch (e) { return json({ error: 'Body tidak valid' }, 400); }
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
