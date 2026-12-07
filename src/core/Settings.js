// ARTHA — core/Settings

function getSettingsMap_(ss) {
  const sh = getOrCreateSheet_(ss, SHEET_NAMES.SETTINGS, ['Key', 'Value']);
  const map = {};
  if (sh.getLastRow() > 1) {
    const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
    rows.forEach(r => {
      const k = String(r[0] || '').trim();
      // Sheets bisa mengubah teks "2026-12-07" menjadi tanggal; kembalikan ke yyyy-MM-dd.
      if (k) map[k] = r[1] === undefined || r[1] === null ? '' : (r[1] instanceof Date ? formatDateYMD_(r[1]) : String(r[1]));
    });
  }
  return map;
}

function saveSettingsMap_(ss, map) {
  const sh = getOrCreateSheet_(ss, SHEET_NAMES.SETTINGS, ['Key', 'Value']);
  const keys = Object.keys(map);
  const rows = keys.map(k => {
    let v = map[k] === undefined || map[k] === null ? '' : String(map[k]);
    // Batas sel Google Sheets 50.000 karakter: data URL gambar tidak boleh disimpan di sini.
    if (v.length > 45000 || v.indexOf('data:') === 0) v = '';
    return [k, v];
  });
  // Tulis dulu, baru bersihkan sisa baris: jika penulisan gagal, data lama tetap utuh.
  const oldLast = sh.getLastRow();
  if (rows.length > 0) {
    sh.getRange(2, 1, rows.length, 2).setValues(rows);
  }
  if (oldLast > rows.length + 1) {
    sh.getRange(rows.length + 2, 1, oldLast - rows.length - 1, 2).clearContent();
  }
}

/* ================= SETTINGS & UPLOAD ================= */

function saveSettings(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const current = getSettingsMap_(ss);
    const allowedKeys = [
      'NamaSekolah', 'NPSN', 'NSS', 'Jenjang', 'JenisSekolah',
      'AlamatSekolah', 'Desa', 'Kecamatan', 'Kabupaten', 'Provinsi',
      'KodePos', 'EmailSekolah', 'NamaKepsek', 'NIPKepsek',
      'NamaGuru', 'NIP', 'NUPTK', 'JenisKelaminGuru', 'Penugasan',
      'NoHPGuru', 'EmailGuru', 'Sosmed', 'TahunAjaranAktif', 'SemesterAktif', 'KelasAktif',
      'TempatTTD', 'TanggalTTD'
    ];
    allowedKeys.forEach(k => {
      if (payload && Object.prototype.hasOwnProperty.call(payload, k)) {
        current[k] = String(payload[k] || '').trim();
      }
    });
    saveSettingsMap_(ss, current);
    return hydrateSettingsMedia_(current);
  });
}
