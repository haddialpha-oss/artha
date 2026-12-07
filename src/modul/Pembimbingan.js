// ARTHA — modul/Pembimbingan

/* ================= PEMBIMBINGAN (Prestasi, Bimbingan, Panggilan Orangtua, Home Visit) =================
 * Satu skema generik untuk 4 sheet. Kolom dasar: ID, KelasID, MuridID, TahunAjaran, Semester, Tanggal,
 * lalu kolom khusus tiap jenis, lalu UpdatedAt. Mutasi memakai sheet RiwayatMurid yang sudah ada.
 */
const PEMBIMBINGAN_SCHEMAS_ = {
  prestasi: {
    sheet: 'PrestasiMurid', prefix: 'PRS',
    fields: [['Bidang', 60], ['NamaKegiatan', 200], ['Tingkat', 60], ['Peringkat', 100], ['Penyelenggara', 200], ['Keterangan', 600]]
  },
  bimbingan: {
    sheet: 'BimbinganMurid', prefix: 'BMB',
    fields: [['Kategori', 60], ['Permasalahan', 1000], ['TindakanBimbingan', 1000], ['HasilTindakLanjut', 1000], ['Status', 30]]
  },
  panggilan: {
    sheet: 'PanggilanOrangtua', prefix: 'PGL',
    fields: [['Waktu', 20], ['Alasan', 1000], ['YangHadir', 120], ['Kehadiran', 30], ['HasilPertemuan', 1000], ['TindakLanjut', 1000]]
  },
  homevisit: {
    sheet: 'HomeVisit', prefix: 'HVS',
    fields: [['Alamat', 300], ['Tujuan', 600], ['Temuan', 1200], ['Tindakan', 1000], ['TindakLanjut', 1000], ['Pendamping', 150]]
  }
};
const PEMBIMBINGAN_BASE_ = ['ID', 'KelasID', 'MuridID', 'TahunAjaran', 'Semester', 'Tanggal'];

function pembimbinganSchema_(jenis) {
  const sc = PEMBIMBINGAN_SCHEMAS_[String(jenis || '')];
  if (!sc) throw new Error('Jenis pembimbingan tidak dikenal.');
  return sc;
}

function pembimbinganHeaders_(jenis) {
  return PEMBIMBINGAN_BASE_.concat(pembimbinganSchema_(jenis).fields.map(f => f[0]), ['UpdatedAt']);
}

function pembimbinganKey_(header) {
  return header.charAt(0).toLowerCase() + header.slice(1);
}

function getPembimbinganRowsMapped_(ss, jenis, kelasId) {
  const sc = pembimbinganSchema_(jenis);
  const rows = readSheetObjects_(ss, sc.sheet, pembimbinganHeaders_(jenis));
  const out = [];
  rows.forEach(r => {
    if (kelasId && String(r.KelasID || '') !== String(kelasId)) return;
    const o = {
      id: String(r.ID || ''),
      kelasId: String(r.KelasID || ''),
      muridId: String(r.MuridID || ''),
      tahunAjaran: String(r.TahunAjaran || ''),
      semester: String(r.Semester || ''),
      tanggal: formatDateYMD_(r.Tanggal)
    };
    sc.fields.forEach(f => { o[pembimbinganKey_(f[0])] = String(r[f[0]] === undefined || r[f[0]] === null ? '' : r[f[0]]); });
    out.push(o);
  });
  out.sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
  return out;
}

function getPembimbinganData(jenis, kelasId) {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  pembimbinganSchema_(jenis);
  const rombelList = getRombelList();
  let kid = String(kelasId || '').trim();
  if (!rombelList.some(r => r.id === kid)) kid = rombelList.length ? rombelList[0].id : '';
  return {
    jenis: jenis,
    rombelList: rombelList,
    muridList: getMuridListMapped_(ss, true),
    kelasId: kid,
    list: kid ? getPembimbinganRowsMapped_(ss, jenis, kid) : []
  };
}

function savePembimbinganRecord(jenis, payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const sc = pembimbinganSchema_(jenis);
    const headers = pembimbinganHeaders_(jenis);
    const sh = getOrCreateSheet_(ss, sc.sheet, headers);

    const kelasId = String(payload.kelasId || '').trim();
    const muridId = String(payload.muridId || '').trim();
    const tanggal = formatDateYMD_(payload.tanggal);
    if (!kelasId) throw new Error('Rombel belum dipilih.');
    if (!muridId) throw new Error('Murid belum dipilih.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) throw new Error('Tanggal tidak valid.');

    const id = String(payload.id || '').trim() ||
      (sc.prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).toUpperCase();

    const rowObj = {
      ID: id, KelasID: kelasId, MuridID: muridId,
      TahunAjaran: String(payload.tahunAjaran || '').trim(),
      Semester: String(payload.semester || '').trim(),
      Tanggal: tanggal,
      UpdatedAt: new Date().toISOString()
    };
    sc.fields.forEach(f => {
      rowObj[f[0]] = String(payload[pembimbinganKey_(f[0])] || '').trim().slice(0, f[1]);
    });

    // Tulis berdasarkan nama header di sheet (aman bila urutan kolom pernah berubah).
    const lastCol = Math.max(sh.getLastColumn(), headers.length);
    const hdrs = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
    const values = hdrs.map(h => (rowObj[h] === undefined ? '' : rowObj[h]));
    const row = findRowById_(sh, id);
    const target = row > 0 ? row : sh.getLastRow() + 1;
    const rng = sh.getRange(target, 1, 1, lastCol);
    rng.setNumberFormat('@');
    rng.setValues([values]);

    return { id: id, kelasId: kelasId, list: getPembimbinganRowsMapped_(ss, jenis, kelasId) };
  });
}

function deletePembimbinganRecord(jenis, kelasId, id) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const sc = pembimbinganSchema_(jenis);
    const sh = getOrCreateSheet_(ss, sc.sheet, pembimbinganHeaders_(jenis));
    const row = findRowById_(sh, id);
    if (row > 0) sh.deleteRow(row);
    return { kelasId: kelasId, list: getPembimbinganRowsMapped_(ss, jenis, kelasId) };
  });
}
