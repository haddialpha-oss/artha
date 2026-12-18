# DESAIN DATA ARTHA (penyatuan ANGULA + ARUNDA)

Status: usulan, menunggu persetujuan. Simpan di `docs/DESAIN-DATA.md`.

## 1. Prinsip
1. **Satu data induk, satu kali input.** Profil, rombel, murid, dan mapel hanya diinput sekali.
2. **Transaksi memakai ID, bukan nama.** ARUNDA menyimpan rombel dan murid sebagai teks nama
   (dan menolak nama murid ganda). ARTHA memakai `KelasID` dan `MuridID` seperti ANGULA.
3. **Perencanaan mapel memakai (NamaMapel, Fase).** CP, ATP, Prota, dan Promes berlaku per mapel dan fase,
   bukan per rombel, jadi kuncinya tetap seperti di ARUNDA. Nama mapel dipilih dari daftar, bukan diketik bebas.
4. **Fitur tidak terikat peran.** Semua menu selalu tersedia.

## 2. Pemetaan data induk

| Data | ANGULA | ARUNDA | Keputusan ARTHA |
|---|---|---|---|
| Profil sekolah dan guru | sheet `Settings` (key-value) | `Profil_Sekolah_Guru` (26 kolom) | Pakai `Settings`. Tambah kunci `TempatTTD`, `TanggalTTD`, `EmailGuru`. |
| Rombel | `Rombel` (ID, NamaKelas, Fase, Tingkat, ...) | `Data_Rombel` (nama, fase, tingkat) | Pakai `Rombel`. `Data_Rombel` dibuang. |
| Format fase | `Fase A` | `A` | Standar `Fase A`. Helper `faseKode_()` menyeragamkan keduanya. |
| Murid | `Murid` (ID, KelasID, 30 kolom) | `Data_Murid` (kunci nama rombel + nama) | Pakai `Murid`. Kolom kebutuhan khusus sudah ada (`JenisKebutuhanKhusus`). |
| Katalog mapel | `MasterMapel` (ID, NamaMapel, Kategori, Sumber) | `Database_Mapel` (+/- 100 nama, Default/Custom) | Gabung ke `MasterMapel`. Nama dari ARUNDA yang belum ada ditambahkan. Kategori: Standar, SLB, Keterampilan, Muatan lokal, Custom. |
| Mapel yang diajar | `Kurikuler` (Jenis Intrakurikuler, Fase, Tingkat, JP) | `Data_Mapel` (mapel, fase, menit/JP, JP/minggu, menit/pertemuan) | Pakai `Kurikuler`. Satu baris per **mapel + tingkat**. Saat menambah mapel, guru mencentang beberapa tingkat sekaligus dan sistem membuat satu baris per tingkat (yang sudah ada dilewati). Kolom baru: `MenitPerJP` (saran otomatis: Fase A-C 35, D 40, E-F 45), `JPPerMinggu`, `JPPerPertemuan`. `MenitPerPertemuan` = MenitPerJP x JPPerPertemuan (dihitung otomatis). Pertemuan per minggu = JPPerMinggu / JPPerPertemuan. |

## 3. Data perencanaan (kunci: NamaMapel + Fase)
Dipindahkan dari ARUNDA hampir apa adanya, dengan nama sheet berawalan modul:
`ElemenCP`, `AnalisisCPATP`, `ProgramTahunan`, `ProgramSemester`, `IndikatorTP`.

## 4. Data transaksi (kunci: KelasID + MuridID)
| Sheet baru | Asal | Catatan |
|---|---|---|
| `PresensiMapel` | `Data_Presensi` | Per pertemuan per mapel. Presensi harian wali kelas ANGULA tetap terpisah. |
| `JurnalMengajar` | `Data_Jurnal` | Jam ke, mapel, pembahasan. Jurnal kelas ANGULA tetap terpisah. |
| `NilaiMapel` | `Data_Nilai` | Keputusan penyatuan dengan nilai rapor ANGULA ditunda ke tahap 3.6. |
| `AsesmenSLB` dan turunannya | `Asesmen_*`, `Data_Indikator_TP` | Modul opsional, aktif lewat Pengaturan. |

## 5. Kode bersama (dibawa dari ARUNDA ke `core/`)
Sudah lebih matang di ARUNDA: `deleteRowsBatch_`, `cmpKode_`, `str_` (Date ke teks),
`trashFileQuietly_`, validasi unggah gambar (MIME dan batas 5 MB), batas ukuran restore,
dan `withLock_` yang mengembalikan pesan ramah saat sibuk.

Nama yang bentrok dan harus diputuskan: `withLock_`, `uploadFile`, `getSetupStatus`,
`doGet`, `getDashboardStats` vs `getDashboardData`, `saveProfilData` vs `saveSettings`.
Aturan: versi ANGULA dipertahankan sebagai induk, kelebihan versi ARUNDA digabungkan ke dalamnya.

## 6. Menu baru
- **PERENCANAAN PEMBELAJARAN:** Elemen dan CP, Analisis CP-TP-ATP, ATP (tabel dan grafis), Prota, Promes, KKTP, RPM.
- **PEMBELAJARAN MAPEL:** Presensi Mapel, Jurnal Mengajar, Penilaian Mapel.
- **SLB (opsional):** Asesmen, Indikator TP, Kesiapan Fase, RPM SLB, PPI.

## 6b. Keputusan desain (hasil diskusi)
- Tingkat: kotak centang saat tambah (satu baris per tingkat); saat edit tetap satu tingkat.
- Analisis CP-TP-ATP tetap per (mapel, fase); kolom Kelas pada TP memilih tingkatnya.
- Urutan mapel di pemilih Perencanaan = urutan input di Data Kurikuler, dikelompokkan per fase.
- Tab Intrakurikuler di Kelengkapan Kurikuler dipertahankan sementara. Rencana: (1) tetap, (2) tombol "Ambil TP dari Analisis" setelah 3.3, (3) TP per semester otomatis dari Promes setelah 3.4. Input manual tetap ada sebagai cadangan.

## 6c. Peserta mapel dan cara penilaian (keputusan hasil diskusi)
Masalah: dalam satu kelas, sebagian mapel hanya diikuti sebagian murid (contoh: Pendidikan Agama per agama,
mapel pilihan, program SLB). Dua pengaturan independen pada tiap mapel Intrakurikuler:

| Isian (kolom Kurikuler) | Nilai | Arti |
|---|---|---|
| `PesertaMode` | `Semua` (default) | seluruh murid kelas |
| | `Agama` + `PesertaAgama` | murid beragama itu (Islam, Kristen, Katolik, Buddha, Hindu, Khonghucu, Kepercayaan) |
| | `Tertentu` | murid yang dicentang per rombel, disimpan di sheet `PesertaMapel` (KurikulerID, KelasID, MuridID) |
| `CaraPenilaian` | `TP` | nilai harian per TP, STS, SAS (kolom NilaiTPJson, STS, SAS, DeskripsiTP) |
| | `NilaiAkhir` | nilai akhir + deskripsi saja (kolom NilaiMapel, DeskripsiMapel), untuk mapel yang nilainya dari guru lain |
| | kosong | data lama: mengikuti setelan Penugasan di Profil (Wali Kelas = NilaiAkhir, selainnya = TP) |

- Mapel agama di katalog otomatis berpeserta murid agamanya (tebakan dari nama, bisa diubah).
- `Tertentu` disimpan per rombel (bukan di baris Kurikuler) karena Kurikuler berlaku lintas tahun ajaran sedangkan rombel per tahun.
- Satu fungsi inti `muridPesertaMapel_(item, muridList, pesertaList)` (html/js/peserta-mapel.html) dipakai semua modul.
- Skenario: PAI diajar sendiri (Agama Islam, TP) | PAK nilai dari guru lain (Agama Kristen, NilaiAkhir) | PAK dibuat sendiri (Agama Kristen, TP).
- 3.2d (selesai): Penilaian dan Rapor memakai fungsi ini dan mode per mapel. Rapor menghitung daftar mapel PER MURID.
  Peringatan: murid tanpa agama, agama tanpa mapel, mapel "Tertentu" tanpa peserta.
- Peran guru per rombel: kolom `PeranGuru` pada sheet Rombel ('Wali Kelas' | 'Guru Kelas' | 'Guru Mapel'; kosong = ikut
  Penugasan di Profil, yang kini disebut "Penugasan Bawaan"). Menentukan sebutan pada rapor dan dokumen.
- Tautan mapel -> rombel (`getKKMapelIntraForRombel`): fase DAN tingkat harus cocok; sisi yang kosong tidak membatasi.
  (Dulu "tingkat ATAU fase" sehingga mapel tingkat lain yang belum punya rombel ikut tampil di kelas lain.)

## 6d. Catatan SLB (DITUNDA ke tahap 3.7)
Pada SLB tingkat tidak terikat fase: murid kelas VI bisa mempelajari Fase A. Dampaknya:
- Form Rombel dan Data Kurikuler membatasi pilihan tingkat menurut fase (TINGKAT_BY_FASE): Fase A + kelas VI belum bisa dipilih.
- Tautan mapel -> rombel mensyaratkan fase dan tingkat cocok.
- Belum ada fase belajar per murid (sheet Murid tidak punya kolom fase).
Yang TIDAK terganggu: Elemen & CP dan Analisis (kunci mapel + fase), serta Peserta mapel.
Rencana: rombel `JenisSekolah` SLB melonggarkan batas tingkat-fase; tambah `FaseBelajar` per murid (hasil Asesmen Fase dari ARUNDA);
tambah mode Peserta "Fase belajar murid" (murid yang FaseBelajar-nya = fase mapel, lintas kelas). Kosongnya fase/tingkat
pada tautan mapel -> rombel sudah tidak membatasi, jadi kait ini sudah tersedia.

## 6e. Dokumen ATP (3.3)
Satu fungsi murni `atpSusun_()` menyusun dokumen dari hasil Analisis; dipakai tabel dan grafis.
- Dua urutan yang SENGAJA berbeda. Kolom TP = turunan CP: elemen mengikuti urutan Data Elemen & CP, TP mengikuti urutan
  di halaman Analisis, kode TP = `noElemen.noTP` (mis. 2.3). Kolom ATP = seluruh TP diurutkan ulang menurut No Urut TP
  (= urutan guru mengajar, lintas elemen dan tingkat), diberi label No Urut dan menyebut elemennya.
  (Versi 0.6.0-0.6.1 ikut mengurutkan elemen dan TP menurut No Urut sehingga kedua kolom tampak identik: dikoreksi.)
- Elemen tanpa TP dan TP tanpa teks tidak dimuat; elemen yang dimuat dinomori ulang 1..n menurut urutannya.
- TP yang belum diberi No Urut TIDAK masuk alur (ATP) dan diperingatkan (ARUNDA menganggapnya nomor 0 sehingga tampil paling awal).
- TP milik elemen yang sudah dihapus tidak dimuat dan diperingatkan (dikelola lewat kartu "TP dari elemen yang sudah tidak ada" di Analisis).
- Kolom KET pada tabel diisi kelas (tingkat) butir ATP; di ARUNDA kosong. Info Grafis: No Urut -> TP -> Elemen -> Kelas.
- Identitas dokumen dari Profil: NamaSekolah, NamaGuru, NIP, NamaKepsek, NIPKepsek, TempatTTD, TanggalTTD, TahunAjaranAktif.
- Cetak: tabel A4 landscape, grafis A4 portrait. Tanda tangan guru memakai gambar `TtdGuruUrl` dari Profil; kepala sekolah belum punya isian gambar.
- CSS: aturan global `tr:last-child td { border-bottom: none }` menghapus garis bawah baris terakhir semua tabel; tabel ATP menimpanya
  (`.atp-tbl tbody tr:last-child td`). Tabel baru yang butuh garis bawah di baris terakhir harus melakukan hal yang sama.
- Data ATP ini juga bahan Prota/Promes (3.4).

## 6f. Program Tahunan dan Program Semester (3.4)
Bahan: dokumen ATP (`getATPDokumen`). Satu dokumen per tingkat (kelas) karena minggu efektif berbeda per tingkat.
- `ProgramTahunan` (ID, NamaMapel, Fase, Tingkat, TP, Semester, JumlahMinggu, Keterangan, UpdatedAt): satu baris per butir ATP yang sudah diisi.
- `ProgramSemester` (ID, NamaMapel, Fase, Tingkat, Semester, TP, Minggu, UpdatedAt): `Minggu` = 30 karakter 0/1 (6 bulan x 5 minggu).
- Kunci = (mapel, fase, tingkat, TEKS TP) dinormalkan, bukan kode "2.1" (ARUNDA memakai kode). Menyisipkan TP di Analisis menggeser kode
  tetapi tidak mengacaukan isian tersimpan; mengubah teks TP berarti isian TP itu perlu diisi ulang.
- Minggu efektif tersedia per tingkat: `mingguEfektifDefault_` (dipakai juga Pengorganisasian): reguler 20/16 (kelas akhir VI, IX, XII 20/12);
  SLB tingkat atas 15/12 (kelas akhir 15/9). SLB ditentukan dari rombel tingkat itu, lalu setelan Profil.
- Prota: semester GANJIL/GENAP + jumlah minggu + keterangan per butir; total dibandingkan alokasi (sesuai / sisa / melebihi).
- Promes: butir ATP kelas itu yang di Prota diberi semester tersebut, berurutan menurut No Urut; centang minggu; status per baris
  (Sesuai / Kurang n / Lebih n) dibandingkan jumlah minggu di Prota.
- TP tanpa Kelas tidak masuk Prota (diperingatkan). Simpan memakai tombol Simpan (bukan otomatis per klik seperti ARUNDA) dan penjaga
  "perubahan belum disimpan" yang sama dengan halaman perencanaan lain.
- Kode TP di halaman Analisis: nomor elemen (Data Elemen & CP) + "." + nomor TP berisi pada elemen itu; baris TP kosong tidak dinomori.

## 6g. Konversi otomatis Google Sheets dan status penugasan (3.4b)
**Aturan wajib untuk sheet baru.** `setValues` memperlakukan teks seperti diketik di sel: "000123" menjadi bilangan 123 (nol di depan hilang),
"1E5" menjadi 100000, "1/2" menjadi tanggal, "=..." menjadi rumus. Karena itu kolom TEKS wajib diformat teks (`setNumberFormat('@')`)
SEBELUM diisi. Di ARTHA ini dilakukan di `replaceRowsByKey_(..., teksKolom)`; kolom angka (NoElemen, NoUrutTP, JumlahMinggu) sengaja tidak.
Kolom `Minggu` pada ProgramSemester juga memakai awalan huruf ("w" + 30 angka 0/1) sebagai sabuk pengaman kedua.
Isi `Minggu` yang tidak sah (mis. 1.11e+24 dari versi 0.7.0) dianggap kosong dan dilaporkan (`centangRusak`); posisi minggunya tidak bisa dipulihkan.
Sheet bawaan ANGULA (Kurikuler, Rombel, dst.) belum diaudit untuk hal ini.

**Status penugasan per mapel** (kolom `PeranGuru` pada Kurikuler: Guru Mapel | Guru Kelas | Wali Kelas; kosong = Penugasan Bawaan di Profil).
Dipakai kolom tanda tangan ATP, Prota, Promes:
- Guru Mata Pelajaran: "Guru Mata Pelajaran" + nama mapel.
- Guru Kelas / Wali Kelas: satu baris "Guru Kelas XII.C" / "Wali Kelas XII.C" (rombel tingkat itu pada tahun ajaran aktif; tanpa rombel: hanya statusnya).
- Dokumen yang mencakup beberapa tingkat (ATP) dengan status berbeda antar tingkat: netral = Guru Mata Pelajaran.
- Prota dan Promes per tingkat memakai status tingkat itu.
- Status per rombel (Data Rombel) tetap untuk dokumen kelas (rapor dll.). Penugasan Bawaan di Profil kini punya pilihan Guru Mata Pelajaran.

## 7. Urutan kerja
- 3.1 Fondasi data: Settings, MasterMapel, kolom baru Kurikuler, helper fase, kerangka menu.
- 3.2 Elemen dan CP, Analisis CP-TP-ATP
- 3.3 ATP tabel dan grafis
- 3.4 Prota dan Promes
- 3.5 KKTP dan RPM
- 3.6 Presensi mapel, jurnal mengajar, penilaian mapel
- 3.7 Modul SLB
- 3.8 Impor data lama (bila diperlukan)

## 8. Risiko yang dicatat
- Frontend ARUNDA (22.937 baris) memakai gaya dan CSS sendiri. Tiap halaman harus ditulis ulang ke gaya ARTHA, bukan ditempel.
- Nama mapel lama yang diketik bebas bisa berbeda penulisannya. Impor perlu pencocokan.
- Prompt AI (RPM, LKPD, Soal) mengandung teks panjang. Dipindah utuh, tidak diringkas.
