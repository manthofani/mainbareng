# MainBareng — ekspor mandiri

## Arsitektur

Browser HP → Vercel (public/index.html + app.js) → rewrite /api/* → Cloudflare Worker (worker.mjs → api.mjs) → D1 (data) dan R2 (bukti transfer).

Frontend: HTML, CSS, JavaScript native, tanpa React/Next.js. Backend: JavaScript ES modules dan Web Fetch API. Database: SQLite pada Cloudflare D1, SQL langsung tanpa ORM. Folder drizzle pada proyek lama hanya berisi SQL, bukan penggunaan framework Drizzle. Storage: R2 private. Tool deploy backend: Wrangler. Vercel menghosting frontend dari Git; backend harus dideploy terpisah dengan Wrangler setiap ada perubahan api.mjs/worker.mjs.

Tidak membutuhkan akun GPT untuk menjalankan ekspor ini. Akun GitHub, Vercel, dan Cloudflare menjadi milik Anda. Tidak ada token Sites, akun bawaan, password reset lama, atau database produksi dalam ekspor.

## Jalankan lokal paling mudah (tanpa akun cloud)

1. Instal Node.js LTS 24 dari https://nodejs.org (termasuk npm), lalu buka ulang PowerShell.
2. Jalankan:

```powershell
cd C:\Users\TegarManthofani\Documents\Project\MainBareng
node local.mjs
```

Buka http://localhost:8787. Pengelolaan di http://localhost:8787/?kelola lalu pilih daftar akun. Database dibuat otomatis di `.local/mainbareng.sqlite`; bukti disimpan di `.local/proofs`. Data bertahan setelah restart. Hentikan dengan Ctrl+C. Node dapat menampilkan peringatan experimental SQLite; itu bukan kegagalan. Jangan membuka HTML langsung sebagai file.

Server ini hanya untuk development di localhost, bukan server produksi. Data lokal terpisah dari D1 cloud. Jangan commit folder `.local`.

## Lokal menggunakan emulator Cloudflare

```powershell
npm install
npm run db:local
npm run dev
```

Buka http://localhost:8787. Wrangler menyimpan D1/R2 emulator di `.wrangler`. Tidak perlu login Cloudflare untuk mode lokal. Matikan server local.mjs dahulu agar port tidak bentrok. Kedua pilihan lokal memakai database berbeda.

## Buat database dan storage di akun Cloudflare Anda

1. Daftar/login https://dash.cloudflare.com. Aktifkan R2 jika diminta oleh dashboard; persyaratan billing dan biaya mengikuti akun/paket Cloudflare. Periksa sebelum menyetujui. D1 dan R2 adalah dua resource terpisah.
2. Dari folder proyek:

```powershell
npm install
npx wrangler login
npx wrangler d1 create mainbareng
npx wrangler r2 bucket create mainbareng-proofs
```

3. Salin database_id hasil create ke `wrangler.jsonc`, mengganti UUID nol. Sesuaikan nama bucket jika nama lain dipakai. Jangan publikasikan bucket R2: aplikasi membaca bukti melalui API dengan pemeriksaan pemilik.
4. Jalankan schema pada database BARU:

```powershell
npm run db:remote
npm run deploy:api
```

Catat URL Worker hasil deploy, misalnya `https://mainbareng-api.namaakun.workers.dev`. Database_id bukan secret. Token login Wrangler disimpan di komputer oleh Wrangler, jangan ditulis ke Git.

## Hosting frontend di Vercel melalui Git

1. Ganti `REPLACE_SUBDOMAIN` pada `vercel.json` dengan subdomain Worker yang benar (atau salin URL lengkap hasil deploy).
2. Buat repository GitHub, sebaiknya private. Dari folder proyek:

```powershell
git init
git add .
git commit -m "Export MainBareng standalone"
git branch -M main
git remote add origin https://github.com/USERNAME/REPOSITORY.git
git push -u origin main
```

Ganti USERNAME/REPOSITORY sesuai repo Anda. Jangan commit backup, token, atau database.
3. Vercel → Add New Project → import repository → Framework Other. Output directory `public`, tanpa build command. Deploy. Konfigurasi sudah ada pada vercel.json.
4. Untuk uji URL vercel.app, set `SITE_ORIGIN` di wrangler.jsonc ke origin persis URL Vercel (tanpa slash akhir), lalu `npm run deploy:api`. API menolak origin lain untuk melindungi permintaan lintas situs. Preview deployment Vercel tidak otomatis diizinkan.
5. Setelah lolos uji, tambahkan `main.temanservices.cloud` di Vercel Domains. Pada pengelola DNS yang otoritatif, ubah record `main` sesuai instruksi Vercel; jangan menebak target DNS. Catat record lama untuk rollback. Pastikan HTTPS aktif.
6. Set SITE_ORIGIN kembali `https://main.temanservices.cloud`, deploy Worker ulang. Uji daftar/login, membuat acara, kode undangan, unggah bukti, melihat bukti, dan konfirmasi lunas. Cookie memakai HttpOnly/SameSite=Lax dan Secure pada HTTPS. Vercel meneruskan API melalui origin halaman yang sama.

Perubahan frontend: commit/push Git → Vercel deploy otomatis. Perubahan backend: deploy Worker juga. Tidak perlu API key D1/R2 pada frontend atau Vercel; binding Worker memberikan akses pada resource akun Anda.

## Schema lengkap

DDL siap pakai: `migrations/0001_schema.sql`.

| Tabel | Kolom dan fungsi |
|---|---|
| owners | email PK, salt, hash: akun pembuat; password PBKDF2 SHA-256 100000 iterasi |
| sessions | token PK, email, expires (epoch milidetik): sesi login 30 hari |
| events | id PK, owner (email), title, venue, starts (tanggal ISO), price (rupiah integer), positions (0/1), bank, account, holder, invite_code (unik), event_type, venue_link, is_public (0/1), keeper_price (nullable) |
| guests | id PK, event (event id), name, role, sender, status, teammates (JSON array), proof_key, proof_name, proof_type |

Relasi logis owners.email → events.owner dan sessions.email; events.id → guests.event. Schema bawaan tidak memiliki foreign key; validasi/otorisasi dilakukan aplikasi. Peserta tambahan disimpan dalam teammates; jumlah peserta bukan sekadar jumlah baris guests. Status pembayaran pending → paid setelah konfirmasi pembuat. Tombol Hadir tidak menulis database; submit bukti menghasilkan pendaftaran. Bukti R2 memakai key proofs/event-id/ticket-id. Pembayaran adalah transfer manual dengan bukti, bukan gateway otomatis.

API utama: POST /api/register, /login, /logout; GET /api/mine, /public-events; POST /api/events; GET/PUT/DELETE /api/events/:id; GET /api/events/:id/guests; POST /api/events/:id/payment (multipart); GET /api/tickets/:id dan /proof; POST /api/tickets/:id/confirm. Sumber lengkap api.mjs menjadi acuan validasi payload. Pendaftaran akun pembuat tersedia publik seperti versi asli.

## Data lama dan backup

Ekspor ini membawa KODE dan SCHEMA, bukan isi D1/R2 produksi Sites. mainbareng.sqlite lama adalah database development, bukan backup cloud; sengaja tidak dibawa. Akun, acara, peserta, dan bukti lama belum berpindah. Jangan mematikan situs lama sebelum data yang diperlukan diamankan.

Untuk mempertahankan data: minta/export SQL database produksi dari lingkungan Sites serta seluruh objek R2 beserta key aslinya. Jika hanya tersedia akses tabel, perlu ekstraksi semua baris dan penyusunan INSERT; file bukti harus diekspor tersendiri. Token/sesi lama sebaiknya tidak dipindahkan. Hak akses Sites tidak sama dengan akun Cloudflare baru Anda. Bila export file/SQL tidak tersedia, hubungi penyedia hosting Sites; panduan ini tidak mengklaim dapat mengakses akun Cloudflare mereka.

Import ke database BARU: pilih salah satu (A) schema migrasi lalu data-only INSERT, atau (B) full SQL termasuk schema ke DB kosong. Jangan menjalankan keduanya karena tabel bentrok. Untuk B, baseline migrasi perlu direkonsiliasi sebelum migrasi berikutnya. Upload file R2 dengan key yang sama agar proof_key cocok. Contoh per file:

```powershell
npx wrangler r2 object put mainbareng-proofs/proofs/EVENT_ID/TICKET_ID --file=backups/bukti.jpg --remote
```

Backup database milik sendiri:

```powershell
New-Item -ItemType Directory -Force backups
npx wrangler d1 export mainbareng --remote --output=backups/mainbareng.sql
```

Backup R2 terpisah melalui alat S3-compatible dengan kredensial R2 milik sendiri. Simpan backup privat, termasuk bukti pembayaran. SQL saja tidak mencadangkan file.

## Troubleshooting

- npm tidak dikenal: instal Node LTS lengkap, restart terminal; `node local.mjs` bisa memakai Node yang sudah tersedia.
- API 404/502: cek destination rewrite di vercel.json dan URL Worker.
- API 403: SITE_ORIGIN harus sama persis dengan origin halaman, kemudian deploy Worker.
- no such table: migrasi belum diterapkan ke database yang dipakai (--local dan --remote berbeda).
- Binding/bucket tidak ditemukan: cek akun Wrangler, database_id, nama bucket.
- File belum muncul: peserta baru tampil setelah konfirmasi lunas; periksa halaman pengelola.

## Referensi resmi

- https://vercel.com/docs/project-configuration/vercel-json
- https://developers.cloudflare.com/workers/wrangler/commands/d1/
- https://developers.cloudflare.com/d1/reference/migrations/
- https://developers.cloudflare.com/r2/local-development/

Konfigurasi cloud berisi placeholder yang harus diisi setelah resource milik Anda dibuat. Ekspor tidak mengubah DNS atau situs produksi lama.
