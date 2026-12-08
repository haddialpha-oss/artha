// ARTHA — modul/Nilai

/* ================= PENILAIAN (Intrakurikuler, Kokurikuler, Ekstrakurikuler) =================
 * Satu baris = satu murid (untuk Intrakurikuler: satu murid pada satu mapel).
 * Isian mode Guru Kelas (NilaiTPJson, STS, SAS, DeskripsiTP) dan mode Wali Kelas
 * (NilaiMapel, DeskripsiMapel) disimpan di kolom terpisah sehingga tidak saling menimpa.
 */
const NILAI_BASE_ = ['ID', 'KelasID', 'TahunAjaran', 'Semester', 'MuridID'];
const NILAI_HEADERS_ = {
  intra: NILAI_BASE_.concat(['KurikulerID', 'KKTP', 'NilaiTPJson', 'STS', 'SAS', 'DeskripsiTP', 'NilaiMapel', 'DeskripsiMapel', 'UpdatedAt']),
  koku: NILAI_BASE_.concat(['CapaianJson', 'UpdatedAt']),
  ekskul: NILAI_BASE_.concat(['NilaiJson', 'UpdatedAt'])
};

function nilaiSheetName_(jenis) {
  return { intra: SHEET_NAMES.NILAI_INTRA, koku: SHEET_NAMES.NILAI_KOKU, ekskul: SHEET_NAMES.NILAI_EKSKUL }[jenis];
}

/** Angka 0-100 (maks. 2 desimal) atau '' bila kosong / tidak valid. */
function nilaiAngka_(v) {
  if (v === '' || v === null || v === undefined) return '';
  const n = Number(String(v).replace(',', '.'));
  if (isNaN(n) || n < 0 || n > 100) return '';
  return Math.round(n * 100) / 100;
}

function nilaiRows_(ss, jenis, kelasId) {
  return readSheetObjects_(ss, nilaiSheetName_(jenis), NILAI_HEADERS_[jenis])
    .filter(r => String(r.KelasID || '') === String(kelasId))
    .map(r => {
      const o = {
        muridId: String(r.MuridID || ''),
        tahunAjaran: String(r.TahunAjaran || ''),
        semester: String(r.Semester || 'Ganjil')
      };
      if (jenis === 'intra') {
        o.kurikulerId = String(r.KurikulerID || '');
        o.kktp = nilaiAngka_(r.KKTP);
        o.tp = parseJsonSafe_(r.NilaiTPJson, {});
        o.sts = nilaiAngka_(r.STS);
        o.sas = nilaiAngka_(r.SAS);
        o.deskripsiTP = String(r.DeskripsiTP || '');
        o.nilaiMapel = nilaiAngka_(r.NilaiMapel);
        o.deskripsiMapel = String(r.DeskripsiMapel || '');
      } else if (jenis === 'koku') {
        o.capaian = parseJsonSafe_(r.CapaianJson, {});
      } else {
        o.nilai = parseJsonSafe_(r.NilaiJson, {});
      }
      return o;
    });
}

function getPenilaianData(kelasId) {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  const rombelList = getRombelList();
  let kid = String(kelasId || '').trim();
  if (!rombelList.some(r => r.id === kid)) kid = rombelList.length ? rombelList[0].id : '';
  const s = getSettingsMap_(ss);
  const milikKelas = x => String(x.kelasId) === kid;

  return {
    // Hanya setting yang diperlukan (tanpa data URL gambar).
    settings: {
      Penugasan: s.Penugasan || 'Guru Kelas',
      TahunAjaranAktif: s.TahunAjaranAktif || '',
      SemesterAktif: s.SemesterAktif || 'Ganjil',
      NamaSekolah: s.NamaSekolah || '',
      NamaKepsek: s.NamaKepsek || '',
      NIPKepsek: s.NIPKepsek || '',
      NamaGuru: s.NamaGuru || '',
      NIP: s.NIP || '',
      Kabupaten: s.Kabupaten || ''
    },
    rombelList: rombelList,
    muridList: getMuridListMapped_(ss, true, rombelList),
    kelasId: kid,
    kurikulerItems: getKurikulerItemsMapped_(ss, rombelList),
    pesertaList: getPesertaMapelList_(ss).filter(milikKelas),
    orgList: getPengorganisasianListMapped_(ss).filter(milikKelas),
    tpList: getTPListMapped_(ss).filter(milikKelas),
    dplList: getDPLListMapped_(ss).filter(milikKelas),
    ekskulKompList: getEkskulKompListMapped_(ss).filter(milikKelas),
    nilaiIntra: kid ? nilaiRows_(ss, 'intra', kid) : [],
    nilaiKoku: kid ? nilaiRows_(ss, 'koku', kid) : [],
    nilaiEkskul: kid ? nilaiRows_(ss, 'ekskul', kid) : []
  };
}

/**
 * Mengganti baris nilai hanya untuk murid yang dikirim (pada rombel + TA + semester,
 * dan mapel untuk intrakurikuler). Baris lain tidak disentuh.
 * build(entry) mengembalikan objek kolom khusus, atau null bila isian kosong.
 */
function nilaiTulis_(jenis, payload, kurikulerId, build) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = NILAI_HEADERS_[jenis];
    const sh = getOrCreateSheet_(ss, nilaiSheetName_(jenis), headers);

    const kelasId = String(payload.kelasId || '').trim();
    const tahunAjaran = String(payload.tahunAjaran || '').trim();
    const semester = String(payload.semester || 'Ganjil').trim();
    if (!kelasId) throw new Error('Rombel belum dipilih.');
    const entries = (Array.isArray(payload.rows) ? payload.rows : []).filter(e => e && e.muridId);
    const dikirim = {};
    entries.forEach(e => { dikirim[String(e.muridId)] = true; });

    const lastRow = sh.getLastRow();
    const nCol = Math.max(sh.getLastColumn(), headers.length);
    const hdrs = sh.getRange(1, 1, 1, nCol).getValues()[0].map(h => String(h || '').trim());
    const col = name => hdrs.indexOf(name);

    const kept = (lastRow > 1 ? sh.getRange(2, 1, lastRow - 1, nCol).getValues() : []).filter(row => {
      if (row.every(c => String(c === null || c === undefined ? '' : c).trim() === '')) return false;
      const sama = String(row[col('KelasID')]) === kelasId &&
        eqNorm_(row[col('TahunAjaran')], tahunAjaran) &&
        eqNorm_(row[col('Semester')], semester) &&
        (!kurikulerId || String(row[col('KurikulerID')]) === kurikulerId) &&
        dikirim[String(row[col('MuridID')])];
      return !sama;
    });

    const nowIso = new Date().toISOString();
    const fresh = [];
    entries.forEach(e => {
      const data = build(e);
      if (!data) return;
      const muridId = String(e.muridId);
      const rowObj = Object.assign({
        ID: ['N', jenis, kelasId, tahunAjaran, semester, kurikulerId || '-', muridId].join('|'),
        KelasID: kelasId, TahunAjaran: tahunAjaran, Semester: semester, MuridID: muridId, UpdatedAt: nowIso
      }, data);
      fresh.push(hdrs.map(h => (rowObj[h] === undefined ? '' : String(rowObj[h]))));
    });

    const merged = kept.concat(fresh);
    if (sh.getMaxRows() < merged.length + 1) sh.insertRowsAfter(sh.getMaxRows(), merged.length + 1 - sh.getMaxRows());
    // Tulis dulu baru bersihkan sisanya: bila penulisan gagal, data lama tidak hilang.
    if (merged.length > 0) {
      const rng = sh.getRange(2, 1, merged.length, nCol);
      rng.setNumberFormat('@'); // semua teks: "2026/2027" tidak jadi tanggal, isian berawalan "=" tidak jadi rumus
      rng.setValues(merged);
    }
    if (lastRow > merged.length + 1) sh.getRange(merged.length + 2, 1, lastRow - merged.length - 1, nCol).clearContent();

    return { kelasId: kelasId, rows: nilaiRows_(ss, jenis, kelasId) };
  });
}

function saveNilaiIntra(payload) {
  const kurikulerId = String((payload && payload.kurikulerId) || '').trim();
  if (!kurikulerId) throw new Error('Mata pelajaran belum dipilih.');
  const kktp = nilaiAngka_(payload.kktp);
  return nilaiTulis_('intra', payload, kurikulerId, e => {
    const tp = {};
    Object.keys(e.tp || {}).forEach(k => {
      const n = nilaiAngka_(e.tp[k]);
      if (n !== '') tp[k] = n;
    });
    const data = {
      KurikulerID: kurikulerId,
      KKTP: kktp,
      NilaiTPJson: JSON.stringify(tp),
      STS: nilaiAngka_(e.sts),
      SAS: nilaiAngka_(e.sas),
      DeskripsiTP: String(e.deskripsiTP || '').trim().slice(0, 2000),
      NilaiMapel: nilaiAngka_(e.nilaiMapel),
      DeskripsiMapel: String(e.deskripsiMapel || '').trim().slice(0, 2000)
    };
    // KKTP yang diubah guru tetap tersimpan walau nilai murid belum diisi.
    const kosong = !Object.keys(tp).length && data.STS === '' && data.SAS === '' && !data.DeskripsiTP &&
      data.NilaiMapel === '' && !data.DeskripsiMapel && kktp === '';
    return kosong ? null : data;
  });
}

function nilaiPilihan_(obj, boleh) {
  const out = {};
  Object.keys(obj || {}).forEach(k => { if (boleh.indexOf(obj[k]) !== -1) out[k] = obj[k]; });
  return out;
}

function saveNilaiKokurikuler(payload) {
  return nilaiTulis_('koku', payload, '', e => {
    const c = nilaiPilihan_(e.capaian, ['BERKEMBANG', 'CAKAP', 'MAHIR']);
    return Object.keys(c).length ? { CapaianJson: JSON.stringify(c) } : null;
  });
}

function saveNilaiEkskul(payload) {
  return nilaiTulis_('ekskul', payload, '', e => {
    const n = nilaiPilihan_(e.nilai, ['A', 'B', 'C']);
    return Object.keys(n).length ? { NilaiJson: JSON.stringify(n) } : null;
  });
}
