# Status migrasi

UI dan backend ditargetkan ke Vercel. Cloudflare hanya D1 mainbareng dan R2 mainbareng-proofs. Konfigurasi non-secret ada pada ENVIRONMENT.example.

UI dan API sudah aktif di https://mainbareng-tau.vercel.app. D1 write/read, R2 upload/read/delete, dan konfirmasi pembayaran telah diuji. Data uji sudah dibersihkan. Worker remote mainbareng-api sudah dihapus; D1/R2 dipertahankan. Worker dapat dideploy ulang dari commit lama jika perlu rollback.

Environment Production lengkap. Preview belum memiliki tiga secret akses cloud. Domain main.temanservices.cloud sudah ditambahkan pada Vercel, tetapi DNS masih menunjuk Sites lama. CLI meminta konfirmasi manual pengguna untuk mengganti record hidup. Ubah CNAME main dari custom-domains.chatgpt.site. menjadi 775f3f31f6cbc704.vercel-dns-017.com. Record ID: rec_b87cb6f4f4c017da75f37cdc. Situs Sites dan data lamanya belum dipindahkan atau dihapus.
