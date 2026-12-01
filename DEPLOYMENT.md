# Status migrasi

UI dan backend ditargetkan ke Vercel. Cloudflare hanya D1 mainbareng dan R2 mainbareng-proofs. Konfigurasi non-secret ada pada ENVIRONMENT.example.

Kode Worker dan external rewrite sudah dihapus. Worker remote mainbareng-api masih aktif sampai Vercel berhasil diuji. Setelah siap, hapus hanya Worker dengan npx wrangler delete mainbareng-api; jangan hapus database/bucket. Worker dapat dideploy ulang dari commit sebelumnya bila diperlukan.

Masih menunggu autentikasi CLI Vercel dan kredensial D1/R2 untuk environment server, deployment, pengujian, dan penghapusan Worker remote. DNS dan Sites lama belum diubah.
