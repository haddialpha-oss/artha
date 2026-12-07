// ARTHA — modul/Presensi

function getPresensiListMapped_(ss) {
  const rows = readSheetObjects_(ss, SHEET_NAMES.PRESENSI);
  return rows.map(r => ({
    id: String(r.ID || ''),
    kelasId: String(r.KelasID || ''),
    tahunAjaran: String(r.TahunAjaran || ''),
    semester: String(r.Semester || 'Ganjil'),
    sesiId: String(r.SesiID || ''),
    tanggal: formatDateYMD_(r.Tanggal),
    label: String(r.Label || ''),
    muridId: String(r.MuridID || ''),
    status: String(r.Status || '')
  }));
}

function getPresensiData() {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  return {
    rombelList: getRombelList(),
    muridList: getMuridListMapped_(ss),
    presensiList: getPresensiListMapped_(ss)
  };
}

function savePresensiMatrix(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = [
      'ID', 'KelasID', 'TahunAjaran', 'Semester', 'SesiID',
      'Tanggal', 'Label', 'MuridID', 'Status', 'UpdatedAt'
    ];
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.PRESENSI, headers);
    const nCol = Math.max(sh.getLastColumn(), headers.length);
    const hdrs = sh.getRange(1, 1, 1, nCol).getValues()[0].map(h => String(h || '').trim());
    const col = name => hdrs.indexOf(name);
    const kolTanggal = col('Tanggal');

    const kelasId = String(payload.kelasId || '').trim();
    const tahunAjaran = String(payload.tahunAjaran || '').trim();
    const semester = String(payload.semester || 'Ganjil').trim();
    const sesiList = Array.isArray(payload.sesiList) ? payload.sesiList : [];
    const records = payload.records || {};
    const nowIso = new Date().toISOString();

    // Baris milik rombel + TA + semester ini; hanya baris inilah yang boleh diubah/dihapus.
    const lastRow = sh.getLastRow();
    const periodeRows = {}; // ID -> { row, values }
    if (lastRow > 1) {
      sh.getRange(2, 1, lastRow - 1, nCol).getValues().forEach((row, i) => {
        if (row.every(c => String(c === null || c === undefined ? '' : c).trim() === '')) return;
        if (String(row[col('KelasID')]) !== kelasId) return;
        if (String(row[col('Semester')] || 'Ganjil') !== semester) return;
        const taRow = String(row[col('TahunAjaran')] || '');
        if (taRow && tahunAjaran && taRow !== tahunAjaran) return;
        periodeRows[String(row[col('ID')])] = { row: i + 2, values: row };
      });
    }

    const dipakai = {};
    const tambahan = [];
    const tulisBaris = (id, rowObj) => {
      const values = hdrs.map(h => (rowObj[h] === undefined ? '' : String(rowObj[h])));
      const lama = periodeRows[id];
      if (lama) {
        dipakai[id] = true;
        if (barisBerbeda_(lama.values, values, col('UpdatedAt'), kolTanggal)) {
          sh.getRange(lama.row, 1, 1, nCol).setValues([values]);
        }
      } else {
        tambahan.push(values);
      }
    };

    sesiList.forEach(sesi => {
      const sesiId = String(sesi.id || ('sesi_' + Date.now()));
      const tanggal = formatDateYMD_(sesi.tanggal);
      const label = String(sesi.label || '');
      const sesiRec = records[sesiId] || {};
      const muridIds = Object.keys(sesiRec).filter(mId => String(sesiRec[mId] || '').trim() !== '');
      const dasar = {
        KelasID: kelasId,
        TahunAjaran: tahunAjaran,
        Semester: semester,
        SesiID: sesiId,
        Tanggal: tanggal,
        Label: label,
        UpdatedAt: nowIso
      };

      if (muridIds.length === 0) {
        tulisBaris('PRS-' + sesiId + '-EMPTY', Object.assign({ ID: 'PRS-' + sesiId + '-EMPTY', MuridID: '', Status: '' }, dasar));
      } else {
        muridIds.forEach(mId => {
          tulisBaris('PRS-' + sesiId + '-' + mId, Object.assign({
            ID: 'PRS-' + sesiId + '-' + mId,
            MuridID: mId,
            Status: String(sesiRec[mId] || '').trim()
          }, dasar));
        });
      }
    });

    // Hapus dari baris terbawah dulu supaya nomor baris sisanya tetap valid.
    Object.keys(periodeRows)
      .filter(id => !dipakai[id])
      .map(id => periodeRows[id].row)
      .sort((a, b) => b - a)
      .forEach(r => { if (r > 1 && r <= sh.getLastRow()) sh.deleteRow(r); });

    if (tambahan.length > 0) {
      const start = sh.getLastRow() + 1;
      const butuh = start + tambahan.length - 1;
      if (sh.getMaxRows() < butuh) sh.insertRowsAfter(sh.getMaxRows(), butuh - sh.getMaxRows());
      sh.getRange(start, 1, tambahan.length, nCol).setValues(tambahan);
    }

    return {
      presensiList: getPresensiListMapped_(ss)
    };
  });
}

/* ================= 7KAIH (7 KEBIASAAN ANAK INDONESIA HEBAT) ================= */
/*
 * Satu baris = satu murid pada satu tanggal.
 * K1..K7 : 1 = terlaksana, 0 = belum terlaksana, '' = belum diisi (tidak dihitung di rekap).
 * Urutan: 1 Bangun Pagi, 2 Beribadah, 3 Berolahraga, 4 Makan Sehat & Bergizi,
 *         5 Gemar Belajar, 6 Bermasyarakat, 7 Tidur Cepat.
 */
const KAIH_HEADERS_ = [
  'ID', 'KelasID', 'TahunAjaran', 'Semester', 'Tanggal', 'MuridID',
  'K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7', 'Catatan', 'UpdatedAt'
];
