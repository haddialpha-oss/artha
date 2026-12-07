// ARTHA — modul/Dokumen

const DOKUMEN_SHEET_ = 'DokumenKelas';
const DOKUMEN_HEADERS_ = ['ID', 'KelasID', 'TahunAjaran', 'Jenis', 'DataJson', 'UpdatedAt'];
const DOKUMEN_JENIS_ = ['cover', 'struktur', 'denah', 'inventaris'];

function getDokumenListMapped_(ss) {
  return readSheetObjects_(ss, DOKUMEN_SHEET_, DOKUMEN_HEADERS_).map(r => ({
    id: String(r.ID || ''),
    kelasId: String(r.KelasID || ''),
    tahunAjaran: String(r.TahunAjaran || ''),
    jenis: String(r.Jenis || ''),
    data: parseJsonSafe_(r.DataJson, {}),
    updatedAt: String(r.UpdatedAt || '')
  }));
}

function getDokumenData() {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  const rombelList = getRombelList();
  // Murid dipangkas ke field yang dipakai dokumen saja (tanpa foto) supaya ringan.
  const murid = getMuridListMapped_(ss, true, rombelList).map(m => ({
    id: m.id,
    namaPesertaDidik: m.namaPesertaDidik,
    nisn: m.nisn,
    jenisKelamin: m.jenisKelamin,
    kelasId: m.kelasId,
    statusMurid: m.statusMurid
  }));
  return {
    settings: getSettingsMap_(ss),
    rombelList: rombelList,
    muridList: murid,
    jadwalList: getPenjadwalanListMapped_(ss),
    docs: getDokumenListMapped_(ss)
  };
}

function saveDokumen(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();

    const kelasId = String((payload && payload.kelasId) || '').trim();
    const tahunAjaran = String((payload && payload.tahunAjaran) || '').trim();
    const jenis = String((payload && payload.jenis) || '').trim();
    if (!kelasId) throw new Error('Rombel belum dipilih.');
    if (DOKUMEN_JENIS_.indexOf(jenis) === -1) throw new Error('Jenis dokumen tidak dikenal.');

    const json = JSON.stringify((payload && payload.data) || {});
    // Batas satu sel Google Sheets = 50.000 karakter.
    if (json.length > 45000) throw new Error('Data dokumen terlalu besar untuk disimpan (maks. sekitar 45.000 karakter).');

    const sh = getOrCreateSheet_(ss, DOKUMEN_SHEET_, DOKUMEN_HEADERS_);
    const list = getDokumenListMapped_(ss);
    const idx = list.findIndex(x => x.kelasId === kelasId && x.tahunAjaran === tahunAjaran && x.jenis === jenis);
    const id = idx >= 0 ? list[idx].id : ('DOK-' + Date.now());

    const rowObj = {
      ID: id,
      KelasID: kelasId,
      TahunAjaran: tahunAjaran,
      Jenis: jenis,
      DataJson: json,
      UpdatedAt: new Date().toISOString()
    };

    if (idx >= 0) {
      sh.getRange(findRowById_(sh, id), 1, 1, DOKUMEN_HEADERS_.length).setValues([DOKUMEN_HEADERS_.map(h => rowObj[h])]);
    } else {
      sh.appendRow(DOKUMEN_HEADERS_.map(h => rowObj[h]));
    }

    return { id: id, docs: getDokumenListMapped_(ss) };
  });
}


/* ============================================================
 * WISNULIB — kode folder bersama (dulu file WisnuLib.js)
 * ============================================================ */
/**
 * WisnuLib.js — kode folder bersama untuk semua web app 💝_WISNU_untuk_GURU_INDONESIA
 *
 * Sekarang: file ini ditaruh satu project dengan Code.js (fungsinya langsung bisa dipanggil).
 * Nanti: salin file ini ke project Apps Script terpisah, deploy sebagai Library
 * (identifier mis. "WisnuLib"), lalu di tiap web app panggil WisnuLib.wisnuEnsureParentFolder() dst.
 * PENTING: fungsi Library yang namanya berakhiran "_" bersifat private dan tidak bisa dipanggil
 * dari luar, karena itu semua fungsi di sini sengaja TIDAK berakhiran "_".
 */
