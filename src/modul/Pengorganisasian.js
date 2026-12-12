// ARTHA — modul/Pengorganisasian

function parseJsonSafe_(str, fallback) {
  if (!str) return fallback;
  try {
    return JSON.parse(String(str));
  } catch (e) {
    return fallback;
  }
}

/**
 * Minggu efektif bawaan menurut tingkat (murni, tanpa akses sheet). Dipakai Pengorganisasian, Prota, dan Promes.
 * Kelas akhir (VI, IX, XII) semester genap lebih pendek; SLB tingkat atas (VII-XII) memakai 15 minggu ganjil
 * dan 12 genap (9 untuk kelas akhir).
 */
function mingguEfektifDefault_(tingkat, isSLB) {
  const t = String(tingkat || '').trim().toUpperCase();
  const isKelasAkhir = (t === 'VI' || t === '6' || t === 'IX' || t === '9' || t === 'XII' || t === '12');
  const isTingkatAtas = (
    t === 'VII' || t === '7' || t === 'VIII' || t === '8' || t === 'IX' || t === '9' ||
    t === 'X' || t === '10' || t === 'XI' || t === '11' || t === 'XII' || t === '12'
  );

  const mingguSem1 = 20;
  const mingguSem2 = isKelasAkhir ? 12 : 16;
  const intraSem1 = (isSLB && isTingkatAtas) ? 15 : mingguSem1;
  const intraSem2 = (isSLB && isTingkatAtas) ? (isKelasAkhir ? 9 : 12) : mingguSem2;

  return {
    mingguSem1: mingguSem1,
    mingguSem2: mingguSem2,
    intraSem1: intraSem1,
    intraSem2: intraSem2
  };
}

function getDefaultMingguEfektif(kelasId) {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  const settings = getSettingsMap_(ss);
  const rm = getRombelList().find(r => r.id === kelasId) || {};
  const js = String(rm.jenisSekolah || settings.JenisSekolah || '').trim().toLowerCase();
  const isSLB = js.indexOf('luar biasa') !== -1 || js.indexOf('slb') !== -1;
  return mingguEfektifDefault_(rm.tingkat, isSLB);
}

function getPengorganisasianListMapped_(ss) {
  const rows = readSheetObjects_(ss, SHEET_NAMES.PENGORGANISASIAN);
  return rows.map(r => ({
    id: String(r.ID || ''),
    kelasId: String(r.KelasID || ''),
    tahunAjaran: String(r.TahunAjaran || ''),
    mingguSem1: numOr_(r.MingguSem1, 20),
    mingguSem2: numOr_(r.MingguSem2, 16),
    intraSem1: numOr_(r.IntraSem1, 20),
    intraSem2: numOr_(r.IntraSem2, 16),
    matrixRows: parseJsonSafe_(r.MatrixJson, []),
    ekskulRows: parseJsonSafe_(r.EkskulJson, []),
    catatan: String(r.Catatan || ''),
    updatedAt: String(r.UpdatedAt || '')
  }));
}

function getPengorganisasianData() {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  return {
    settings: getSettingsMap_(ss),
    rombelList: getRombelList(),
    kurikulerItems: getKurikulerItemsMapped_(ss),
    savedList: getPengorganisasianListMapped_(ss)
  };
}

function savePengorganisasian(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = [
      'ID', 'KelasID', 'TahunAjaran', 'MingguSem1', 'MingguSem2',
      'IntraSem1', 'IntraSem2', 'MatrixJson', 'EkskulJson', 'Catatan', 'UpdatedAt'
    ];
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.PENGORGANISASIAN, headers);
    const list = getPengorganisasianListMapped_(ss);

    const kelasId = String(payload.kelasId || '').trim();
    const tahunAjaran = String(payload.tahunAjaran || '').trim();
    const existingIdx = list.findIndex(x => x.kelasId === kelasId && x.tahunAjaran === tahunAjaran);
    const id = existingIdx >= 0 ? list[existingIdx].id : ('ORG-' + Date.now());
    const nowIso = new Date().toISOString();

    const rowObj = {
      ID: id,
      KelasID: kelasId,
      TahunAjaran: tahunAjaran,
      MingguSem1: numOr_(payload.mingguSem1, 20),
      MingguSem2: numOr_(payload.mingguSem2, 16),
      IntraSem1: numOr_(payload.intraSem1, 20),
      IntraSem2: numOr_(payload.intraSem2, 16),
      MatrixJson: JSON.stringify(payload.matrixRows || []),
      EkskulJson: JSON.stringify(payload.ekskulRows || []),
      Catatan: String(payload.catatan || '').trim(),
      UpdatedAt: nowIso
    };

    if (existingIdx >= 0) {
      sh.getRange(findRowById_(sh, id), 1, 1, headers.length).setValues([headers.map(h => rowObj[h])]);
    } else {
      sh.appendRow(headers.map(h => rowObj[h]));
    }

    return {
      id: id,
      savedList: getPengorganisasianListMapped_(ss)
    };
  });
}
