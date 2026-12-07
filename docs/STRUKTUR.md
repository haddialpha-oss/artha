# STRUKTUR ARTHA

Aplikasi Google Apps Script (web app). Semua file `.js` di `src/` dimuat ke satu ruang global,
jadi fungsi bisa saling memanggil lintas file. Frontend dirakit dari potongan HTML lewat `include()`.

## Backend (`src/`)
| File | Isi |
|---|---|
| `Main.js` | `doGet`, `include()` |
| `core/Config.js` | `APP_VERSION`, `SHEET_NAMES`, nama folder |
| `core/Workspace.js` | setup folder + database per guru, status setup, folder induk |
| `core/Util.js` | helper umum (lock, normalisasi teks, angka, cari baris) |
| `core/Database.js` | akses spreadsheet, inisialisasi semua sheet, pembaca baris |
| `core/Settings.js` | simpan/baca pengaturan sekolah & guru |
| `core/Media.js` | upload/hapus file Drive, cache gambar, pulihkan media |
| `core/Backup.js` | backup, restore, unduh backup |
| `modul/TahunAjaran.js` | tahun ajaran |
| `modul/Rombel.js` | rombel |
| `modul/Murid.js` | murid, mutasi |
| `modul/Kurikuler.js` | data kurikuler, master mapel |
| `modul/Pengorganisasian.js` | pengorganisasian pembelajaran |
| `modul/Penjadwalan.js` | jadwal |
| `modul/Presensi.js` | presensi harian |
| `modul/Kaih.js` | 7KAIH |
| `modul/Jurnal.js` | jurnal kelas |
| `modul/Kelengkapan.js` | TP intrakurikuler, DPL kokurikuler, kompetensi ekskul |
| `modul/Nilai.js` | nilai intra, ko, ekskul |
| `modul/Pembimbingan.js` | prestasi, bimbingan, panggilan ortu, home visit |
| `modul/Rapor.js` | rapor |
| `modul/Dokumen.js` | cover, struktur, denah, inventaris kelas |
| `modul/Dashboard.js` | data dashboard |

## Frontend (`src/Index.html` + `src/html/`)
- `Index.html`: kerangka halaman (sidebar, area konten, modal) + daftar `include`.
- `html/css/style.html`: seluruh CSS.
- `html/js/*.html`: satu file per modul. `00-inti` = modal, state, MENU, router, onboarding.
  Urutan `include` di `Index.html` = urutan eksekusi, jangan diubah sembarangan.

## Aturan kerja
- Satu modul = satu file backend + satu file frontend dengan nama yang sama.
- Fungsi privat berakhiran `_`. Tambahkan awalan modul bila nama berpotensi bentrok.
- Jangan commit data murid, backup, atau foto ke repo.
