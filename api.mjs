const json = (value, status = 200, extra = {}) => Response.json(value, { status, headers: { 'Cache-Control': 'no-store', ...extra } });
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const hex = bytes => Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join('');

async function password(value, salt) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(value), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: encoder.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256));
}

const codeFor = id => id.replaceAll('-', '').slice(0, 8).toUpperCase();
const deadline = (data, starts) => {
  const value = data.registrationCloses ? new Date(data.registrationCloses) : starts;
  if (!Number.isFinite(+value) || +value > +starts) fail('Batas pendaftaran harus sebelum atau sama dengan jadwal pertandingan.');
  return value.toISOString();
};
const code = event => event.invite_code || codeFor(event.id);
const withPlayers = ({ teammates, name, role, ...rest }) => ({
  ...rest,
  name,
  role,
  players: [{ name, role }, ...JSON.parse(teammates || '[]')],
});

export async function api(req, db, bucket) {
  try {
    const url = new URL(req.url);
    const path = url.pathname.slice(5).split('/').filter(Boolean);
    const method = req.method;
    if (!['GET', 'POST', 'PUT', 'DELETE'].includes(method)) return json({}, 405);
    if (method !== 'GET' && req.headers.get('origin') && req.headers.get('origin') !== url.origin) return json({}, 403);

    const q = (sql, ...args) => db.prepare(sql).bind(...args);
    const token = (req.headers.get('cookie') || '').match(/(?:^|; )mb=([a-f0-9-]+)/)?.[1] || '';
    const owner = (await q('SELECT email FROM sessions WHERE token=? AND expires>?', token, Date.now()).first())?.email;
    const need = () => owner || fail('Masuk sebagai pembuat acara.', 401);
    const body = async () => {
      if (!req.headers.get('content-type')?.startsWith('application/json')) fail('Format permintaan tidak valid.', 415);
      return req.json();
    };
    const field = (data, key, max = 100) => {
      const value = data[key];
      if (typeof value !== 'string' || !value.trim() || value.length > max) fail('Periksa kolom isian.');
      return value.trim();
    };
    const inviteCode = (data, fallback) => {
      const value = typeof data.inviteCode === 'string' && data.inviteCode.trim() ? data.inviteCode.trim().toUpperCase() : fallback;
      if (!/^[A-Z0-9-]{4,20}$/.test(value)) fail('Kode undangan memakai 4–20 huruf, angka, atau tanda hubung.');
      return value;
    };
    const eventType = data => {
      const value = data.eventType;
      if (!['Futsal', 'Mini Soccer', 'Badminton'].includes(value)) fail('Pilih tipe acara.');
      return value;
    };
    const venueLink = data => {
      const value = typeof data.venueLink === 'string' ? data.venueLink.trim() : '';
      if (!value) return '';
      try {
        const link = new URL(value);
        if (!['http:', 'https:'].includes(link.protocol) || value.length > 500) throw new Error();
        return link.href;
      } catch { fail('Link venue harus berupa URL http atau https yang valid.'); }
    };
    const prices = data => {
      const type = eventType(data);
      const player = Number(data.price);
      const positions = type !== 'Badminton' && Boolean(data.positions);
      const keeper = positions ? Number(data.keeperPrice) : null;
      if (!Number.isSafeInteger(player) || player < 1 || player > 999999999) fail('Periksa harga pemain.');
      if (positions && (!Number.isSafeInteger(keeper) || keeper < 1 || keeper > 999999999)) fail('Periksa harga kiper.');
      return { type, player, positions, keeper };
    };
    const eventFor = async reference => {
      const event = await q("SELECT * FROM events WHERE id=? OR invite_code=? OR upper(substr(replace(id,'-',''),1,8))=?", reference, reference.toUpperCase(), reference.toUpperCase()).first();
      if (!event) fail('Acara atau kode undangan tidak ditemukan.', 404);
      return event;
    };
    const publicEvent = async event => {
      const rows = (await q("SELECT name,role,teammates,status FROM guests WHERE event=? AND status='paid' ORDER BY rowid", event.id).all()).results;
      const paidPlayers = rows.map(withPlayers).flatMap(group => group.players);
      const { owner: ignored, ...result } = event;
      return { ...result, inviteCode: code(event), paidPlayers };
    };
    const validPlayers = (raw, positions) => {
      if (!Array.isArray(raw) || raw.length < 1 || raw.length > 50) fail('Pilih 1 sampai 50 pemain per pendaftaran.');
      return raw.map(player => {
        const name = player?.name;
        const role = positions ? player?.role : 'Peserta';
        if (typeof name !== 'string' || !name.trim() || name.length > 100) fail('Isi nama setiap pemain.');
        if (positions && !['Kiper', 'Pemain'].includes(role)) fail('Pilih posisi setiap pemain.');
        return { name: name.trim(), role };
      });
    };

    if (method === 'POST' && ['register', 'login'].includes(path[0])) {
      const data = await body();
      const email = field(data, 'email', 180).toLowerCase();
      const secret = data.password;
      if (!/^\S+@\S+\.\S+$/.test(email) || typeof secret !== 'string' || secret.length < 8 || secret.length > 128) fail('Periksa email dan kata sandi.');
      if (path[0] === 'register') {
        const salt = crypto.randomUUID();
        const hash = await password(secret, salt);
        const result = await q('INSERT OR IGNORE INTO owners VALUES(?,?,?)', email, salt, hash).run();
        if (!result.meta.changes) fail('Email sudah terdaftar. Silakan masuk.');
      } else {
        const user = await q('SELECT * FROM owners WHERE email=?', email).first();
        if (await password(secret, user?.salt || 'mainbareng') !== user?.hash) fail('Email atau kata sandi salah.', 401);
      }
      const session = crypto.randomUUID();
      await q('INSERT INTO sessions VALUES(?,?,?)', session, email, Date.now() + 30 * 86400000).run();
      return json({ email }, 200, { 'Set-Cookie': 'mb=' + session + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000' + (url.protocol === 'https:' ? '; Secure' : '') });
    }

    if (method === 'POST' && path[0] === 'logout') {
      await q('DELETE FROM sessions WHERE token=?', token).run();
      return json({}, 200, { 'Set-Cookie': 'mb=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax' });
    }
    if (method === 'GET' && path[0] === 'mine') return json({ email: need(), events: (await q('SELECT id,title,starts,event_type FROM events WHERE owner=? ORDER BY starts ASC', owner).all()).results });
    if (method === 'GET' && path[0] === 'public-events') {
      const now = new Date().toISOString();
      const events = (await q('SELECT * FROM events WHERE is_public=1 AND starts>? ORDER BY starts LIMIT 100', now).all()).results;
      const paidRows = (await q("SELECT g.event,g.teammates FROM guests g JOIN events e ON e.id=g.event WHERE e.is_public=1 AND e.starts>? AND g.status='paid'", now).all()).results;
      const confirmed = new Map();
      for (const row of paidRows) {
        const count = 1 + JSON.parse(row.teammates || '[]').length;
        confirmed.set(row.event, (confirmed.get(row.event) || 0) + count);
      }
      return json(events.map(event => ({
        id: event.id,
        title: event.title,
        starts: event.starts,
        venue: event.venue,
        event_type: event.event_type,
        price: event.price,
        keeper_price: event.keeper_price,
        positions: event.positions,
        confirmed: confirmed.get(event.id) || 0,
      })));
    }

    if (method === 'POST' && path[0] === 'events' && !path[1]) {
      const data = await body();
      const eventOwner = need();
      const id = crypto.randomUUID();
      const pricing = prices(data);
      const starts = new Date(data.starts);
      if (!Number.isFinite(+starts) || +starts <= Date.now()) fail('Pilih waktu yang akan datang.');
      const account = field(data, 'account', 32);
      if (!/^\d{5,32}$/.test(account)) fail('Nomor rekening harus berupa angka.');
      const invite = inviteCode(data, codeFor(id));
      if (await q('SELECT id FROM events WHERE invite_code=?', invite).first()) fail('Kode undangan sudah dipakai. Pilih kode lain.', 409);
      await q('INSERT INTO events(id,owner,title,venue,starts,price,positions,bank,account,holder,invite_code,event_type,venue_link,is_public,keeper_price,registration_closes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', id, eventOwner, field(data, 'title'), field(data, 'venue', 180), starts.toISOString(), pricing.player, pricing.positions ? 1 : 0, field(data, 'bank'), account, field(data, 'holder'), invite, pricing.type, venueLink(data), data.isPublic ? 1 : 0, pricing.keeper, deadline(data, starts)).run();
      return json({ id }, 201);
    }

    if (path[0] === 'events' && path[1]) {
      const event = await eventFor(path[1]);
      if (method === 'GET' && !path[2]) return json(await publicEvent(event));
      if (method === 'GET' && path[2] === 'guests') {
        if (need() !== event.owner) fail('Akses tidak tersedia.', 403);
        return json((await q('SELECT * FROM guests WHERE event=? ORDER BY rowid DESC', event.id).all()).results.map(withPlayers));
      }
      if (method === 'POST' && path[2] === 'manual-player') {
        if (need() !== event.owner) fail('Akses tidak tersedia.', 403);
        const data = await body();
        const player = validPlayers([{name: data.name, role: data.role}], event.positions)[0];
        if (typeof data.paid !== 'boolean') fail('Pilih status pembayaran.');
        if (typeof data.id !== 'string' || !/^[0-9a-f-]{36}$/.test(data.id)) fail('Kode pendaftaran tidak valid.');
        const prior = await q('SELECT event FROM guests WHERE id=?', data.id).first();
        if (prior) {
          if (prior.event !== event.id) fail('Kode pendaftaran sudah digunakan.', 409);
          return json({id: data.id});
        }
        await q("INSERT INTO guests(id,event,name,role,sender,status,teammates) VALUES(?,?,?,?,?,?,'[]')", data.id, event.id, player.name, player.role, 'Ditambahkan admin', data.paid ? 'paid' : 'unpaid').run();
        return json({id: data.id}, 201);
      }
      if (method === 'PUT' && !path[2]) {
        if (need() !== event.owner) fail('Akses tidak tersedia.', 403);
        const data = await body();
        const pricing = prices(data);
        const starts = new Date(data.starts);
        if (!Number.isFinite(+starts)) fail('Periksa tanggal.');
        const account = field(data, 'account', 32);
        if (!/^\d{5,32}$/.test(account)) fail('Nomor rekening harus berupa angka.');
        const invite = inviteCode(data, code(event));
        const existing = await q('SELECT id FROM events WHERE invite_code=? AND id<>?', invite, event.id).first();
        if (existing) fail('Kode undangan sudah dipakai. Pilih kode lain.', 409);
        await q('UPDATE events SET title=?,venue=?,starts=?,price=?,positions=?,bank=?,account=?,holder=?,invite_code=?,event_type=?,venue_link=?,is_public=?,keeper_price=?,registration_closes=? WHERE id=?', field(data, 'title'), field(data, 'venue', 180), starts.toISOString(), pricing.player, pricing.positions ? 1 : 0, field(data, 'bank'), account, field(data, 'holder'), invite, pricing.type, venueLink(data), data.isPublic ? 1 : 0, pricing.keeper, deadline(data, starts), event.id).run();
        return json({});
      }
      if (method === 'DELETE' && !path[2]) {
        if (need() !== event.owner) fail('Akses tidak tersedia.', 403);
        const proofs = (await q('SELECT proof_key FROM guests WHERE event=? AND proof_key IS NOT NULL', event.id).all()).results.map(row => row.proof_key);
        if (proofs.length) await bucket.delete(proofs);
        await q('DELETE FROM guests WHERE event=?', event.id).run();
        await q('DELETE FROM events WHERE id=?', event.id).run();
        return json({});
      }
      if (method === 'POST' && path[2] === 'payment') {
        if (Date.now() >= Math.min(Date.parse(event.starts), Date.parse(event.registration_closes || event.starts))) fail('Pendaftaran sudah ditutup.', 409);
        const data = await req.formData();
        const id = data.get('id');
        const sender = data.get('sender');
        const playersText = data.get('players');
        const proof = data.get('proof');
        if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) fail('Kode pendaftaran tidak valid.');
        if (typeof sender !== 'string' || !sender.trim() || sender.length > 100) fail('Isi nama pemilik rekening pengirim.');
        if (!(proof instanceof File) || proof.size < 1 || proof.size > 4 * 1024 * 1024 || !['image/jpeg', 'image/png', 'application/pdf'].includes(proof.type)) fail('Unggah bukti JPG, PNG, atau PDF maksimal 4 MB.');
        let players;
        try { players = validPlayers(JSON.parse(String(playersText)), event.positions); } catch (error) { if (error.status) throw error; fail('Data pemain tidak valid.'); }
        const prior = await q('SELECT id FROM guests WHERE id=?', id).first();
        if (prior) return json({ id });
        const key = 'proofs/' + event.id + '/' + id;
        await bucket.put(key, proof.stream(), { httpMetadata: { contentType: proof.type, contentDisposition: 'inline; filename="' + proof.name.replaceAll('"', '') + '"' } });
        const [first, ...teammates] = players;
        await q("INSERT INTO guests(id,event,name,role,sender,status,teammates,proof_key,proof_name,proof_type) VALUES(?,?,?,?,?,'pending',?,?,?,?)", id, event.id, first.name, first.role, sender.trim(), JSON.stringify(teammates), key, proof.name.slice(0, 180), proof.type).run();
        return json({ id }, 201);
      }
    }

    if (path[0] === 'tickets' && path[1]) {
      const guest = await q('SELECT g.*,e.owner,e.title FROM guests g JOIN events e ON e.id=g.event WHERE g.id=?', path[1]).first();
      if (!guest) fail('Pendaftaran tidak ditemukan.', 404);
      if (method === 'GET' && !path[2]) {
        delete guest.owner;
        return json(withPlayers(guest));
      }
      if (method === 'GET' && path[2] === 'proof') {
        if (need() !== guest.owner) fail('Akses tidak tersedia.', 403);
        if (!guest.proof_key) fail('Tidak ada bukti transfer untuk pendaftaran ini.', 404);
        const object = await bucket.get(guest.proof_key);
        if (!object) fail('Bukti transfer tidak ditemukan.', 404);
        return new Response(object.body || object.value, { headers: { 'Content-Type': guest.proof_type || 'application/octet-stream', 'Content-Disposition': 'inline; filename="' + (guest.proof_name || 'bukti') + '"', 'Cache-Control': 'private, no-store' } });
      }
      if (method === 'POST' && path[2] === 'confirm') {
        if (need() !== guest.owner) fail('Akses tidak tersedia.', 403);
        await q("UPDATE guests SET status='paid' WHERE id=? AND (status='unpaid' OR (status='pending' AND proof_key IS NOT NULL))", guest.id).run();
        return json({});
      }
    }
    return json({ error: 'Akses tidak tersedia.' }, 403);
  } catch (error) {
    return json({ error: error.status ? error.message : 'Permintaan gagal. Coba kembali.' }, error.status || 500);
  }
}
