// ARTHA — core/Database

/** Daftar sheet yang wajib ada agar aplikasi berjalan (dipakai ensureSheetsInitialized_). */
function requiredSheetNames_() {
  const names = [
    SHEET_NAMES.SETTINGS, SHEET_NAMES.TAHUN_AJARAN, SHEET_NAMES.ROMBEL, SHEET_NAMES.MURID,
    SHEET_NAMES.RIWAYAT_MURID, SHEET_NAMES.KURIKULER, SHEET_NAMES.MASTER_MAPEL,
    SHEET_NAMES.PENGORGANISASIAN, SHEET_NAMES.PENJADWALAN, SHEET_NAMES.PRESENSI,
    SHEET_NAMES.KAIH, SHEET_NAMES.JURNAL, SHEET_NAMES.TP_INTRA, SHEET_NAMES.DPL_KOKU,
    SHEET_NAMES.KOMP_EKSKUL, SHEET_NAMES.RAPOR_MURID,
    SHEET_NAMES.ELEMEN_CP, SHEET_NAMES.ANALISIS_CP, SHEET_NAMES.PESERTA_MAPEL,
    SHEET_NAMES.PROGRAM_TAHUNAN, SHEET_NAMES.PROGRAM_SEMESTER
  ];
  Object.keys(PEMBIMBINGAN_SCHEMAS_).forEach(j => names.push(PEMBIMBINGAN_SCHEMAS_[j].sheet));
  return names;
}

function getSpreadsheet_() {
  if (SS_CACHE_) return SS_CACHE_;
  SS_CACHE_ = getSpreadsheet_raw_();
  return SS_CACHE_;
}

function getSpreadsheet_raw_() {
  // Setiap guru punya spreadsheet sendiri; ID disimpan di UserProperties (terpisah per guru).
  const ssId = PropertiesService.getUserProperties().getProperty('SPREADSHEET_ID');
  if (!ssId) throw new Error('WORKSPACE_BELUM_SIAP');
  try {
    if (DriveApp.getFileById(ssId).isTrashed()) throw new Error('trashed');
    return SpreadsheetApp.openById(ssId);
  } catch (e) {
    // Terhapus / tidak bisa dibuka: minta guru menjalankan setup lagi (setup bersifat idempoten).
    throw new Error('WORKSPACE_BELUM_SIAP');
  }
}

function getOrCreateSheet_(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
  }
  if (headers && headers.length > 0) {
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    } else {
      const lastCol = Math.max(sh.getLastColumn(), 1);
      const currentHeaders = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
      const missing = headers.filter(h => currentHeaders.indexOf(h) === -1);
      if (missing.length > 0) {
        // Hanya menambah kolom baru di kanan; tidak pernah menggeser kolom yang sudah berisi data.
        let lastUsed = 0;
        currentHeaders.forEach((h, i) => { if (h !== '') lastUsed = i + 1; });
        sh.getRange(1, lastUsed + 1, 1, missing.length).setValues([missing]);
      }
    }
  }
  return sh;
}

function ensureSheetsInitialized_() {
  const ss = getSpreadsheet_();
  const schemaKey = 'artha_schema_' + APP_VERSION + '_' + ss.getId();

  // Cache saja tidak cukup: sheet bisa dihapus manual saat cache masih berlaku.
  // Cek keberadaan sheet dulu (satu panggilan murah), baru percaya cache.
  try {
    const ada = {};
    ss.getSheets().forEach(s => { ada[s.getName()] = true; });
    if (requiredSheetNames_().every(n => ada[n]) && CacheService.getUserCache().get(schemaKey)) return;
  } catch (e) {}

  const shSet = getOrCreateSheet_(ss, SHEET_NAMES.SETTINGS, ['Key', 'Value']);
  if (shSet.getLastRow() <= 1) {
    const defaults = [
      ['NamaSekolah', ''],
      ['NPSN', ''],
      ['NSS', ''],
      ['Jenjang', ''],
      ['JenisSekolah', 'Sekolah Reguler'],
      ['AlamatSekolah', ''],
      ['Desa', ''],
      ['Kecamatan', ''],
      ['Kabupaten', ''],
      ['Provinsi', ''],
      ['KodePos', ''],
      ['EmailSekolah', ''],
      ['NamaKepsek', ''],
      ['NIPKepsek', ''],
      ['NamaGuru', ''],
      ['NIP', ''],
      ['NUPTK', ''],
      ['JenisKelaminGuru', ''],
      ['Penugasan', 'Guru Kelas'],
      ['EmailGuru', ''],
      ['NoHPGuru', ''],
      ['Sosmed', ''],
      ['TahunAjaranAktif', '2026/2027'],
      ['SemesterAktif', 'Ganjil'],
      ['KelasAktif', ''],
      ['LogoUrl', ''],
      ['LogoFileId', ''],
      ['FotoGuruUrl', ''],
      ['FotoGuruFileId', ''],
      ['TtdGuruUrl', ''],
      ['TtdGuruFileId', ''],
      ['LogoDinasUrl', ''],
      ['LogoDinasFileId', ''],
      ['LogoTutWuriUrl', ''],
      ['LogoTutWuriFileId', ''],
      ['TempatTTD', ''],
      ['TanggalTTD', '']
    ];
    shSet.getRange(2, 1, defaults.length, 2).setValues(defaults);
  }

  getOrCreateSheet_(ss, SHEET_NAMES.TAHUN_AJARAN, [
    'ID', 'Tahun', 'Semester', 'TglMulai', 'TglSelesai', 'Status', 'Catatan', 'UpdatedAt'
  ]);

  getOrCreateSheet_(ss, SHEET_NAMES.ROMBEL, [
    'ID', 'NamaKelas', 'Fase', 'Tingkat', 'Jenjang', 'JenisSekolah',
    'TahunAjaran', 'Semester', 'WaliKelas', 'Catatan', 'UpdatedAt', 'PeranGuru'
  ]);

  getOrCreateSheet_(ss, SHEET_NAMES.MURID, [
    'ID', 'NamaPesertaDidik', 'NIPD', 'NISN', 'JenisKelamin', 'Agama',
    'TempatLahir', 'TanggalLahir', 'JenisKebutuhanKhusus', 'PendidikanSebelumnya',
    'AlamatPesertaDidik', 'KelasID', 'StatusMurid', 'TahunAjaran', 'Semester',
    'NamaAyah', 'PekerjaanAyah', 'NoHPAyah', 'NamaIbu', 'PekerjaanIbu', 'NoHPIbu',
    'AlamatOrangTua', 'NamaWali', 'PekerjaanWali', 'NoHPWali', 'AlamatWali',
    'FotoUrl', 'FotoFileId', 'Catatan', 'UpdatedAt'
  ]);

  getOrCreateSheet_(ss, SHEET_NAMES.RIWAYAT_MURID, [
    'ID', 'MuridID', 'JenisPeristiwa', 'KelasID', 'NamaKelas',
    'TahunAjaran', 'Semester', 'TanggalMulai', 'Status', 'Catatan', 'CreatedAt'
  ]);

  getOrCreateSheet_(ss, SHEET_NAMES.KURIKULER, KURIKULER_HEADERS_);
  getOrCreateSheet_(ss, SHEET_NAMES.PESERTA_MAPEL, PESERTA_MAPEL_HEADERS_);
  getOrCreateSheet_(ss, SHEET_NAMES.PROGRAM_TAHUNAN, PROGRAM_TAHUNAN_HEADERS_);
  getOrCreateSheet_(ss, SHEET_NAMES.PROGRAM_SEMESTER, PROGRAM_SEMESTER_HEADERS_);
  getOrCreateSheet_(ss, SHEET_NAMES.ELEMEN_CP, ELEMEN_CP_HEADERS_);
  getOrCreateSheet_(ss, SHEET_NAMES.ANALISIS_CP, ANALISIS_CP_HEADERS_);

  const shMapel = getOrCreateSheet_(ss, SHEET_NAMES.MASTER_MAPEL, [
    'ID', 'NamaMapel', 'Kategori', 'Sumber'
  ]);
  if (shMapel.getLastRow() <= 1) {
    const defaultMapel = [
      ['MP-01', 'Pendidikan Agama dan Budi Pekerti', 'Standar', 'Sistem'],
      ['MP-02', 'Pendidikan Pancasila', 'Standar', 'Sistem'],
      ['MP-03', 'Bahasa Indonesia', 'Standar', 'Sistem'],
      ['MP-04', 'Matematika', 'Standar', 'Sistem'],
      ['MP-05', 'Ilmu Pengetahuan Alam dan Sosial (IPAS)', 'Standar', 'Sistem'],
      ['MP-06', 'Ilmu Pengetahuan Alam (IPA)', 'Standar', 'Sistem'],
      ['MP-07', 'Ilmu Pengetahuan Sosial (IPS)', 'Standar', 'Sistem'],
      ['MP-08', 'Bahasa Inggris', 'Standar', 'Sistem'],
      ['MP-09', 'Pendidikan Jasmani, Olahraga, dan Kesehatan (PJOK)', 'Standar', 'Sistem'],
      ['MP-10', 'Seni dan Budaya', 'Standar', 'Sistem'],
      ['MP-11', 'Informatika / Koding & Kecerdasan Artifisial', 'Standar', 'Sistem'],
      ['MP-12', 'Program Kebutuhan Khusus', 'Standar', 'Sistem'],
      ['MP-13', 'Keterampilan Pilihan', 'Standar', 'Sistem'],
      ['MP-14', 'Muatan Lokal', 'Muatan Lokal', 'Sistem']
    ];
    shMapel.getRange(2, 1, defaultMapel.length, 4).setValues(defaultMapel);
  }
  gabungKatalogMapel_(shMapel); // tambah mapel katalog yang belum ada (aman diulang)

  getOrCreateSheet_(ss, SHEET_NAMES.PENGORGANISASIAN, [
    'ID', 'KelasID', 'TahunAjaran', 'MingguSem1', 'MingguSem2',
    'IntraSem1', 'IntraSem2', 'MatrixJson', 'EkskulJson', 'Catatan', 'UpdatedAt'
  ]);

  getOrCreateSheet_(ss, SHEET_NAMES.PENJADWALAN, [
    'ID', 'KelasID', 'TahunAjaran', 'Semester', 'PolaJadwal',
    'ConfigJson', 'GridJson', 'UpdatedAt'
  ]);

  getOrCreateSheet_(ss, SHEET_NAMES.PRESENSI, [
    'ID', 'KelasID', 'TahunAjaran', 'Semester', 'SesiID',
    'Tanggal', 'Label', 'MuridID', 'Status', 'UpdatedAt'
  ]);

  getOrCreateSheet_(ss, SHEET_NAMES.KAIH, KAIH_HEADERS_);
  getOrCreateSheet_(ss, SHEET_NAMES.JURNAL, JURNAL_HEADERS_);
  Object.keys(PEMBIMBINGAN_SCHEMAS_).forEach(j => getOrCreateSheet_(ss, PEMBIMBINGAN_SCHEMAS_[j].sheet, pembimbinganHeaders_(j)));

  getOrCreateSheet_(ss, SHEET_NAMES.TP_INTRA, [
    'ID', 'KelasID', 'TahunAjaran', 'Semester', 'KurikulerID',
    'KodeTP', 'DeskripsiTP', 'Urutan', 'UpdatedAt'
  ]);

  getOrCreateSheet_(ss, SHEET_NAMES.DPL_KOKU, [
    'ID', 'KelasID', 'TahunAjaran', 'Semester', 'DplJson', 'UpdatedAt'
  ]);

  getOrCreateSheet_(ss, SHEET_NAMES.KOMP_EKSKUL, [
    'ID', 'KelasID', 'TahunAjaran', 'Semester', 'NamaEkskul',
    'KompetensiJson', 'UpdatedAt'
  ]);

  getOrCreateSheet_(ss, SHEET_NAMES.RAPOR_MURID, RAPOR_HEADERS_);

  try {
    CacheService.getUserCache().put(schemaKey, '1', 21600);
  } catch (e) {}
}

function formatDateYMD_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, getTz_(), 'yyyy-MM-dd');
  }
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, getTz_(), 'yyyy-MM-dd');
  }
  return s;
}

function readSheetObjects_(ss, sheetName, headers) {
  const sh = getOrCreateSheet_(ss, sheetName, headers);
  const lastRow = sh.getLastRow();
  if (lastRow <= 1) return [];
  const lastCol = sh.getLastColumn();
  const hdrs = sh.getRange(1, 1, 1, lastCol).getValues()[0];
  const data = sh.getRange(2, 1, lastRow - 1, lastCol).getValues();

  return data
    .filter(row => row.some(cell => String(cell || '').trim() !== ''))
    .map(row => {
      const obj = {};
      hdrs.forEach((h, idx) => {
        if (!h) return;
        let v = row[idx];
        if (Object.prototype.toString.call(v) === '[object Date]') {
          v = isNaN(v.getTime()) ? '' : Utilities.formatDate(v, getTz_(), 'yyyy-MM-dd');
        }
        obj[h] = v === undefined || v === null ? '' : v;
      });
      return obj;
    });
}

/**
 * Ganti sekumpulan baris pada sheet: baris yang cocok `isTarget(row)` dibuang, `baru` ditambahkan.
 * Ditulis dalam SATU setValues (bukan hapus-lalu-tulis) agar data tidak hilang bila penulisan gagal.
 * teksKolom = nomor kolom (mulai 1) yang WAJIB teks. Formatnya diset ke teks SEBELUM diisi: tanpa itu Google Sheets
 * menganggap "000123" sebagai angka 123 (nol di depan hilang), "1/2" sebagai tanggal, dan "=..." sebagai rumus.
 */
function replaceRowsByKey_(sh, lebar, isTarget, baru, teksKolom) {
  const last = sh.getLastRow();
  const lama = last > 1 ? sh.getRange(2, 1, last - 1, lebar).getValues() : [];
  const sisa = lama.filter(r => !isTarget(r));
  const semua = sisa.concat(baru);
  if (semua.length > 0) {
    (teksKolom || []).forEach(c => sh.getRange(2, c, semua.length, 1).setNumberFormat('@'));
    sh.getRange(2, 1, semua.length, lebar).setValues(semua);
  }
  if (lama.length > semua.length) {
    sh.getRange(semua.length + 2, 1, lama.length - semua.length, lebar).clearContent();
  }
}
