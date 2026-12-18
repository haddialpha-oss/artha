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
| `core/KatalogMapel.js` | katalog mapel gabungan (91 nama) + penggabung ke `MasterMapel` |
| `core/Media.js` | upload/hapus file Drive, cache gambar, pulihkan media |
| `core/Backup.js` | backup, restore, unduh backup |
| `modul/PerencanaanCP.js` | Elemen & CP, Analisis CP-TP-ATP, penyusun dokumen ATP (kunci: mapel + fase) |
| `modul/Program.js` | Program Tahunan (Prota) dan Program Semester (Promes) |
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
- `html/js/peserta-mapel.html`: aturan "siapa peserta mapel" (agama, murid tertentu), cara penilaian efektif per mapel, dan peringatan peserta. Dipakai Data Kurikuler, Penilaian, dan Rapor.
- `html/js/peran-rombel.html`: peran guru per rombel (Wali Kelas / Guru Kelas / Guru Mapel) untuk sebutan di rapor dan dokumen.
- `html/js/ttd-dokumen.html`: blok tanda tangan bersama dokumen perencanaan (status Guru Mata Pelajaran / Guru Kelas / Wali Kelas) dan format tanggal.
- `html/js/prota.html` + `promes.html`: Program Tahunan dan Program Semester (Promes memakai potongan dokumen dari prota.html).
- `html/js/atp.html`: ATP Info Tabel dan Info Grafis (satu data, dua tampilan; cetak lewat window.print()).
- `html/js/elemen-cp.html` + `analisis-cp.html`: Perencanaan Pembelajaran (berbagi `cpState`).
- `html/js/*.html`: satu file per modul. `00-inti` = modal, state, MENU, router, onboarding.
  Urutan `include` di `Index.html` = urutan eksekusi, jangan diubah sembarangan.

## Aturan kerja
- Satu modul = satu file backend + satu file frontend dengan nama yang sama.
- Fungsi privat berakhiran `_`. Tambahkan awalan modul bila nama berpotensi bentrok.
- Jangan commit data murid, backup, atau foto ke repo.

## Warna (tema Indigo nusantara)
Semua warna utama ada di `:root` pada `src/html/css/style.html`. Ubah di sana untuk ganti tema.

| Variabel | Nilai | Fungsi |
|---|---|---|
| `--brand-frame` | `#5B52B0` | latar sidebar, tombol utama |
| `--brand-dark` | `#433B94` | judul, teks aksen |
| `--brand-light` | `#8A82D6` | scrollbar, hover |
| `--brand-soft` | `#EEECFA` | latar lembut |
| `--brand-pill` | `#DDD9F4` | lencana |
| `--slate-btn` / `-hover` | `#4A4F7A` / `#3A3E63` | tombol sekunder |

Warna hijau/merah/kuning yang tersisa sengaja dipertahankan karena bermakna status (hadir, sukses, peringatan, bahaya).

## Pengujian
`tests/helpers/sheet-mock.js` = sheet tiruan yang MENIRU konversi otomatis Google Sheets (angka murni jadi bilangan, "1/2" jadi tanggal, "=" jadi rumus) kecuali kolom berformat teks. Semua uji yang menyentuh sheet memakainya.
`tests/sheets-coercion.test.js` mengaudit sheet baru terhadap konversi itu.
`tests/helpers/program-backend.js` menyediakan backend asli di atas sheet tiruan untuk uji tampilan (data PAI Fase F milik pengguna).
```
npm install
npm test
```
`tests/backend.test.js`, `kurikuler`, `peserta`, `rombel-peran`, `atp`, dan `program` menguji logika backend dengan sheet tiruan. `tests/frontend.test.js`, `kurikuler-form`, `penilaian-rapor`, `atp`, dan `program-ui` menguji tampilan dengan jsdom.
Jalankan sebelum `clasp push` setiap kali mengubah modul.
