<p align="center">
  <img src="static/hadirku-wordmark.png" width="220" alt="Hadirku">
</p>

# Hadirku Dashboard

Hadirku Dashboard adalah aplikasi web SvelteKit (client-side SPA) untuk manajemen, IT, dan HRD. Dari sini tim memantau kehadiran harian, menyetujui pengajuan izin dan lembur secara bertahap, mengatur atasan setiap karyawan, dan membuat laporan Excel. Seluruh data berasal langsung dari [Hadirku API](https://github.com/aribrilliantsyah/hadirku-api).

Masuk memakai akun Hadirku yang sama dengan aplikasi mobile. Menu samping dikelompokkan menurut hak akses akun; menu di luar hak akun tidak ditampilkan.

| Grup menu | Akses | Halaman | Endpoint utama |
| --- | --- | --- | --- |
| Saya | Semua karyawan | Beranda, Presensi saya, Pengajuan saya, Akun | `GET /attendance/today`, `GET /recap`, `POST /submissions`, `PUT /me/password` |
| Tim | Atasan (punya anggota tim) | Tim saya, Lembur tim | `GET /team`, `POST /submissions` dengan `user_id` |
| Persetujuan | Atasan, HRD tanpa atasan | Perlu persetujuan | `GET /approvals`, `GET /approvals/decided`, `POST /submissions/{id}/decision` |
| Kelola | HRD, Admin | Kehadiran hari ini, Rekap & laporan, Pengaturan kantor | `GET /attendance/monitor`, `POST /reports`, `GET /reports/{id}/export`, `PUT /office`, `PUT /holidays/{date}` |
| Sistem | Admin (IT) | Pengguna & atasan | `GET /users`, `POST /users`, `PUT /users/{id}`, `DELETE /users/{id}/device`, `PUT /users/{id}/password` |

## Yang bisa dilakukan

- **Semua karyawan:** absen masuk dan pulang (lokasi dari browser, WFH jika akun diizinkan), mengajukan izin dengan lampiran (serta lembur sendiri bagi yang tidak memiliki atasan atau memimpin tim), melihat tahap persetujuan, membatalkan pengajuan yang masih menunggu, memulai dan mengakhiri lembur yang disetujui, serta mengganti sandi.
- **Atasan:** memantau kehadiran tim hari ini, mengajukan lembur untuk satu atau beberapa anggota sekaligus, menyetujui atau menolak pengajuan yang tiba di tahapnya, serta meninjau riwayat keputusan.
- **HRD:** memberi persetujuan tahap akhir, memantau kehadiran harian lewat ringkasan status yang bisa diklik untuk menyaring karyawan, membuat rekap per periode cut-off lengkap dengan ringkasan periode, grafik keterlambatan harian, dan daftar laporan tersimpan untuk diunduh sebagai Excel, serta mengatur lokasi kantor, jam kerja, jatah cuti, jenis izin, dan hari libur.
- **Admin (IT):** melihat struktur atasan secara visual, menambah dan mengubah akun, memilih atasan langsung (atasan yang membentuk siklus tidak ditawarkan), mereset perangkat terdaftar, dan mengatur ulang sandi.

## Daftar data

Setiap tabel yang bisa bertambah banyak dibagi per halaman di server: pengajuan, persetujuan, lembur tim, anggota tim, kehadiran, pengguna, laporan tersimpan, dan hari libur. Di atas tabel ada kotak cari dan filter; di bawahnya ada rentang baris, nomor halaman, dan pilihan 10, 20, 50, atau 100 baris per halaman.

- Pencarian dikirim ke API 300 ms setelah berhenti mengetik dan mencari tanpa membedakan huruf besar kecil.
- Kata kunci, filter, urutan, dan halaman tersimpan di alamat halaman, jadi tampilan yang sama bisa dibagikan, dimuat ulang, atau dibuka lagi dengan tombol Kembali.
- Tombol status di Kehadiran dan Tim saya menampilkan jumlah dari server untuk semua karyawan yang cocok, bukan hanya baris di halaman itu.
- Bila filter tidak menemukan apa pun, tabel menawarkan **Hapus filter**.
- Memilih anggota untuk lembur dan memilih atasan langsung memakai daftar yang dicari di server dan memuat 20 baris berikutnya saat digulir, sehingga tetap cepat untuk ratusan karyawan.
- Tabel rekap sudah berupa satu snapshot, jadi kolomnya bisa diurutkan, dicari, dan dibagi per halaman langsung di browser.

## Struktur proyek & kontrak API

Detail seluruh endpoint, query parameter, payload, format respons, dan daftar kode galat tersedia di [docs/API_CONTRACT.md](docs/API_CONTRACT.md).

```text
src/
├── app.html                   Shell HTML utama (favicon, metadata)
├── app.css                    Token warna, tipografi, dan komponen gaya global
├── lib/
│   ├── api/                   HTTP client Bearer token, daftar endpoint /api/v2, pemetaan error
│   ├── services/              Fungsi pemanggilan API per domain (auth, attendance, submission, dll.)
│   ├── types/                 Kontrak tipe TypeScript request & response
│   ├── state/                 State reaktif Svelte 5 (session, PagedList, Resource, Action)
│   ├── utils/                 Formatter tanggal, jam kerja, durasi, inisial, dan label peran
│   └── components/            Komponen UI bersama (ui/), layout (layout/), dan domain (domain/)
└── routes/                    Halaman SvelteKit client-side (ssr = false)
```

## Menjalankan

Siapkan Node 26, pnpm 10, dan server [Hadirku API](https://github.com/aribrilliantsyah/hadirku-api) yang sedang berjalan.

```sh
pnpm install
cp .env.example .env # opsional, sesuaikan alamat API bila perlu
pnpm dev
```

Variabel lingkungan yang tersedia di [.env.example](.env.example):

- `API_PROXY` — Target proxy `/api` saat `pnpm dev` (bawaan: `http://127.0.0.1:8080`). Bisa juga dijalankan langsung, misalnya `API_PROXY=https://api.contoh.id pnpm dev`.
- `VITE_API_URL` — Base URL eksplisit Hadirku API untuk build produksi (kosongkan jika disajikan dari origin yang sama).

Perintah pemeriksaan dan pratinjau build:

```sh
pnpm check    # sinkronisasi SvelteKit dan pemeriksaan tipe (svelte-check)
pnpm preview  # pratinjau hasil build produksi secara lokal
```

## Deployment

Dashboard dibangun sebagai situs statis (single-page app) menggunakan `@sveltejs/adapter-static`.

```sh
VITE_API_URL=https://api.contoh.id pnpm build
```

Hasilnya ada di folder `build`. Sajikan dengan server statis apa pun dan arahkan alamat yang tidak dikenal ke `200.html`. Daftarkan origin dashboard di `WEB_ORIGINS` pada Hadirku API agar browser boleh memanggilnya. Jika dashboard dan API memakai domain yang sama (misalnya Caddy meneruskan `/api` ke API), `VITE_API_URL` boleh dikosongkan.

## Desain

File desain: [design/hadirku-dashboard.figcraft](design/hadirku-dashboard.figcraft) (dibuka dengan FigCraft), pemetaan komponen di [figcraft.connect.json](figcraft.connect.json), serta panduan warna, huruf, dan istilah di [design/DESIGN.md](design/DESIGN.md). Ikon memakai [Lucide](https://lucide.dev).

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
