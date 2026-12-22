# Hadirku: arah desain

Pembacaan: aplikasi presensi karyawan kantor di Indonesia (mobile, dipakai sekali dua kali sehari, sering di luar ruangan) dan dashboard kerja untuk HRD, IT, dan manajemen. Dial: ENERGY 2 / RHYTHM 2 / MOTION 1.

## Warna
| Nama | Hex | Peran |
| --- | --- | --- |
| Biru Hadirku | #1A54E6 | Diambil dari logo README. Satu aksen: panel hari ini dan aksi utama. |
| Tinta | #0E1627 | Dari wordmark "Hadir". Teks utama, tombol pulang. |
| Kabut | #F1F4F9 | Latar aplikasi, dingin agar biru logo tetap paling terang. |
| Garis | #DCE2EC | Pemisah dan tepi input. |
| Kuning tua | #9A4A00 / #FDF0DC | Hanya status terlambat dan menunggu. |
| Merah | #B4232B / #FBE5E6 | Hanya galat dan "belum absen". |

## Huruf
Plus Jakarta Sans, satu keluarga. Dirancang untuk Jakarta oleh Tokotype; bentuknya membulat seperti wordmark Hadirku. Skala: 12, 14, 16, 21, 24, 36, 48. Bobot: Regular untuk isi, SemiBold untuk label, ExtraBold untuk jam dan judul. Tanpa huruf kapital semua, tanpa label kecil di atas judul.

## Motif
Batang membulat pada huruf H di logo menjadi bilah jam kerja: pil horizontal 08.00 sampai 17.00 dengan penanda jam sekarang. Muncul di beranda mobile dan di baris karyawan dashboard. Centang logo hanya dipakai saat absen berhasil.

## Tata letak
- Mobile: panel biru penuh di atas (satu titik fokus: jam dan tombol absen), lembar putih di bawahnya. Rata kiri.
- Dashboard: sidebar memakai wordmark; halaman disusun dari keputusan yang diambil (siapa yang perlu dihubungi, pengajuan mana yang diputuskan), bukan baris kartu statistik.

## Keputusan yang direvisi dari draf pertama
- Hijau dan latar krem dibuang: tidak berasal dari logo dan termasuk palet bawaan AI.
- String meta yang digabung titik tengah ("A · B") diganti baris terpisah.
- Nama karyawan memakai akun contoh `users.json` (Pengguna Demo 01–20) dan kantor `Kantor Demo` radius 50 m, bukan nama karangan.
- Tema terang saja: dipakai di luar ruangan pada siang hari, dan logo resmi berlatar biru terang.

## Istilah
Pakai istilah yang umum di kantor Indonesia, bukan terjemahan kata per kata.

| Pakai | Hindari |
| --- | --- |
| Jatah cuti | Saldo cuti, sisa cuti |
| Perlu persetujuan | Antrean persetujuan |
| Tahap persetujuan, bertahap | Langkah, rantai, berjenjang |
| Struktur atasan, atasan | Hierarki |
| Tanpa keterangan | Belum ada kabar |
| Terdaftar, reset perangkat | Terikat, lepas perangkat |
| Pengaturan kantor | Kantor & kebijakan |
| Excel | XLSX (di layar) |
