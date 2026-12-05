const root = document.querySelector('#app');
const params = new URLSearchParams(location.search);
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const rp = value => 'Rp' + Number(value).toLocaleString('id-ID');
const date = value => new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(value)) + ' WIB';
let timer;
const adminNav = back => '<nav><a class="link" href="' + (back || '?kelola') + '">Kembali</a><a class="link" href="?kelola">Menu utama · Daftar acara</a></nav>';
const registrationClosed = event => Date.now() >= Math.min(Date.parse(event.starts), Date.parse(event.registration_closes || event.starts));

async function api(path, body, method = body instanceof FormData ? 'POST' : body ? 'POST' : 'GET') {
  const options = { method, cache: 'no-store', headers: {} };
  if (body instanceof FormData) options.body = body;
  else if (body) { options.headers['Content-Type'] = 'application/json'; options.body = JSON.stringify(body); }
  const response = await fetch('/api/' + path, options);
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!response.ok) throw Object.assign(new Error('Permintaan gagal.'), { status: response.status });
    return response;
  }
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
  return data;
}

function show(html) { root.innerHTML = html + '<p class="err" role="alert" id="error"></p>'; }
const box = html => '<section class="box">' + html + '</section>';
const hero = (tag, title, description = '') => '<section class="hero"><div class="pitch" aria-hidden="true"><i></i></div><span class="eyebrow">' + esc(tag) + '</span><h1>' + esc(title) + '</h1><p>' + esc(description) + '</p></section>';
const row = (label, value) => '<div class="row"><span class="label">' + esc(label) + '</span><span class="value">' + esc(value) + '</span></div>';
const btn = (label, id = '', extra = '') => '<button class="primary formbutton" ' + (id ? 'type="button" id="' + id + '"' : '') + extra + '>' + esc(label) + '</button>';
const input = (name, label, type = 'text', attrs = 'maxlength="100"') => '<label>' + label + '<input required name="' + name + '" type="' + type + '" ' + attrs + '></label>';
function act(id, handler) { document.getElementById(id).onclick = run(handler); }
function run(handler) { return async event => { event.preventDefault(); const element = event.currentTarget; const button = element.tagName === 'FORM' ? element.querySelector('button') : element; const label = button.textContent; button.disabled = true; try { await handler(element); } catch (error) { document.getElementById('error').textContent = error.message; } finally { button.disabled = false; button.textContent = label; } }; }
function form(handler) { root.querySelector('form').onsubmit = run(element => handler(new FormData(element), element)); }
const eventLink = event => '?e=' + encodeURIComponent(event.id);
const ticketLink = (event, ticket) => eventLink(event) + '&t=' + encodeURIComponent(ticket);
function remember(event, registration) {
  localStorage.setItem('mb-registration-' + event.id + '-' + registration.id, JSON.stringify({ id: registration.id, label: registration.players.map(player => player.name).join(', ') }));
}
function deviceRegistrations(event) {
  const prefix = 'mb-registration-' + event.id + '-';
  const items = [];
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (!key?.startsWith(prefix)) continue;
    try { items.push(JSON.parse(localStorage.getItem(key))); } catch {}
  }
  return items.length ? box('<h2>Pendaftaran di perangkat ini</h2>' + items.map(item => '<a class="row item" href="' + ticketLink(event, item.id) + '">' + esc(item.label) + ' · Lihat status pembayaran</a>').join('')) : '';
}

async function home() {
  const events = await api('public-events');
  const types = ['Futsal', 'Mini Soccer', 'Badminton'];
  const colors = { Futsal: '#176b58', 'Mini Soccer': '#245d9c', Badminton: '#a35821' };
  const renderLists = selected => types.map(type => {
    const items = events.filter(event => event.event_type === type).sort((a,b) => Date.parse(a.starts)-Date.parse(b.starts));
    const color = colors[type];
    if (!items.length || (selected !== 'Semua' && selected !== type)) return '';
    return '<section style="margin:22px 0;border:1px solid #d5ddd5;border-radius:15px;background:#fff;overflow:hidden"><div style="background:' + color + ';color:#fff;padding:13px 16px;font-weight:800;letter-spacing:.2px">' + esc(type) + '<span style="float:right;font-size:14px;font-weight:600">' + items.length + ' acara</span></div><div style="padding:0 12px 12px">' + items.map(event => {
      const pricing = event.positions ? 'Pemain ' + rp(event.price) + ' · Kiper ' + rp(event.keeper_price || event.price) : 'Iuran ' + rp(event.price);
      return '<a class="item" href="' + eventLink(event) + '" style="margin-top:12px;padding:17px 18px;border:1px solid #d5ddd5;border-left:6px solid ' + color + ';border-radius:13px;background:#fff;box-shadow:0 3px 10px #123e3310"><b style="font-size:19px;letter-spacing:-.3px">' + esc(event.title) + '</b><span style="display:block;color:#52665c;margin-top:5px">' + date(event.starts) + '</span><span style="display:block;color:#52665c">' + esc(event.venue) + '</span><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><span class="badge">' + event.confirmed + ' peserta terkonfirmasi</span><span class="badge" style="background:#e6edf9;color:#245d9c">' + esc(pricing) + '</span></div></a>';
    }).join('') + '</div></section>';
  }).join('');
  const filters = ['Semua', ...types];
  const filterSelect = '<label style="display:block;margin:22px 0 12px;font-weight:700;color:#315145">Filter olahraga<select id="sportFilter" style="margin-top:7px"><option value="Semua">Semua olahraga</option>' + filters.slice(1).map(type => '<option value="' + esc(type) + '">' + esc(type) + '</option>').join('') + '</select></label>';
  show(hero('LET\'S THE FUN BEGIN', 'Temukan pertandinganmu', 'Masukkan Kode atau Temukan permainan') + box('<form><label>Kode undangan<input required name="code" autocomplete="off" autocapitalize="characters" placeholder="Contoh: 12AB34CD" maxlength="20"></label>' + btn('Buka undangan') + '</form><div style="display:flex;align-items:center;gap:12px;margin-top:18px;padding-top:16px;border-top:1px solid #e1e5dd"><span style="color:#53675b;font-size:14px;line-height:1.35">Ingin membuat acara sendiri?</span><a href="https://wa.me/628993495794?text=Halo%2C%20saya%20ingin%20membuat%20acara%20di%20Mainbareng." target="_blank" rel="noopener" style="margin-left:auto;white-space:nowrap;color:#fff;background:#168059;border-radius:10px;padding:9px 12px;font-weight:750;font-size:14px;text-decoration:none">Hubungi WhatsApp</a></div>') + filterSelect + '<div id="publicLists">' + renderLists('Semua') + '</div>');
  form(async data => { location.href = '?kode=' + encodeURIComponent(data.get('code').trim().toUpperCase()); });
  root.querySelector('#sportFilter').onchange = event => {
    root.querySelector('#publicLists').innerHTML = renderLists(event.target.value) || '<p class="note">Belum ada acara pada tipe ini.</p>';
  };
}

function auth(register = false) {
  show(hero('PEMBUAT ACARA', register ? 'Buat akun' : 'Masuk') + box('<form>' + input('email', 'Email', 'email', 'autocomplete="email" maxlength="180"') + input('password', 'Kata sandi', 'password', 'minlength="8" maxlength="128" autocomplete="' + (register ? 'new' : 'current') + '-password"') + btn(register ? 'Daftar dan lanjutkan' : 'Masuk') + '</form><button class="secondary" id="mode">' + (register ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar') + '</button>'));
  act('mode', () => auth(!register));
  form(async data => { await api(register ? 'register' : 'login', Object.fromEntries(data)); await manage(); });
}

async function manage() {
  let mine;
  try { mine = await api('mine'); } catch (error) { if (error.status === 401) return auth(); throw error; }
  if (params.has('buat')) return editor();
  if (params.has('acara')) return roster(params.get('acara'));
  const completed = params.has('selesai');
  const events = mine.events.filter(event => (Date.parse(event.starts) <= Date.now()) === completed).sort((a,b) => Date.parse(a.starts)-Date.parse(b.starts));
  const groups = ['Futsal','Mini Soccer','Badminton'].map(type => {
    const items = events.filter(event => event.event_type === type);
    return items.length ? box('<h2>' + esc(type) + '</h2>' + items.map(event => '<a class="row item" href="?acara=' + encodeURIComponent(event.id) + '"><b>' + esc(event.title) + '</b><br><small>' + date(event.starts) + (completed ? ' · Selesai' : '') + '</small></a>').join('')) : '';
  }).join('');
  show(adminNav('/') + hero('PEMBUAT ACARA', completed ? 'Acara selesai' : 'Acara saya', mine.email) + box('<a class="primary" href="?buat">Buat acara</a><a class="secondary item" href="?kelola&selesai">Acara selesai</a>') + (groups || box('<p>Belum ada acara di daftar ini.</p>')) + '<button class="link" id="logout">Keluar</button>');
  act('logout', async () => { await api('logout', {}); location.href = '/'; });
}

function editor(event) {
  const isEdit = Boolean(event);
  const formatInput = value => new Date(value).toLocaleString('sv-SE', {timeZone:'Asia/Jakarta'}).slice(0,16);
  const nextHour = new Date(Math.ceil((Date.now()+60000)/3600000)*3600000);
  const localDate = formatInput(event?.starts || nextHour);
  const closingDate = formatInput(event?.registration_closes || event?.starts || nextHour);
  const type = event?.event_type || 'Mini Soccer';
  show(adminNav(event ? '?acara=' + event.id : '?kelola') + hero('PERTANDINGAN', isEdit ? 'Ubah acara' : 'Buat acara') + box('<form>' +
    '<label>Tipe acara<select name="eventType"><option' + (type === 'Futsal' ? ' selected' : '') + '>Futsal</option><option' + (type === 'Mini Soccer' ? ' selected' : '') + '>Mini Soccer</option><option' + (type === 'Badminton' ? ' selected' : '') + '>Badminton</option></select></label>' +
    input('title', 'Nama acara', 'text', 'maxlength="100" value="' + esc(event?.title || '') + '"') +
    input('inviteCode', 'Kode undangan', 'text', 'maxlength="20" pattern="[A-Za-z0-9-]{4,20}" autocapitalize="characters" value="' + esc(event?.inviteCode || '') + '"') + '<small>4–20 huruf, angka, atau tanda hubung.</small>' +
    input('starts', 'Tanggal dan jam pertandingan (WIB)', 'datetime-local', 'value="' + esc(localDate) + '"') +
    input('registrationCloses', 'Pendaftaran ditutup (WIB)', 'datetime-local', 'value="' + esc(closingDate) + '"') +
    input('venue', 'Venue / alamat lapangan', 'text', 'maxlength="180" value="' + esc(event?.venue || '') + '"') +
    '<label>Link venue<input name="venueLink" type="url" placeholder="https://maps.google.com/..." maxlength="500" value="' + esc(event?.venue_link || '') + '"></label>' +
    input('price', 'Iuran pemain (Rp)', 'number', 'min="1" max="999999999" step="1" value="' + esc(event?.price || '') + '"') +
    '<div id="positionSettings"><label><input type="checkbox" name="positions" ' + (!event || event.positions ? 'checked' : '') + '> Tamu memilih posisi kiper atau pemain</label><label id="keeperPrice">Iuran kiper (Rp)<input required name="keeperPrice" type="number" min="1" max="999999999" step="1" value="' + esc(event?.keeper_price || event?.price || '') + '"></label></div>' +
    '<label><input type="checkbox" name="isPublic" ' + (event?.is_public ? 'checked' : '') + '> Tampilkan untuk publik</label>' +
    '<h2>Rekening penerima</h2>' + input('bank', 'Nama bank', 'text', 'maxlength="100" value="' + esc(event?.bank || '') + '"') +
    input('account', 'Nomor rekening', 'text', 'inputmode="numeric" pattern="[0-9]{5,32}" value="' + esc(event?.account || '') + '"') +
    input('holder', 'Nama pemilik rekening', 'text', 'maxlength="100" value="' + esc(event?.holder || '') + '"') +
    btn(isEdit ? 'Simpan perubahan' : 'Buat undangan') + '</form>'));
  const typeControl = root.querySelector('[name=eventType]');
  const positions = root.querySelector('[name=positions]');
  const settings = document.querySelector('#positionSettings');
  const keeper = root.querySelector('[name=keeperPrice]');
  const syncType = () => {
    const badminton = typeControl.value === 'Badminton';
    settings.hidden = badminton;
    positions.disabled = badminton;
    keeper.disabled = badminton || !positions.checked;
    keeper.required = !badminton && positions.checked;
  };
  typeControl.onchange = syncType;
  positions.onchange = syncType;
  syncType();
  form(async data => {
    const values = Object.fromEntries(data);
    values.positions = values.eventType !== 'Badminton' && data.has('positions');
    values.isPublic = data.has('isPublic');
    values.starts = new Date(values.starts + ':00+07:00').toISOString();
    values.registrationCloses = new Date(values.registrationCloses + ':00+07:00').toISOString();
    if (isEdit) { await api('events/' + event.id, values, 'PUT'); location.href = '?acara=' + event.id; }
    else { const created = await api('events', values); location.href = '?acara=' + created.id; }
  });
}

const countPlayers = groups => groups.reduce((total, group) => total + group.players.length, 0);
const groupPlayers = players => [...players].sort((a,b) => (b.role === 'Kiper') - (a.role === 'Kiper')).map(player => '<div><b>' + esc(player.name) + '</b> · ' + esc(player.role) + '</div>').join('');
const priceFor = (event, player) => player.role === 'Kiper' && event.keeper_price ? Number(event.keeper_price) : Number(event.price);
const totalFor = (event, players) => players.reduce((total, player) => total + priceFor(event, player), 0);

async function roster(id) {
  const [event, guests] = await Promise.all([api('events/' + id), api('events/' + id + '/guests')]);
  const paid = guests.filter(guest => guest.status === 'paid');
  const link = location.origin + '/?kode=' + event.inviteCode;
  show(adminNav(Date.parse(event.starts) <= Date.now() ? '?kelola&selesai' : '?kelola') + hero('KELOLA ACARA', event.title, date(event.starts) + (Date.parse(event.starts) <= Date.now() ? ' · Selesai' : '')) +
    box(paidList(event)) +
    box('<h2>Undangan peserta</h2>' + row('Kode undangan', event.inviteCode) + '<input aria-label="Tautan undangan" readonly value="' + esc(link) + '">' + btn('Bagikan undangan', 'share') + '<a class="item link" href="?e=' + event.id + '">Lihat undangan</a>') +
    box('<h2>Iuran terkumpul</h2><div class="amt">' + rp(paid.reduce((total, guest) => total + totalFor(event, guest.players), 0)) + '</div><small>' + countPlayers(paid) + ' pemain lunas</small>') +
    box('<h2>Daftar pembayaran</h2>' + (guests.map(guest => '<div class="row">' + groupPlayers(guest.players) + '<br><span class="badge">' + ({ unpaid: 'Belum bayar · manual admin', pending: 'Menunggu verifikasi', paid: 'Lunas' }[guest.status] || 'Belum selesai') + '</span>' + (guest.proof_key ? '<p>Pengirim: ' + esc(guest.sender) + ' · ' + rp(totalFor(event, guest.players)) + '</p><button class="secondary" data-proof="' + esc(guest.id) + '">Lihat bukti transfer</button>' : '') + ((guest.status === 'pending' || guest.status === 'unpaid') ? '<button class="secondary" data-confirm="' + esc(guest.id) + '">Konfirmasi uang diterima</button>' : '') + '</div>').join('') || '<p>Belum ada pembayaran.</p>')) +
    box('<h2>Tambah pemain manual</h2><p class="note">Untuk peserta yang didaftarkan langsung oleh admin. Bukti transfer tidak diwajibkan.</p><form id="manualPlayer">' + input('name', 'Nama pemain', 'text', 'required maxlength="100" autocomplete="off"') + (event.positions ? '<label>Posisi<select name="role"><option>Pemain</option><option>Kiper</option></select></label>' : '') + '<label><input type="checkbox" name="paid"> Sudah bayar / konfirmasi lunas</label>' + btn('Tambahkan pemain') + '</form>') +
    '<button class="secondary" id="edit">Ubah acara</button><button class="secondary danger" id="delete">Hapus acara</button><button class="secondary" id="refresh">Perbarui daftar</button>');
  act('refresh', () => roster(id));
  let manualId = crypto.randomUUID();
  form(async data => {
    if (data.has('paid') && !confirm('Konfirmasi iuran pemain ini sudah diterima?')) return;
    await api('events/' + id + '/manual-player', {id: manualId, name: data.get('name'), role: data.get('role') || 'Peserta', paid: data.has('paid')});
    manualId = crypto.randomUUID();
    await roster(id);
  });
  act('edit', () => editor(event));
  act('delete', async () => { if (confirm('Hapus acara beserta seluruh daftar pemain dan bukti transfer?')) { await api('events/' + id, null, 'DELETE'); location.href = '?kelola'; } });
  act('share', async () => { if (navigator.share) await navigator.share({ title: event.title, url: link }); else if (navigator.clipboard) { await navigator.clipboard.writeText(link); document.querySelector('#share').textContent = 'Tautan disalin'; } });
  root.querySelectorAll('[data-proof]').forEach(button => button.onclick = async () => {
    const popup = document.querySelector('#proofPopup');
    const content = popup.querySelector('#proofContent');
    const requestId = crypto.randomUUID();
    popup.dataset.request = requestId;
    let objectUrl;
    popup.querySelector('#proofTitle').textContent = 'Bukti transfer';
    content.setAttribute('aria-busy', 'true');
    content.innerHTML = '<p role="status" class="proof-loading">Memuat bukti transfer…</p>';
    popup.showModal();
    popup.onclose = () => {
      popup.dataset.request = '';
      content.replaceChildren();
      content.removeAttribute('aria-busy');
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    try {
      const response = await api('tickets/' + encodeURIComponent(button.dataset.proof) + '/proof');
      const file = await response.blob();
      if (!popup.open || popup.dataset.request !== requestId) return;
      objectUrl = URL.createObjectURL(file);
      const media = document.createElement(file.type === 'application/pdf' ? 'iframe' : 'img');
      if (media.tagName === 'IMG') {
        media.alt = 'Bukti transfer';
        media.src = objectUrl;
        await media.decode();
      } else { media.title = 'Bukti transfer PDF'; media.src = objectUrl; }
      if (!popup.open || popup.dataset.request !== requestId) { URL.revokeObjectURL(objectUrl); return; }
      content.replaceChildren(media);
      content.removeAttribute('aria-busy');
    } catch {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (popup.open && popup.dataset.request === requestId) {
        content.innerHTML = '<p role="alert">Bukti belum dapat dimuat. Tutup lalu coba kembali.</p>';
        content.removeAttribute('aria-busy');
      }
    }
  });
  root.querySelectorAll('[data-confirm]').forEach(button => button.onclick = run(async () => { if (confirm('Sudah mencocokkan transfer dan bukti pembayaran?')) { await api('tickets/' + button.dataset.confirm + '/confirm', {}); await roster(id); } }));
}

function numberedPlayers(players) {
  return '<ol>' + players.map(player => '<li><b>' + esc(player.name) + '</b> · ' + esc(player.role) + '</li>').join('') + '</ol>';
}
function paidList(event) {
  const keepers = event.paidPlayers.filter(player => player.role === 'Kiper');
  const players = event.paidPlayers.filter(player => player.role !== 'Kiper');
  return '<h2>List Pemain</h2><p>' + players.length + ' Pemain - ' + keepers.length + ' Kiper</p>' +
    (event.positions ? '<h3>List Kiper</h3>' + (keepers.length ? numberedPlayers(keepers) : '<p class="note">Belum ada kiper.</p>') : '') +
    '<h3>List Pemain</h3>' + (players.length ? numberedPlayers(players) : '<p class="note">Pemain tampil setelah pembayaran dikonfirmasi.</p>');
}

async function eventPage(reference) {
  clearTimeout(timer);
  const event = await api('events/' + encodeURIComponent(reference));
  document.title = event.event_type + ' · Mainbareng';
  const ticket = params.get('t');
  if (ticket) {
    const registration = await api('tickets/' + encodeURIComponent(ticket));
    remember(event, registration);
    return payment(event, registration);
  }
  const closed = registrationClosed(event);
  const pricing = event.positions ? row('Iuran pemain', rp(event.price)) + row('Iuran kiper', rp(event.keeper_price || event.price)) : row('Iuran per orang', rp(event.price));
  const venue = event.venue_link ? '<a style="display:inline-block;margin-top:14px;color:#1a73e8;font-weight:700;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:3px" target="_blank" rel="noopener" href="' + esc(event.venue_link) + '">📍 Link Lokasi - GoogleMap</a>' : '';
  show(hero('UNDANGAN ' + event.event_type.toUpperCase(), event.title, event.venue) + box('<h2>Detail pertandingan</h2>' + row('Jadwal', date(event.starts)) + row('Pendaftaran ditutup', date(event.registration_closes || event.starts)) + row('Venue', event.venue) + pricing + venue + (closed ? '<p>Pendaftaran sudah ditutup.</p>' : btn('Hadir', 'join'))) + '<section class="box" id="paidPlayers">' + paidList(event) + '</section>' + deviceRegistrations(event));
  if (!closed) act('join', () => { if (registrationClosed(event)) return eventPage(event.id); joinForm(event); });
  async function refresh() {
    const panel = document.querySelector('#paidPlayers');
    if (!panel) return;
    try { if (!document.hidden) { const latest = await api('events/' + event.id); panel.innerHTML = paidList(latest); const join = document.querySelector('#join'); if (join && registrationClosed(latest)) { join.disabled = true; join.textContent = 'Pendaftaran ditutup'; } } } catch {}
    if (panel.isConnected) timer = setTimeout(refresh, 8000);
  }
  timer = setTimeout(refresh, 8000);
}

function joinForm(event) {
  clearTimeout(timer);
  show(hero('DAFTAR HADIR', event.title) + box('<h2>Siapa saja yang hadir?</h2><form>' + input('count', 'Jumlah orang yang hadir', 'number', 'value="1" min="1" max="50" inputmode="numeric"') + '<div id="players"></div><div id="total" class="row" aria-live="polite"></div>' + btn('Lanjut ke pembayaran') + '</form>') + '<a class="item link" href="' + eventLink(event) + '">Kembali ke detail pertandingan</a>');
  const count = root.querySelector('[name=count]');
  const list = document.querySelector('#players');
  const total = document.querySelector('#total');
  const pay = root.querySelector('form button');
  function sync() {
    const number = count.valueAsNumber;
    pay.disabled = !Number.isInteger(number) || !count.validity.valid;
    if (pay.disabled) { total.textContent = 'Pilih 1 sampai 50 orang per pendaftaran.'; return; }
    while (list.children.length < number) {
      const i = list.children.length + 1;
      list.insertAdjacentHTML('beforeend', '<div class="row">' + input('name' + i, 'Nama pemain ' + i) + (event.positions ? '<label>Posisi pemain ' + i + '<select name="role' + i + '"><option>Pemain</option><option>Kiper</option></select></label>' : '') + '</div>');
    }
    for (const [i, section] of Array.from(list.children).entries()) { section.hidden = i >= number; section.querySelectorAll('input,select').forEach(control => control.disabled = section.hidden); }
    list.querySelectorAll('select').forEach(control => control.onchange = sync);
    const people = Array.from({ length: number }, (_, index) => ({ role: event.positions ? list.querySelector('[name=role' + (index + 1) + ']').value : 'Peserta' }));
    total.textContent = number + ' orang · Total ' + rp(totalFor(event, people));
  }
  count.oninput = sync; sync();
  form(async data => {
    const players = Array.from({ length: Number(data.get('count')) }, (_, i) => ({ name: data.get('name' + (i + 1)), role: data.get('role' + (i + 1)) }));
    payment(event, { id: crypto.randomUUID(), players, status: 'draft' });
  });
}

async function compressProof(file) {
  if (file.type === 'application/pdf') return file;
  if (!['image/jpeg', 'image/png'].includes(file.type)) throw new Error('Gunakan JPG, PNG, atau PDF.');
  if (file.size > 25 * 1024 * 1024) throw new Error('Gambar terlalu besar. Pilih gambar maksimal 25 MB.');
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    if (!blob) throw new Error('Kompresi gagal.');
    return blob.size < file.size ? new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', {type: 'image/jpeg'}) : file;
  } catch {
    throw new Error('Gambar tidak dapat diproses. Coba JPG/PNG lain atau unggah PDF.');
  } finally { bitmap?.close(); }
}

function payment(event, registration) {
  clearTimeout(timer);
  const total = totalFor(event, registration.players);
  const summary = box('<h2>Pendaftaran untuk ' + registration.players.length + ' orang</h2>' + groupPlayers(registration.players) + row('Total iuran', rp(total)));
  const back = '<a class="secondary item" href="' + eventLink(event) + '">Kembali ke detail pertandingan</a>';
  if (registration.status === 'draft') {
    show(hero('IURAN PERTANDINGAN', event.title) + summary + box('<h2>Transfer ke rekening berikut</h2>' + row('Bank', event.bank) + row('Nomor rekening', event.account) + row('Atas nama', event.holder) + '<p class="note">Data pemain baru disimpan setelah bukti transfer diunggah.</p><form>' + input('sender', 'Nama pemilik rekening pengirim') + '<label>Bukti transfer<input required name="proof" type="file" accept="image/jpeg,image/png,application/pdf"></label><small>JPG/PNG dikompres otomatis sebelum disimpan (gambar awal maks. 25 MB). PDF dan hasil kompresi maks. 4 MB.</small>' + btn('Kirim bukti pembayaran') + '</form>') + back);
    form(async data => {
      const proof = data.get('proof');
      if (!proof?.size) throw new Error('Pilih bukti transfer terlebih dahulu.');
      const submit = root.querySelector('form button[type="submit"], form button');
      if (submit) submit.textContent = 'Menyiapkan bukti…';
      const compressed = await compressProof(proof);
      if (compressed.size > 4 * 1024 * 1024) throw new Error('Bukti masih lebih dari 4 MB. Pilih file yang lebih kecil.');
      data.set('proof', compressed, compressed.name);
      if (submit) submit.textContent = 'Mengirim bukti…';
      data.append('id', registration.id);
      data.append('players', JSON.stringify(registration.players));
      const saved = await api('events/' + event.id + '/payment', data);
      remember(event, { id: saved.id, players: registration.players });
      location.href = ticketLink(event, saved.id);
    });
    return;
  }
  const paid = registration.status === 'paid';
  show(hero('IURAN PERTANDINGAN', event.title) + box('<h2>' + (paid ? 'Pembayaran berhasil' : 'Menunggu verifikasi') + '</h2><p>' + (paid ? 'Nama pemain sudah tercantum di List Pemain.' : 'Bukti transfer sudah terkirim. Pembuat acara akan mengonfirmasi pembayaran.') + '</p>') + summary + back);
  if (paid && !sessionStorage.getItem('seen-' + registration.id)) { document.querySelector('#popup').showModal(); sessionStorage.setItem('seen-' + registration.id, '1'); }
  if (!paid) timer = setTimeout(() => eventPage(event.id), 5000);
}

(async () => {
  try {
    if (params.has('e')) await eventPage(params.get('e'));
    else if (params.has('kode')) await eventPage(params.get('kode'));
    else if (['kelola', 'buat', 'acara'].some(key => params.has(key))) await manage();
    else await home();
  } catch (error) { show(box('<h2>Halaman belum dapat dibuka</h2><p>' + esc(error.message) + '</p><a href="/">Kembali ke beranda</a>')); }
})();
