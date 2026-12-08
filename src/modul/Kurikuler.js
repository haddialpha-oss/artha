// ARTHA — modul/Kurikuler

// Kolom bawah ini (MenitPerJP dst.) ditambahkan di KANAN agar sheet lama tidak bergeser.
// AlokasiIntra/AlokasiKoku = JP per TAHUN; JPPerMinggu = JP per MINGGU (dipakai Prota/Promes mapel).
// Yang diisi guru: MenitPerJP, JPPerMinggu, JPPerPertemuan. MenitPerPertemuan = MenitPerJP x JPPerPertemuan
// (dihitung saat simpan, kolomnya dipertahankan agar sheet lama tidak bergeser).
const KURIKULER_HEADERS_ = [
  'ID', 'Jenis', 'Fase', 'Tingkat', 'NamaKurikuler', 'Kode',
  'GuruMapel', 'AlokasiIntra', 'AlokasiKoku', 'TotalJP', 'KKTP',
  'RombelTerkait', 'Catatan', 'UpdatedAt',
  'MenitPerJP', 'JPPerMinggu', 'MenitPerPertemuan', 'JPPerPertemuan'
];

function getKurikulerItemsMapped_(ss, rombelList) {
  const rombels = rombelList || getRombelList();
  const rows = readSheetObjects_(ss, SHEET_NAMES.KURIKULER);

  return rows.map(r => {
    const fase = String(r.Fase || '');
    const tingkat = String(r.Tingkat || '');
    let rombelTerkait = String(r.RombelTerkait || '');

    if (!rombelTerkait && (fase || tingkat)) {
      const fNorm = fase.trim().toLowerCase();
      const tNorm = tingkat.trim().toLowerCase();
      rombelTerkait = rombels
        .filter(rm => {
          const rf = String(rm.fase || '').trim().toLowerCase();
          const rt = String(rm.tingkat || '').trim().toLowerCase();
          if (fNorm && tNorm) return rf === fNorm && rt === tNorm;
          if (tNorm) return rt === tNorm;
          return rf === fNorm;
        })
        .map(rm => rm.namaKelas)
        .join(', ');
    }

    const intra = Number(r.AlokasiIntra || 0);
    const koku = Number(r.AlokasiKoku || 0);
    const totalJP = r.TotalJP !== '' && r.TotalJP !== undefined ? Number(r.TotalJP) : (intra + koku);

    const menitJp = numOr_(r.MenitPerJP, 0);
    const jpMinggu = numOr_(r.JPPerMinggu, 0);
    let jpPertemuan = numOr_(r.JPPerPertemuan, 0);
    // Data dari ARTHA 0.2 hanya punya menit per pertemuan: turunkan JP per pertemuan bila habis dibagi.
    const menitLama = numOr_(r.MenitPerPertemuan, 0);
    if (!jpPertemuan && menitJp > 0 && menitLama > 0 && menitLama % menitJp === 0) jpPertemuan = menitLama / menitJp;

    return {
      id: String(r.ID || ''),
      jenis: String(r.Jenis || 'Intrakurikuler'),
      fase: fase,
      tingkat: tingkat,
      namaKurikuler: String(r.NamaKurikuler || ''),
      kode: String(r.Kode || ''),
      guruMapel: String(r.GuruMapel || ''),
      alokasiIntra: intra,
      alokasiKoku: koku,
      totalJP: totalJP,
      kktp: String(r.KKTP || ''),
      rombelTerkait: rombelTerkait,
      catatan: String(r.Catatan || ''),
      menitPerJp: menitJp,
      jpPerMinggu: jpMinggu,
      jpPerPertemuan: jpPertemuan,
      menitPerPertemuan: menitJp * jpPertemuan,
      pertemuanPerMinggu: jpPertemuan > 0 ? jpMinggu / jpPertemuan : 0,
      menitPerMinggu: menitJp * jpMinggu
    };
  });
}

function getMasterMapelList_(ss) {
  const rows = readSheetObjects_(ss, SHEET_NAMES.MASTER_MAPEL);
  return rows.map(r => ({
    id: String(r.ID || ''),
    namaMapel: String(r.NamaMapel || ''),
    kategori: String(r.Kategori || 'Standar'),
    sumber: String(r.Sumber || 'Sistem')
  }));
}

function getKurikulerData() {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  const rombelList = getRombelList();
  return {
    items: getKurikulerItemsMapped_(ss, rombelList),
    masterMapel: getMasterMapelList_(ss),
    rombelList: rombelList
  };
}

/** Susun satu objek baris Kurikuler dari payload form. Murni (tanpa akses sheet). */
function kurikulerBaris_(payload, id, tingkat, kode) {
  const intra = Number(payload.alokasiIntra || 0);
  const koku = Number(payload.alokasiKoku || 0);
  const menitJp = numOr_(payload.menitPerJp, 0);
  const jpPertemuan = numOr_(payload.jpPerPertemuan, 0);
  return {
    ID: id,
    Jenis: String(payload.jenis || 'Intrakurikuler').trim(),
    Fase: String(payload.fase || '').trim(),
    Tingkat: String(tingkat || '').trim(),
    NamaKurikuler: String(payload.namaKurikuler || '').trim(),
    Kode: String(kode || '').trim(),
    GuruMapel: String(payload.guruMapel || '').trim(),
    AlokasiIntra: intra,
    AlokasiKoku: koku,
    TotalJP: intra + koku,
    KKTP: String(payload.kktp || '').trim(),
    RombelTerkait: '',
    Catatan: String(payload.catatan || '').trim(),
    UpdatedAt: new Date().toISOString(),
    MenitPerJP: menitJp,
    JPPerMinggu: numOr_(payload.jpPerMinggu, 0),
    MenitPerPertemuan: menitJp * jpPertemuan,
    JPPerPertemuan: jpPertemuan
  };
}

/** Kode per tingkat: 'MAT' + 'VII' -> 'MAT-VII'. */
function kurikulerKodeTingkat_(kodeDasar, tingkat) {
  const base = String(kodeDasar || '').trim();
  const t = String(tingkat || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return base && t ? base + '-' + t : base;
}

/**
 * Simpan satu entri. Saat MENAMBAH Intrakurikuler dengan payload.tingkatList (beberapa tingkat),
 * dibuat satu baris per tingkat dalam satu kali simpan; tingkat yang sudah ada dilewati.
 */
function saveKurikuler(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = KURIKULER_HEADERS_;
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.KURIKULER, headers);
    const current = getKurikulerItemsMapped_(ss);

    const idInput = String(payload.id || '').trim();
    const tingkatList = [];
    (Array.isArray(payload.tingkatList) ? payload.tingkatList : []).forEach(x => {
      const v = String(x || '').trim();
      if (v && tingkatList.indexOf(v) === -1) tingkatList.push(v);
    });

    if (!idInput && tingkatList.length > 0) {
      const nama = String(payload.namaKurikuler || '').trim();
      const fase = String(payload.fase || '').trim();
      const jenis = String(payload.jenis || 'Intrakurikuler').trim();
      if (!nama) throw new Error('Nama mata pelajaran wajib diisi.');
      const kunci = (n, f, tk) => normStr_(n) + '|' + faseKode_(f) + '|' + normStr_(tk);
      const ada = {};
      current.filter(x => x.jenis === jenis).forEach(x => { ada[kunci(x.namaKurikuler, x.fase, x.tingkat)] = true; });

      const stamp = Date.now();
      const baru = [];
      const dilewati = [];
      tingkatList.forEach((tk, i) => {
        if (ada[kunci(nama, fase, tk)]) { dilewati.push(tk); return; }
        const row = kurikulerBaris_(payload, 'KRK-' + stamp + '-' + (i + 1), tk, kurikulerKodeTingkat_(payload.kode, tk));
        baru.push(headers.map(h => row[h]));
      });
      if (baru.length === 0) {
        throw new Error('Mata pelajaran "' + nama + '" sudah ada untuk tingkat ' + dilewati.join(', ') + '.');
      }
      sh.getRange(sh.getLastRow() + 1, 1, baru.length, headers.length).setValues(baru);
      return { items: getKurikulerItemsMapped_(ss), masterMapel: getMasterMapelList_(ss), dilewati: dilewati, dibuat: baru.length };
    }

    const id = idInput || ('KRK-' + Date.now());
    const rowObj = kurikulerBaris_(payload, id, payload.tingkat, payload.kode);
    const idx = current.findIndex(x => x.id === id);
    if (idx >= 0) {
      sh.getRange(findRowById_(sh, id), 1, 1, headers.length).setValues([headers.map(h => rowObj[h])]);
    } else {
      sh.appendRow(headers.map(h => rowObj[h]));
    }

    return {
      items: getKurikulerItemsMapped_(ss),
      masterMapel: getMasterMapelList_(ss),
      dilewati: [],
      dibuat: 1
    };
  });
}

function deleteKurikuler(id) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = KURIKULER_HEADERS_;
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.KURIKULER, headers);
    const row = findRowById_(sh, id);
    if (row > 1) sh.deleteRow(row);
    return { items: getKurikulerItemsMapped_(ss) };
  });
}

function addMasterMapel(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = ['ID', 'NamaMapel', 'Kategori', 'Sumber'];
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.MASTER_MAPEL, headers);
    const namaMapel = String(payload.namaMapel || '').trim();
    if (!namaMapel) throw new Error('Nama mata pelajaran wajib diisi.');

    const existing = getMasterMapelList_(ss);
    const dup = existing.find(m => m.namaMapel.toLowerCase() === namaMapel.toLowerCase());
    if (!dup) {
      sh.appendRow([
        'MP-CST-' + Date.now(),
        namaMapel,
        String(payload.kategori || 'Muatan Lokal').trim(),
        'Custom'
      ]);
    }
    return { masterMapel: getMasterMapelList_(ss) };
  });
}

function deleteMasterMapel(id) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = ['ID', 'NamaMapel', 'Kategori', 'Sumber'];
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.MASTER_MAPEL, headers);
    const item = getMasterMapelList_(ss).find(m => m.id === id);
    if (item && item.sumber === 'Custom') {
      const row = findRowById_(sh, id);
      if (row > 1) sh.deleteRow(row);
    }
    return { masterMapel: getMasterMapelList_(ss) };
  });
}

/* ================= PENGORGANISASIAN & PENJADWALAN ================= */
