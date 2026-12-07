// ARTHA — modul/Kaih

function kaihNormCell_(v) {
  if (v === '' || v === null || v === undefined) return '';
  return (v === true || Number(v) === 1) ? 1 : 0;
}

function getKaihRowsMapped_(ss, kelasId) {
  const rows = readSheetObjects_(ss, SHEET_NAMES.KAIH, KAIH_HEADERS_);
  const out = [];
  rows.forEach(r => {
    if (kelasId && String(r.KelasID || '') !== String(kelasId)) return;
    const k = [];
    for (let i = 1; i <= 7; i++) k.push(kaihNormCell_(r['K' + i]));
    out.push({
      id: String(r.ID || ''),
      kelasId: String(r.KelasID || ''),
      tahunAjaran: String(r.TahunAjaran || ''),
      semester: String(r.Semester || 'Ganjil'),
      tanggal: formatDateYMD_(r.Tanggal),
      muridId: String(r.MuridID || ''),
      k: k,
      catatan: String(r.Catatan || '')
    });
  });
  return out;
}

function getKaihData(kelasId) {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  const rombelList = getRombelList();
  let kid = String(kelasId || '').trim();
  if (!rombelList.some(r => r.id === kid)) kid = rombelList.length ? rombelList[0].id : '';
  return {
    rombelList: rombelList,
    muridList: getMuridListMapped_(ss, true, rombelList),
    kelasId: kid,
    kaihList: kid ? getKaihRowsMapped_(ss, kid) : []
  };
}

/**
 * Menyimpan isian 7KAIH untuk SATU rombel pada SATU tanggal.
 * payload: { kelasId, tahunAjaran, semester, tanggal, entries: { muridId: { k:[7], catatan } } }
 * Baris rombel+tanggal tsb diganti seluruhnya; baris tanggal/rombel lain tidak disentuh.
 */
function saveKaihHarian(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.KAIH, KAIH_HEADERS_);
    const nCol = Math.max(sh.getLastColumn(), KAIH_HEADERS_.length);
    const hdrs = sh.getRange(1, 1, 1, nCol).getValues()[0].map(h => String(h || '').trim());
    const col = name => hdrs.indexOf(name);
    const kolTanggal = col('Tanggal');

    const kelasId = String(payload.kelasId || '').trim();
    const tahunAjaran = String(payload.tahunAjaran || '').trim();
    const semester = String(payload.semester || 'Ganjil').trim();
    const tanggal = formatDateYMD_(payload.tanggal);
    if (!kelasId) throw new Error('Rombel belum dipilih.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) throw new Error('Tanggal tidak valid.');

    const entries = payload.entries || {};
    const nowIso = new Date().toISOString();

    // Baris rombel + tanggal ini saja yang boleh diubah/dihapus.
    const lastRow = sh.getLastRow();
    const periodeRows = {}; // ID -> { row, values }
    if (lastRow > 1) {
      sh.getRange(2, 1, lastRow - 1, nCol).getValues().forEach((row, i) => {
        if (row.every(c => String(c === null || c === undefined ? '' : c).trim() === '')) return;
        if (String(row[col('KelasID')]) !== kelasId) return;
        if (formatDateYMD_(row[kolTanggal]) !== tanggal) return;
        periodeRows[String(row[col('ID')])] = { row: i + 2, values: row };
      });
    }

    const dipakai = {};
    const tambahan = [];
    let tersimpan = 0;
    Object.keys(entries).forEach(muridId => {
      const e = entries[muridId] || {};
      const src = Array.isArray(e.k) ? e.k : [];
      const k = [];
      for (let i = 0; i < 7; i++) k.push(kaihNormCell_(src[i]));
      const catatan = String(e.catatan || '').trim().slice(0, 500);
      if (k.every(v => v === '') && !catatan) return;

      const id = 'KAIH-' + kelasId + '-' + tanggal + '-' + muridId;
      const rowObj = {
        ID: id, KelasID: kelasId, TahunAjaran: tahunAjaran, Semester: semester,
        Tanggal: tanggal, MuridID: muridId,
        K1: k[0], K2: k[1], K3: k[2], K4: k[3], K5: k[4], K6: k[5], K7: k[6],
        Catatan: catatan, UpdatedAt: nowIso
      };
      const values = hdrs.map(h => (rowObj[h] === undefined ? '' : String(rowObj[h])));
      tersimpan++;

      const lama = periodeRows[id];
      if (lama) {
        dipakai[id] = true;
        if (barisBerbeda_(lama.values, values, col('UpdatedAt'), kolTanggal)) {
          const rng = sh.getRange(lama.row, 1, 1, nCol);
          rng.setNumberFormat('@'); // Tanggal tetap teks, catatan tidak dibaca sebagai rumus
          rng.setValues([values]);
        }
      } else {
        tambahan.push(values);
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
      const rng = sh.getRange(start, 1, tambahan.length, nCol);
      rng.setNumberFormat('@');
      rng.setValues(tambahan);
    }

    return {
      kelasId: kelasId,
      tanggal: tanggal,
      jumlahTersimpan: tersimpan,
      kaihList: getKaihRowsMapped_(ss, kelasId)
    };
  });
}

/* ================= JURNAL KELAS ================= */
/*
 * Satu baris = satu jurnal untuk satu rombel pada satu tanggal.
 * EntriesJson = array entri pembelajaran: [{ id, jam, mapel, materi, kegiatan, catatan }]
 * Kehadiran TIDAK disimpan di sini: dibaca langsung dari sheet Presensi saat ditampilkan.
 */
const JURNAL_HEADERS_ = [
  'ID', 'KelasID', 'TahunAjaran', 'Semester', 'Tanggal',
  'EntriesJson', 'CatatanUmum', 'TindakLanjut', 'UpdatedAt'
];
