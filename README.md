# VANTA — MVBP Minggu 13

Versi pengembangan berdasarkan sketsa Tugas 10 dan keputusan arsitektur Tugas 11.

## A. Prinsip produk yang dipertahankan

- Lima layar utama: Beranda/Akses Tiket, Scan QR, Detail Pesanan, Status Laundry, Notifikasi.
- Mahasiswa tidak wajib membuat akun dan melacak melalui ID Tiket.
- Petugas harus login untuk membuat tiket dan memperbarui status.
- Status: Diterima → Diproses → Selesai → Diambil.
- Detail publik tidak menampilkan nama pelanggan, NIM, atau data berlebih.
- WhatsApp opsional dan hanya setelah persetujuan eksplisit. Penyedia WhatsApp belum dipilih, jadi integrasi belum diaktifkan.
- Model bisnis B2B: LaundryUNAI calon pembayar; mahasiswa tidak dikenai biaya tambahan. Rp2.000/mahasiswa/bulan tetap hipotesis.
- Data lokal contoh VNT-00125 dan VNT-00126 adalah data demonstrasi, bukan pesanan LaundryUNAI sungguhan.

## B. Menjalankan lokal

1. Install Node.js LTS dari https://nodejs.org
2. Ekstrak ZIP lalu buka folder ini di VS Code.
3. Buka Terminal > New Terminal.
4. Jalankan `npm install`.
5. Jalankan `npm run dev`.
6. Buka http://localhost:3000.

Mode demo mahasiswa dapat dijalankan tanpa Supabase. Demo menggunakan data contoh statis, bukan penyimpanan bersama. Panel petugas memerlukan Supabase.

## C. Mengaktifkan Supabase

1. Buat project di https://supabase.com.
2. Buka SQL Editor dan jalankan seluruh isi `supabase/schema.sql`.
3. Buka Project Settings > API. Salin Project URL dan anon/public key.
4. Salin `.env.example` menjadi `.env.local` di root proyek.
5. Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
6. Restart server (`Ctrl+C`, lalu `npm run dev`).
7. Authentication > Users > Add user: buat akun petugas dengan email/password.
8. Ambil UUID user tersebut, lalu jalankan SQL berikut dengan UUID dan nama yang benar:
   `insert into public.staff_profiles(user_id,display_name,role) values ('UUID_USER','Nama Petugas','admin');`
9. Login melalui `/staff`.

Untuk menggunakan formulir daftar pelanggan di `/register`, aktifkan **Allow new users to sign up** di pengaturan Supabase Authentication. Jika pendaftaran publik tidak diinginkan, formulir daftar memang akan ditolak oleh Supabase. Akun petugas tetap dibuat oleh admin melalui Authentication > Users.

Jangan pernah menaruh service_role key di browser, `.env.local` yang dibagikan, atau GitHub. Gunakan hanya Project URL dan anon/public key pada variabel `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## D. Peta halaman

- `/` — Beranda / Akses Tiket.
- `/scan` — kamera QR (butuh HTTPS atau localhost dan izin kamera) serta input manual.
- `/ticket/VNT-00125` — Detail Pesanan.
- `/status/VNT-00125` — Status Laundry.
- `/notifications` — contoh notifikasi dalam mode demo.
- `/privacy` — pemberitahuan privasi rancangan.
- `/feedback` — formulir masukan; mode demo menyimpan lokal, mode Supabase menyimpan tabel feedback.
- `/staff` — login petugas, membuat tiket, melihat daftar, mengubah status.

## E. Batas implementasi yang jujur

- QR scanner menggunakan kamera perangkat; QR perlu berisi URL Vanta yang mengarah ke `/ticket/KODE`.
- Belum ada vendor WhatsApp/API yang dipilih, sehingga pesan WhatsApp belum dikirim. Jangan menganggap halaman notifikasi sebagai pesan WhatsApp terkirim.
- Belum ada gateway pembayaran/penagihan; kartu harga hanya menjelaskan hipotesis B2B, bukan fitur transaksi.
- Mode demo tidak menyinkronkan data antar perangkat. Untuk data bersama, konfigurasi Supabase.
- Skema ini adalah dasar MVP akademik, bukan audit keamanan/sertifikasi kepatuhan. Sebelum pilot: uji RLS, pembatasan percobaan ID tiket, retensi/penghapusan, backup, kanal privasi, lokasi pemrosesan, dan ketentuan vendor.

## F. Uji dasar sebelum Minggu 14

1. Alur inti minimal tiga kali oleh tiga anggota.
2. Kode kosong, tidak valid, dan input panjang.
3. Desktop dan minimal satu ponsel.
4. Jaringan lambat/terputus.
5. Pastikan anon tidak bisa membaca daftar tiket; dua pengguna/petugas tidak bisa mengakses data tanpa kewenangan.
6. Catat hasil aktual; jangan mengisi hasil pengujian yang belum dilakukan.

## G. Hubungan dengan referensi kelompok

- Tugas 3/4: fokus beachhead pengguna LaundryUNAI dan masalah mencari status cucian.
- Tugas 6: minimisasi data, persetujuan, retensi, dan hak privasi.
- Tugas 7/8/9: model B2B, KPI, asumsi harga dan LTV sebagai hipotesis.
- Tugas 10: lima layar dan navigasi prototype sebagai dasar UI.
- Tugas 11: Next.js, Supabase PostgreSQL, Vercel, ID Tiket, autentikasi petugas, status dan audit.
- Minggu 13: irisan vertikal yang dapat didemonstrasikan, bukan sekadar lapisan UI.
