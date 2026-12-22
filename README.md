<p align="center">
  <img src="static/hadirku-wordmark.png" width="220" alt="Hadirku">
</p>

# Hadirku Dashboard

Hadirku Dashboard adalah aplikasi web SvelteKit untuk manajemen, IT, dan HRD. Dari sini tim memantau kehadiran harian, memutuskan pengajuan izin dan lembur secara berjenjang, mengatur hierarki atasan, dan membuat laporan XLSX. Data berasal dari [Hadirku API](https://github.com/aribrilliantsyah/hadirku-api).

> Status: desain selesai, halaman belum dibangun. Proyek SvelteKit berisi token merek dan satu halaman awal.

## Desain

File desain: [design/hadirku-dashboard.figcraft](design/hadirku-dashboard.figcraft). Buka dengan FigCraft. Menu samping dikelompokkan menurut siapa yang boleh membukanya; menu di luar hak akun tidak ditampilkan.

| Grup menu | Akses | Halaman | Endpoint utama |
| --- | --- | --- | --- |
| Saya | Semua karyawan | Beranda, Presensi saya, Pengajuan saya | `GET /attendance/today`, `GET /attendance`, `POST /submissions` |
| Tim | Atasan (punya anggota tim) | Tim saya, Lembur tim | `GET /team`, `POST /submissions` dengan `user_id` |
| Persetujuan | Atasan, HRD | Antrean persetujuan | `GET /approvals`, `POST /submissions/{id}/decision` |
| Kelola | HRD, Admin | Kehadiran hari ini, Rekap & laporan, Kantor & kebijakan | `GET /attendance/monitor`, `GET /recap`, `POST /reports`, `PUT /office` |
| Sistem | Admin (IT) | Pengguna & hierarki | `GET /users`, `PUT /users/{id}`, `DELETE /users/{id}/device` |

### Semua karyawan

![Beranda](design/d1.png)
![Presensi saya](design/d8.png)
![Pengajuan saya](design/d9.png)

### Atasan

![Tim saya](design/d10.png)
![Lembur tim](design/d2.png)
![Antrean persetujuan](design/d3.png)

### HRD dan admin

![Kehadiran hari ini](design/d4.png)
![Rekap dan laporan](design/d5.png)
![Kantor dan kebijakan](design/d6.png)

### Admin (IT)

![Pengguna dan hierarki](design/d7.png)

Nama di desain berasal dari akun seed Hadirku API (`Pengguna Demo 01` sampai `20`) beserta contoh rantai atasannya. Angka di desain adalah contoh, bukan data produksi.

## Menjalankan

Siapkan Node 26 dan pnpm 10.

```sh
pnpm install
pnpm dev
pnpm check
```

Ikon memakai [Lucide](https://lucide.dev); pasang `@lucide/svelte` saat halaman pertama dibangun.
