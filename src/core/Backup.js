// ARTHA — core/Backup

/* ============================================================
 * BACKUP & RESTORE (dulu file Backup.js)
 * ============================================================ */
/**
 * Backup.js — FILE BARU di project Apps Script (tidak mengubah Code.js).
 * Backup disimpan di: 💝_WISNU_untuk_GURU_INDONESIA / ARTHA / Backup
 * Bergantung pada: WisnuLib.js, ARTHA_FOLDER_NAME_, SHEET_NAMES, APP_VERSION,
 * getSpreadsheet_, getTz_, withLock_, ensureSheetsInitialized_ (semuanya sudah ada).
 */
const BACKUP_FOLDER_NAME_ = 'Backup';
const BACKUP_PREFIX_ = 'ARTHA_database_backup_';

function getBackupFolder_() {
  return wisnuEnsureSubFolder(wisnuEnsureAppFolder(ARTHA_FOLDER_NAME_), BACKUP_FOLDER_NAME_);
}

/** Daftar backup (terbaru dulu). `created` berupa milidetik (angka) agar aman dikirim ke browser. */
function backupDaftar_() {
  const it = getBackupFolder_().getFiles();
  const out = [];
  while (it.hasNext()) {
    const f = it.next();
    if (f.isTrashed() || f.getMimeType() !== MimeType.GOOGLE_SHEETS) continue;
    const nama = f.getName();
    out.push({
      id: f.getId(),
      name: nama,
      created: f.getDateCreated().getTime(),
      url: f.getUrl(),
      otomatis: nama.indexOf('sebelum_restore') !== -1
    });
  }
  out.sort((a, b) => b.created - a.created);
  return out;
}

function backupBuatInternal_(label) {
  const ss = getSpreadsheet_();
  SpreadsheetApp.flush();
  const stamp = Utilities.formatDate(new Date(), getTz_(), 'yyyy-MM-dd_HHmmss');
  const bersih = String(label || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const nama = BACKUP_PREFIX_ + stamp + (bersih ? '_' + bersih : '');
  const file = DriveApp.getFileById(ss.getId()).makeCopy(nama, getBackupFolder_());
  try { CacheService.getUserCache().remove('artha_dash_bk_' + ss.getId()); } catch (e) {}
  return { id: file.getId(), name: nama };
}

function getDaftarBackup() {
  return backupDaftar_();
}

function buatBackupData() {
  return withLock_(() => {
    const b = backupBuatInternal_('');
    return { ok: true, id: b.id, name: b.name };
  });
}

function hapusBackupData(backupId) {
  return withLock_(() => {
    if (!backupDaftar_().some(b => b.id === backupId)) throw new Error('Backup tidak ditemukan di folder Backup Anda.');
    DriveApp.getFileById(backupId).setTrashed(true);
    try { CacheService.getUserCache().remove('artha_dash_bk_' + getSpreadsheet_().getId()); } catch (e) {}
    return backupDaftar_();
  });
}

/**
 * Mengembalikan seluruh database ke kondisi backup terpilih.
 * 1) Otomatis membuat backup pengaman "..._sebelum_restore".
 * 2) Tiap sheet dari backup disalin (copyTo) lalu menggantikan sheet lama — format kolom teks
 *    (mis. NISN berawalan 0) tetap terjaga.
 * 3) Sheet yang tidak ada di backup dibuang, lalu struktur/kolom baru dipulihkan oleh ensureSheetsInitialized_().
 */
function restoreDataDariBackup(backupId) {
  return withLock_(() => {
    if (!backupDaftar_().some(b => b.id === backupId)) throw new Error('Backup tidak ditemukan di folder Backup Anda.');
    const src = SpreadsheetApp.openById(backupId);
    if (!src.getSheetByName(SHEET_NAMES.SETTINGS) || !src.getSheetByName(SHEET_NAMES.ROMBEL)) {
      throw new Error('File ini bukan backup ARTHA yang valid.');
    }
    const ss = getSpreadsheet_();
    const pengaman = backupBuatInternal_('sebelum_restore');

    const srcSheets = src.getSheets();
    const adaDiBackup = {};
    srcSheets.forEach(s => { adaDiBackup[s.getName()] = true; });

    srcSheets.forEach(s => {
      const nama = s.getName();
      const lama = ss.getSheetByName(nama);
      const posisi = lama ? lama.getIndex() : ss.getSheets().length + 1;
      const salin = s.copyTo(ss);
      if (lama) ss.deleteSheet(lama);
      salin.setName(nama);
      try { ss.setActiveSheet(salin); ss.moveActiveSheet(Math.min(posisi, ss.getSheets().length)); } catch (e) {}
    });

    ss.getSheets().forEach(s => {
      if (!adaDiBackup[s.getName()] && ss.getSheets().length > 1) {
        try { ss.deleteSheet(s); } catch (e) {}
      }
    });

    try { CacheService.getUserCache().remove('artha_schema_' + APP_VERSION + '_' + ss.getId()); } catch (e) {}
    ensureSheetsInitialized_();
    SpreadsheetApp.flush();
    return { ok: true, pengaman: pengaman.name, jumlahSheet: srcSheets.length };
  });
}

/* ============================================================
 * BACKUP FILE: UNDUH KE KOMPUTER & RESTORE DARI FILE
 * ============================================================ */
const BACKUP_FILE_FORMAT_ = 'ARTHA_BACKUP';
const BACKUP_FILE_FORMAT_LAMA_ = 'ANGULA_BACKUP'; // backup dari aplikasi ANGULA tetap bisa dipulihkan
const BACKUP_FILE_VERSION_ = 1;

function backupSerialisasi_(ss) {
  const sheets = ss.getSheets().map(sh => {
    const lr = sh.getLastRow(), lc = sh.getLastColumn();
    if (lr < 1 || lc < 1) return { name: sh.getName(), values: [], formats: [] };
    const rng = sh.getRange(1, 1, lr, lc);
    return {
      name: sh.getName(),
      values: rng.getValues().map(row => row.map(v => (v instanceof Date) ? { __date: v.getTime() } : v)),
      formats: rng.getNumberFormats()
    };
  });
  return {
    format: BACKUP_FILE_FORMAT_,
    versiFile: BACKUP_FILE_VERSION_,
    appVersion: (typeof APP_VERSION !== 'undefined') ? APP_VERSION : '',
    dibuat: new Date().toISOString(),
    sheets: sheets
  };
}

function unduhBackupData(backupId) {
  let ss, label = '';
  if (backupId) {
    if (!backupDaftar_().some(b => b.id === backupId)) throw new Error('Backup tidak ditemukan di folder Backup Anda.');
    ss = SpreadsheetApp.openById(backupId);
    label = '_dari_drive';
  } else {
    SpreadsheetApp.flush();
    ss = getSpreadsheet_();
  }
  const stamp = Utilities.formatDate(new Date(), getTz_(), 'yyyy-MM-dd_HHmmss');
  return {
    filename: BACKUP_PREFIX_ + stamp + label + '.json',
    json: JSON.stringify(backupSerialisasi_(ss))
  };
}

function restoreDataDariFile(jsonText) {
  return withLock_(() => {
    let data;
    try { data = JSON.parse(jsonText); }
    catch (e) { throw new Error('File tidak terbaca. Pastikan Anda memilih file .json hasil unduhan backup ARTHA.'); }

    if (!data || (data.format !== BACKUP_FILE_FORMAT_ && data.format !== BACKUP_FILE_FORMAT_LAMA_) || !Array.isArray(data.sheets)) {
      throw new Error('File ini bukan backup ARTHA yang valid.');
    }
    const ada = {};
    data.sheets.forEach(s => { if (s && s.name) ada[s.name] = true; });
    if (!ada[SHEET_NAMES.SETTINGS] || !ada[SHEET_NAMES.ROMBEL]) {
      throw new Error('File ini bukan backup ARTHA yang valid (sheet inti tidak ditemukan).');
    }
    data.sheets.forEach(s => {
      if (!Array.isArray(s.values)) throw new Error('Isi sheet   + s.name +   rusak.');
      const lebar = s.values.length ? s.values[0].length : 0;
      s.values.forEach(r => { if (!Array.isArray(r) || r.length !== lebar) throw new Error('Isi sheet   + s.name +   rusak.'); });
    });

    const ss = getSpreadsheet_();
    const pengaman = backupBuatInternal_('sebelum_restore');

    data.sheets.forEach(s => {
      const sh = ss.getSheetByName(s.name) || ss.insertSheet(s.name);
      sh.clearContents();
      const nr = s.values.length;
      const nc = nr ? s.values[0].length : 0;
      if (!nr || !nc) return;
      if (sh.getMaxRows() < nr) sh.insertRowsAfter(sh.getMaxRows(), nr - sh.getMaxRows());
      if (sh.getMaxColumns() < nc) sh.insertColumnsAfter(sh.getMaxColumns(), nc - sh.getMaxColumns());
      const rng = sh.getRange(1, 1, nr, nc);
      if (Array.isArray(s.formats) && s.formats.length === nr && s.formats[0].length === nc) rng.setNumberFormats(s.formats);
      rng.setValues(s.values.map(row => row.map(v =>
        (v && typeof v === 'object' && v.__date !== undefined) ? new Date(v.__date) : v)));
    });

    ss.getSheets().forEach(sh => {
      if (!ada[sh.getName()] && ss.getSheets().length > 1) { try { ss.deleteSheet(sh); } catch (e) {} }
    });

    try { CacheService.getUserCache().remove('artha_schema_' + APP_VERSION + '_' + ss.getId()); } catch (e) {}
    ensureSheetsInitialized_();
    SpreadsheetApp.flush();
    return { ok: true, pengaman: pengaman.name, jumlahSheet: data.sheets.length };
  });
}

/* ============================================================
 * DASHBOARD BERANDA
 * ============================================================ */
const DASH_HARI_ = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
