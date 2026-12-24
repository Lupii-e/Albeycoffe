# Albey Coffe

## Coba di laptop

Gunakan Node.js 24 dan npm. Jalankan `npm ci` di instalasi baru, lalu `npm run dev -- --hostname 127.0.0.1 --port 3015`. Buka tiga tab di browser.

1. [Meja 05](http://127.0.0.1:3015/?meja=05) — pilih Kopi Susu Aren, Ice, tambah, buka keranjang, tulis catatan, lalu kirim.
2. [Dapur](http://127.0.0.1:3015/dapur) — ketuk bel untuk menguji dan mengaktifkan suara. Pilih Mulai Buat, cek status pelanggan, lalu Selesai & Antar. Lihat pesanan di Selesai. Batas hari memakai WIB.
3. [Admin](http://127.0.0.1:3015/admin) — coba ubah stok. Menu yang habis akan redup di layar pelanggan. Tambah atau edit menu, unggah gambar, dan atur grup varian dengan nama opsi unik. Harga dan foto bawaan adalah contoh.

Mode demo aktif saat menjalankan server pengembangan dengan kedua variabel Supabase kosong. SQLite menyimpan data di `.local/demo.db`. Halaman staf demo terbuka tanpa login. Perubahan muncul lewat pengecekan berkala setiap 1,2 detik.

Untuk uji HP di Wi-Fi privat, hentikan server dengan Ctrl+C, lalu jalankan `npm run dev -- --hostname 0.0.0.0 --port 3015`. Buka alamat Network dari terminal di laptop dengan akhiran /admin. Unduh QR Meja dari alamat tersebut supaya HP bisa menghubungi laptop. Gunakan jaringan tepercaya karena siapa pun yang bisa membuka server demo dapat mengedit menu. Wake Lock memerlukan browser yang mendukung dan konteks aman seperti HTTPS atau localhost.

## Sambungkan proyek Supabase kosong

1. Di SQL Editor jalankan [migrasi](supabase/migrations/202612240001_init.sql) sekali. Jalankan [data contoh](supabase/seed.sql) sekali bila ingin mencoba sembilan menu bawaan.
2. Aktifkan [Anonymous Sign-Ins](https://supabase.com/docs/guides/auth/auth-anonymous) agar pembeli mendapat sesi tanpa form login saat memesan. RLS membatasi status ke pemilik pesanan. Harga dan stok diperiksa ulang oleh fungsi place_order.
3. Buat dua akun dengan email dan kata sandi lewat Authentication → Users. Ganti email di bawah dengan alamat akun masing-masing lalu jalankan di SQL Editor. Pastikan kedua akun muncul dengan peran yang sesuai. Masuk kembali setelah mengubah peran.

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || jsonb_build_object('staff_role', case email
    when 'admin@example.com' then 'admin'
    when 'dapur@example.com' then 'kitchen'
  end)
where email in ('admin@example.com', 'dapur@example.com')
returning email, raw_app_meta_data->>'staff_role' as staff_role;
```

4. Salin [contoh konfigurasi](.env.example) ke `.env.local`. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY dari Connect di dashboard. Gunakan publishable key publik. Restart server. Data demo lokal tersimpan terpisah.
5. Uji pelanggan di jendela privat, dapur di satu browser, admin di browser lain. Uji juga unggah foto, status, akses staf, dan stok. Realtime berlangganan perubahan orders dan menus, dengan pengecekan ulang setiap 12 detik.

## Vercel

Jalankan `npm run typecheck` dan `npm run build`. Dari folder proyek jalankan `npx vercel`, hubungkan akun dan pilih proyek baru dengan preset Next.js. Tambahkan kedua variabel publik dari langkah 4 di pengaturan Environment Variables untuk Preview dan Production. Jalankan `npx vercel` lagi untuk memeriksa preview dengan konfigurasi aktif. Setelah uji tiga peran berhasil, jalankan `npx vercel --prod`.

Buka /admin lewat domain produksi. Buat dan unduh QR dari domain tersebut karena QR menyimpan alamat halaman yang sedang dibuka. Coba scan satu QR di HP menggunakan data seluler sebelum mencetak seluruh meja.
