// ARTHA — modul/Kurikuler

// Kolom bawah ini (MenitPerJP dst.) ditambahkan di KANAN agar sheet lama tidak bergeser.
// AlokasiIntra/AlokasiKoku = JP per TAHUN; JPPerMinggu = JP per MINGGU (dipakai Prota/Promes mapel).
const KURIKULER_HEADERS_ = [
  'ID', 'Jenis', 'Fase', 'Tingkat', 'NamaKurikuler', 'Kode',
  'GuruMapel', 'AlokasiIntra', 'AlokasiKoku', 'TotalJP', 'KKTP',
  'RombelTerkait', 'Catatan', 'UpdatedAt',
  'MenitPerJP', 'JPPerMinggu', 'MenitPerPertemuan'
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
      menitPerJp: numOr_(r.MenitPerJP, 0),
      jpPerMinggu: numOr_(r.JPPerMinggu, 0),
      menitPerPertemuan: numOr_(r.MenitPerPertemuan, 0)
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

function saveKurikuler(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = KURIKULER_HEADERS_;
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.KURIKULER, headers);
    const current = getKurikulerItemsMapped_(ss);

    const id = String(payload.id || '').trim() || ('KRK-' + Date.now());
    const intra = Number(payload.alokasiIntra || 0);
    const koku = Number(payload.alokasiKoku || 0);
    const totalJP = intra + koku;

    const rowObj = {
      ID: id,
      Jenis: String(payload.jenis || 'Intrakurikuler').trim(),
      Fase: String(payload.fase || '').trim(),
      Tingkat: String(payload.tingkat || '').trim(),
      NamaKurikuler: String(payload.namaKurikuler || '').trim(),
      Kode: String(payload.kode || '').trim(),
      GuruMapel: String(payload.guruMapel || '').trim(),
      AlokasiIntra: intra,
      AlokasiKoku: koku,
      TotalJP: totalJP,
      KKTP: String(payload.kktp || '').trim(),
      RombelTerkait: '',
      Catatan: String(payload.catatan || '').trim(),
      UpdatedAt: new Date().toISOString(),
      MenitPerJP: numOr_(payload.menitPerJp, 0),
      JPPerMinggu: numOr_(payload.jpPerMinggu, 0),
      MenitPerPertemuan: numOr_(payload.menitPerPertemuan, 0)
    };

    const idx = current.findIndex(x => x.id === id);
    if (idx >= 0) {
      sh.getRange(findRowById_(sh, id), 1, 1, headers.length).setValues([headers.map(h => rowObj[h])]);
    } else {
      sh.appendRow(headers.map(h => rowObj[h]));
    }

    return {
      items: getKurikulerItemsMapped_(ss),
      masterMapel: getMasterMapelList_(ss)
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
