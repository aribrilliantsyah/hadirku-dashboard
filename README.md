<p align="center">
  <img src="static/hadirku-wordmark.png" width="220" alt="Hadirku">
</p>

# Hadirku Dashboard

Hadirku Dashboard adalah aplikasi web SvelteKit untuk manajemen, IT, dan HRD. Dari sini tim memantau kehadiran harian, menyetujui pengajuan izin dan lembur secara bertahap, mengatur atasan setiap karyawan, dan membuat laporan Excel. Data berasal dari [Hadirku API](https://github.com/aribrilliantsyah/hadirku-api).

Masuk memakai akun Hadirku yang sama dengan aplikasi mobile. Menu samping dikelompokkan menurut siapa yang boleh membukanya; menu di luar hak akun tidak ditampilkan.

| Grup menu | Akses | Halaman | Endpoint utama |
| --- | --- | --- | --- |
| Saya | Semua karyawan | Beranda, Presensi saya, Pengajuan saya, Akun | `GET /attendance/today`, `GET /recap`, `POST /submissions`, `PUT /me/password` |
| Tim | Atasan (punya anggota tim) | Tim saya, Lembur tim | `GET /team`, `POST /submissions` dengan `user_id` |
| Persetujuan | Atasan, HRD tanpa atasan | Perlu persetujuan | `GET /approvals`, `GET /approvals/decided`, `POST /submissions/{id}/decision` |
| Kelola | HRD, Admin | Kehadiran hari ini, Rekap & laporan, Pengaturan kantor | `GET /attendance/monitor`, `POST /reports`, `GET /reports/{id}/export`, `PUT /office`, `PUT /holidays/{date}` |
| Sistem | Admin (IT) | Pengguna & atasan | `GET /users`, `POST /users`, `PUT /users/{id}`, `DELETE /users/{id}/device` |

## Yang bisa dilakukan

- **Semua karyawan:** absen masuk dan pulang (lokasi dari browser, WFH jika akun diizinkan), mengajukan izin dengan lampiran, melihat tahap persetujuan, membatalkan pengajuan yang masih menunggu, memulai dan mengakhiri lembur yang disetujui, serta mengganti sandi.
- **Atasan:** melihat kehadiran tim hari ini, mengajukan lembur untuk satu atau beberapa anggota sekaligus, lalu menyetujui atau menolak pengajuan yang tiba di tahapnya.
- **HRD:** memberi persetujuan tahap akhir, memantau siapa yang belum absen, membuat rekap per periode cut-off dan mengunduhnya sebagai Excel, mengatur lokasi, jam kerja, jatah cuti, jenis izin, dan hari libur.
- **Admin (IT):** menambah dan mengubah akun, memilih atasan langsung (atasan yang membentuk siklus tidak ditawarkan), mereset perangkat, dan mengatur ulang sandi.

## Daftar data

Setiap tabel yang bisa bertambah banyak dibagi per halaman di server: pengajuan, persetujuan, lembur tim, anggota tim, kehadiran, pengguna, laporan tersimpan, dan hari libur. Di atas tabel ada kotak cari dan filter; di bawahnya ada rentang baris, nomor halaman, dan pilihan 10, 20, 50, atau 100 baris per halaman.

- Pencarian dikirim ke API 300 ms setelah berhenti mengetik dan mencari tanpa membedakan huruf besar kecil.
- Kata kunci, filter, urutan, dan halaman tersimpan di alamat halaman, jadi tampilan yang sama bisa dibagikan, dimuat ulang, atau dibuka lagi dengan tombol Kembali.
- Tombol status di Kehadiran dan Tim saya menampilkan jumlah dari server untuk semua karyawan yang cocok, bukan hanya baris di halaman itu.
- Bila filter tidak menemukan apa pun, tabel menawarkan **Hapus filter**.
- Memilih anggota untuk lembur dan memilih atasan langsung memakai daftar yang dicari di server dan memuat 20 baris berikutnya saat digulir, sehingga tetap cepat untuk ratusan karyawan.
- Tabel rekap sudah berupa satu snapshot, jadi kolomnya bisa diurutkan dan dicari langsung di browser.

## Menjalankan

Siapkan Node 26, pnpm 10, dan Hadirku API yang berjalan.

```sh
pnpm install
pnpm dev
```

Saat pengembangan, Vite meneruskan `/api` ke `http://127.0.0.1:8080`. Untuk API di alamat lain, jalankan `API_PROXY=https://api.contoh.id pnpm dev`.

Periksa tipe dengan `pnpm check`.

## Deployment

Dashboard dibangun sebagai situs statis (single-page app).

```sh
VITE_API_URL=https://api.contoh.id pnpm build
```

Hasilnya ada di folder `build`. Sajikan dengan server statis apa pun dan arahkan alamat yang tidak dikenal ke `200.html`. Daftarkan origin dashboard di `WEB_ORIGINS` pada Hadirku API agar browser boleh memanggilnya. Jika dashboard dan API memakai domain yang sama (misalnya Caddy meneruskan `/api` ke API), `VITE_API_URL` boleh dikosongkan.

## Desain

File desain: [design/hadirku-dashboard.figcraft](design/hadirku-dashboard.figcraft), dibuka dengan FigCraft. Arah warna, huruf, dan istilah ada di [design/DESIGN.md](design/DESIGN.md). Ikon memakai [Lucide](https://lucide.dev).

### Semua karyawan

![Beranda](design/d1.png)
![Presensi saya](design/d8.png)
![Pengajuan saya](design/d9.png)

### Atasan

![Tim saya](design/d10.png)
![Lembur tim](design/d2.png)
![Perlu persetujuan](design/d3.png)

### HRD dan admin

![Kehadiran hari ini](design/d4.png)
![Rekap dan laporan](design/d5.png)
![Pengaturan kantor](design/d6.png)

### Admin (IT)

![Pengguna dan atasan](design/d7.png)

Nama di desain berasal dari akun contoh Hadirku API (`Pengguna Demo 01` sampai `20`) beserta contoh atasannya. Angka di desain adalah contoh, bukan data produksi.
