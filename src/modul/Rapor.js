// ARTHA — modul/Rapor

/* ================= RAPOR (CATATAN WALI, KENAIKAN KELAS, SERAH TERIMA) ================= */
/*
 * Satu sheet "RaporMurid": satu baris per murid per periode (kelas + tahun ajaran + semester).
 * Tiga kelompok kolom disimpan terpisah supaya menu yang berbeda tidak saling menimpa:
 *   catatan  -> CatatanWali                                (menu Rapor Nilai)
 *   kenaikan -> Keputusan, KelasTujuan, KeputusanCatatan   (menu Rekap Kenaikan Kelas)
 *   serah    -> TglSerah, Penerima, Hubungan, KetSerah     (menu Serah Terima Rapor)
 */
const RAPOR_HEADERS_ = [
  'ID', 'KelasID', 'TahunAjaran', 'Semester', 'MuridID',
  'CatatanWali', 'Keputusan', 'KelasTujuan', 'KeputusanCatatan',
  'TglSerah', 'Penerima', 'Hubungan', 'KetSerah', 'UpdatedAt', 'DeskripsiKoku'
];
const RAPOR_JENIS_ = {
  catatan: ['CatatanWali', 'DeskripsiKoku'],
  kenaikan: ['Keputusan', 'KelasTujuan', 'KeputusanCatatan'],
  serah: ['TglSerah', 'Penerima', 'Hubungan', 'KetSerah']
};
const RAPOR_KEPUTUSAN_ = ['Naik Kelas', 'Tidak Naik Kelas', 'Lulus', 'Tidak Lulus'];
const RAPOR_HUBUNGAN_ = ['Ayah', 'Ibu', 'Wali', 'Murid', 'Peserta Didik', 'Lainnya']; // 'Peserta Didik' = nilai lama

function getRaporListMapped_(ss, kelasId) {
  return readSheetObjects_(ss, SHEET_NAMES.RAPOR_MURID, RAPOR_HEADERS_)
    .filter(r => String(r.KelasID || '') === String(kelasId))
    .map(r => ({
      muridId: String(r.MuridID || ''),
      tahunAjaran: String(r.TahunAjaran || ''),
      semester: String(r.Semester || 'Ganjil'),
      catatanWali: String(r.CatatanWali || ''),
      deskripsiKoku: String(r.DeskripsiKoku || ''),
      keputusan: String(r.Keputusan || ''),
      kelasTujuan: String(r.KelasTujuan || ''),
      keputusanCatatan: String(r.KeputusanCatatan || ''),
      tglSerah: formatDateYMD_(r.TglSerah),
      penerima: String(r.Penerima || ''),
      hubungan: String(r.Hubungan || ''),
      ketSerah: String(r.KetSerah || '')
    }));
}

/** Jumlah Hadir/Sakit/Izin/Alpa per murid per tahun ajaran + semester (dihitung di server agar ringan). */
function getRaporPresensiRekap_(ss, kelasId) {
  const agg = {};
  getPresensiListMapped_(ss).forEach(p => {
    if (String(p.kelasId) !== String(kelasId) || !p.muridId) return;
    const k = String(p.status || '').trim().toUpperCase().charAt(0);
    if (!k || 'HSIA'.indexOf(k) === -1) return;
    const key = [p.muridId, p.tahunAjaran, p.semester].join('|');
    const a = agg[key] || (agg[key] = { muridId: p.muridId, tahunAjaran: p.tahunAjaran, semester: p.semester, h: 0, s: 0, i: 0, a: 0 });
    a[k.toLowerCase()]++;
  });
  return Object.keys(agg).map(k => agg[k]);
}

/**
 * Semua data untuk menu Rapor: data penilaian (sama dengan getPenilaianData) + identitas sekolah lengkap
 * + rekap presensi + catatan/kenaikan/serah terima. Logo & TTD tidak dikirim ulang (sudah ada di dashboard).
 */
function getRaporData(kelasId) {
  const data = getPenilaianData(kelasId);
  const ss = getSpreadsheet_();
  const s = getSettingsMap_(ss);
  ['LogoUrl', 'LogoDinasUrl', 'LogoTutWuriUrl', 'FotoGuruUrl', 'TtdGuruUrl'].forEach(k => { delete s[k]; });
  data.settings = s;
  data.presensiRekap = data.kelasId ? getRaporPresensiRekap_(ss, data.kelasId) : [];
  data.raporList = data.kelasId ? getRaporListMapped_(ss, data.kelasId) : [];
  return data;
}

/** Pas foto murid aktif satu rombel (dimuat terpisah karena berukuran besar): { muridId: dataUrl }. */
function getRaporFoto(kelasId) {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  const out = {};
  readSheetObjects_(ss, SHEET_NAMES.MURID).forEach(r => {
    if (String(r.KelasID || '') !== String(kelasId)) return;
    if (String(r.StatusMurid || 'Aktif') !== 'Aktif') return;
    let url = String(r.FotoUrl || '');
    const fid = String(r.FotoFileId || '');
    if (fid) {
      const fresh = driveFileToDataUrl_(fid, 'image/jpeg');
      if (fresh) url = fresh;
    }
    if (url) out[String(r.ID || '')] = url;
  });
  return out;
}

/** Foto guru + pas foto murid aktif satu rombel untuk dokumen Struktur & Denah (dimuat terpisah karena berukuran besar). */
function getDokumenFoto(kelasId) {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  const settings = getSettingsMap_(ss);
  const targetGuru = MEDIA_TARGETS_.fotoGuru;
  let guruUrl = String(settings.FotoGuruUrl || '');
  if (settings[targetGuru.id]) {
    const fresh = driveFileToDataUrl_(settings[targetGuru.id], targetGuru.mime);
    if (fresh) guruUrl = fresh;
  }
  const murid = {};
  readSheetObjects_(ss, SHEET_NAMES.MURID).forEach(r => {
    if (String(r.KelasID || '') !== String(kelasId)) return;
    if (String(r.StatusMurid || 'Aktif') !== 'Aktif') return;
    let url = String(r.FotoUrl || '');
    const fid = String(r.FotoFileId || '');
    if (fid) {
      const fresh = driveFileToDataUrl_(fid, 'image/jpeg');
      if (fresh) url = fresh;
    }
    if (url) murid[String(r.ID || '')] = url;
  });
  return { guru: guruUrl, murid: murid };
}

function raporNilaiField_(header, v) {
  const s = String(v === undefined || v === null ? '' : v).trim();
  if (header === 'Keputusan') return RAPOR_KEPUTUSAN_.indexOf(s) !== -1 ? s : '';
  if (header === 'Hubungan') return RAPOR_HUBUNGAN_.indexOf(s) !== -1 ? s : '';
  if (header === 'TglSerah') return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
  if (header === 'CatatanWali') return s.slice(0, 1000);
  if (header === 'DeskripsiKoku') return s.slice(0, 5000);
  return s.slice(0, 300);
}

/**
 * payload = { jenis: 'catatan'|'kenaikan'|'serah', kelasId, tahunAjaran, semester,
 *             rows: [{ muridId, catatanWali | keputusan,kelasTujuan,keputusanCatatan | tglSerah,penerima,hubungan,ketSerah }] }
 * Hanya kolom milik "jenis" yang diubah; kolom kelompok lain tidak tersentuh.
 */
function saveRaporMurid(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.RAPOR_MURID, RAPOR_HEADERS_);

    const jenis = String((payload && payload.jenis) || '');
    const fields = RAPOR_JENIS_[jenis];
    if (!fields) throw new Error('Jenis data rapor tidak dikenal.');
    const kelasId = String(payload.kelasId || '').trim();
    const tahunAjaran = String(payload.tahunAjaran || '').trim();
    const semester = String(payload.semester || 'Ganjil').trim();
    if (!kelasId) throw new Error('Rombel belum dipilih.');
    const rows = (Array.isArray(payload.rows) ? payload.rows : []).filter(e => e && e.muridId);

    const lastRow = sh.getLastRow();
    const nCol = Math.max(sh.getLastColumn(), RAPOR_HEADERS_.length);
    const hdrs = sh.getRange(1, 1, 1, nCol).getValues()[0].map(h => String(h || '').trim());
    const col = name => hdrs.indexOf(name);
    const data = lastRow > 1 ? sh.getRange(2, 1, lastRow - 1, nCol).getValues() : [];
    const index = {};
    data.forEach((row, i) => { index[String(row[col('ID')])] = i; });

    const nowIso = new Date().toISOString();
    rows.forEach(e => {
      const muridId = String(e.muridId);
      const id = ['R', kelasId, tahunAjaran, semester, muridId].join('|');
      const nilai = {};
      fields.forEach(f => { nilai[f] = raporNilaiField_(f, e[f.charAt(0).toLowerCase() + f.slice(1)]); });
      const kosong = fields.every(f => nilai[f] === '');

      let row;
      if (index[id] === undefined) {
        if (kosong) return; // jangan membuat baris kosong baru
        row = hdrs.map(() => '');
        row[col('ID')] = id;
        row[col('KelasID')] = kelasId;
        row[col('TahunAjaran')] = tahunAjaran;
        row[col('Semester')] = semester;
        row[col('MuridID')] = muridId;
        index[id] = data.length;
        data.push(row);
      } else {
        row = data[index[id]];
      }
      fields.forEach(f => { if (col(f) !== -1) row[col(f)] = nilai[f]; });
      row[col('UpdatedAt')] = nowIso;
    });

    if (data.length > 0) {
      if (sh.getMaxRows() < data.length + 1) sh.insertRowsAfter(sh.getMaxRows(), data.length + 1 - sh.getMaxRows());
      const rng = sh.getRange(2, 1, data.length, nCol);
      rng.setNumberFormat('@'); // teks murni: "2026/2027" tidak jadi tanggal, isian berawalan "=" tidak jadi rumus
      rng.setValues(data.map(r => r.map(c => (c === undefined || c === null ? '' : String(c)))));
    }
    return { kelasId: kelasId, raporList: getRaporListMapped_(ss, kelasId) };
  });
}

/**
 * Tabel catatan wali kelas berdasarkan rata-rata nilai. Disimpan di Settings (kunci RaporCatatanJson)
 * sebagai JSON [{min, max, teks}]. Daftar kosong = kembali ke tabel bawaan di aplikasi.
 */
function saveRaporCatatanTemplate(rows) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const clean = (Array.isArray(rows) ? rows : []).map(r => ({
      min: Math.max(0, Math.min(100, parseInt(r && r.min, 10))),
      max: Math.max(0, Math.min(100, parseInt(r && r.max, 10))),
      teks: String((r && r.teks) || '').trim().slice(0, 600)
    })).filter(r => !isNaN(r.min) && !isNaN(r.max) && r.min <= r.max && r.teks)
      .sort((a, b) => a.min - b.min);
    for (let i = 1; i < clean.length; i++) {
      if (clean[i].min <= clean[i - 1].max) throw new Error('Rentang nilai tumpang tindih: ' + clean[i - 1].min + '–' + clean[i - 1].max + ' dan ' + clean[i].min + '–' + clean[i].max + '.');
    }
    if (clean.length > 30) throw new Error('Maksimal 30 baris.');
    const current = getSettingsMap_(ss);
    current.RaporCatatanJson = clean.length ? JSON.stringify(clean) : '';
    saveSettingsMap_(ss, current);
    return { json: current.RaporCatatanJson };
  });
}

/* ================= DOKUMEN (Cover, Jadwal, Struktur, Denah, Inventaris) =================
 * Satu sheet "DokumenKelas" menyimpan semua dokumen dalam bentuk JSON per (Rombel + Tahun Ajaran + Jenis).
 * Sheet dibuat otomatis oleh getOrCreateSheet_ saat pertama kali dibuka/disimpan. */
