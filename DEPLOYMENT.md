# Deployment Cloudflare milik pengguna

- Worker: https://mainbareng-api.manthofani4try.workers.dev
- D1: mainbareng (APAC), ID 105ae9af-ac27-4b1c-ba89-2f18ddc67aa1, binding DB
- R2: mainbareng-proofs, binding BUCKET; tidak dibuat public
- Schema 0001_schema.sql sudah diterapkan pada database remote baru.
- Vercel rewrite sudah menunjuk URL Worker tersebut.
- SITE_ORIGIN: https://main.temanservices.cloud

Data dan akun dari Sites lama belum dipindahkan. Database ini baru. Situs lama dan DNS belum diubah. Worker juga menyajikan frontend sehingga dapat diuji langsung pada URL di atas. Pengelolaan: /?kelola.

README berisi tutorial instalasi dari nol. Langkah create database/bucket dan penggantian placeholder sudah selesai untuk konfigurasi ini, jangan diulang. Login Wrangler sudah dilakukan pada komputer ini; token tersimpan di konfigurasi pengguna, bukan repository.

Untuk deployment frontend: import repository ini ke Vercel, Framework Other, output public, tanpa build command. Untuk menggunakan domain vercel.app, ubah SITE_ORIGIN sesuai origin tepatnya lalu deploy Worker kembali. Atau pasang domain main.temanservices.cloud pada Vercel dan ubah DNS setelah siap migrasi.

Perubahan backend: npm run deploy:api. Migrasi berikutnya: tambahkan SQL bernomor baru, lalu npm run db:remote. Jangan mengubah migrasi yang sudah diterapkan.
