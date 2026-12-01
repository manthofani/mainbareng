# MainBareng — Vercel + Cloudflare storage

Arsitektur: browser → Vercel (UI statis dan Node.js Functions) → Cloudflare D1 melalui REST API dan R2 melalui S3 API. Domain aplikasi dipasang di Vercel. Cloudflare Worker tidak diperlukan dalam arsitektur baru.

## Lokal
Instal Node.js 24 LTS dan jalankan npm install, lalu npm run dev. Buka http://localhost:8787; kelola melalui /?kelola. SQLite dan bukti lokal tersimpan di .local, diabaikan Git. Untuk uji dengan cloud: vercel env pull lalu npm run dev:cloud setelah environment dikonfigurasi.

## Deploy Vercel
Import repository manthofani/mainbareng, Framework Other, output public, tanpa build command. Isi seluruh environment dari ENVIRONMENT.example pada Vercel. Token dan key hanya di server, jangan di Git atau public.

CF_D1_API_TOKEN: token Cloudflare dengan permission Account D1 Edit untuk akun Anda. R2_ACCESS_KEY_ID dan R2_SECRET_ACCESS_KEY: kredensial Object Read & Write terbatas bucket mainbareng-proofs. Nilai non-secret CF_ACCOUNT_ID, CF_D1_DATABASE_ID, R2_BUCKET_NAME sudah tercantum pada contoh. OAuth Wrangler tidak dipakai sebagai token produksi.

Pasang main.temanservices.cloud di Vercel Domains setelah deployment teruji dan gunakan record DNS yang ditunjukkan Vercel. Git push akan memperbarui UI dan API setelah repository terhubung. Batas bukti sekarang 4 MB agar multipart muat dalam batas default 4.5 MB Vercel Functions.

## Kode dan schema
public berisi HTML/CSS/JavaScript native tanpa framework. api/[...path].js adalah Vercel Function, api.mjs berisi business logic dan cloud-storage.mjs adapter D1/R2. local.mjs menyediakan server development offline. DDL lengkap ada di migrations/0001_schema.sql.

owners: email PK, salt, hash PBKDF2 SHA256. sessions: token PK, email, expires. events: id PK, owner, title, venue, starts, price, positions, bank, account, holder, invite_code unik, event_type, venue_link, is_public, keeper_price. guests: id PK, event, name, role, sender, status, teammates JSON, proof_key, proof_name, proof_type. Relasi logis owners→events→guests, tanpa foreign key fisik. R2 memakai key proofs/event-id/ticket-id dan tetap private.

Pembayaran transfer manual: submit bukti menghasilkan pending; pembuat mengonfirmasi paid. Hadir belum menulis DB. Registrasi pembuat tersedia publik. Pengelolaan membutuhkan login cookie HttpOnly/SameSite; password PBKDF2 100000 iterasi.

## Migrasi dan backup
D1 mainbareng dan R2 mainbareng-proofs sudah dibuat. Schema remote sudah diterapkan, jangan ulang create. Perubahan schema: tambahkan SQL bernomor baru, npm run db:remote. wrangler.jsonc dipertahankan untuk administrasi storage, bukan hosting.

Data produksi Sites lama belum dipindahkan. SQL dan seluruh objek bukti harus diekspor dari penyedia lama lalu diimpor dengan key asli. Jangan menganggap database lokal sebagai backup produksi. Backup D1: buat folder backups lalu npx wrangler d1 export mainbareng --remote --output=backups/mainbareng.sql. Backup R2 terpisah memakai alat S3-compatible. Jangan commit backup atau kredensial.

## Referensi
https://vercel.com/docs/functions/runtimes/node-js
https://vercel.com/docs/functions/limitations
https://developers.cloudflare.com/d1/
https://developers.cloudflare.com/r2/api/s3/
