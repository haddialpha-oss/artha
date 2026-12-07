// ARTHA — modul/Penjadwalan

function getPenjadwalanListMapped_(ss) {
  const rows = readSheetObjects_(ss, SHEET_NAMES.PENJADWALAN);
  return rows.map(r => ({
    id: String(r.ID || ''),
    kelasId: String(r.KelasID || ''),
    tahunAjaran: String(r.TahunAjaran || ''),
    semester: String(r.Semester || 'Ganjil'),
    polaJadwal: String(r.PolaJadwal || 'POLA_1'),
    config: parseJsonSafe_(r.ConfigJson, {}),
    grid: parseJsonSafe_(r.GridJson, {}),
    updatedAt: String(r.UpdatedAt || '')
  }));
}

function getPenjadwalanData() {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  return {
    settings: getSettingsMap_(ss),
    rombelList: getRombelList(),
    kurikulerItems: getKurikulerItemsMapped_(ss),
    orgList: getPengorganisasianListMapped_(ss),
    jadwalList: getPenjadwalanListMapped_(ss)
  };
}

function savePenjadwalan(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = [
      'ID', 'KelasID', 'TahunAjaran', 'Semester', 'PolaJadwal',
      'ConfigJson', 'GridJson', 'UpdatedAt'
    ];
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.PENJADWALAN, headers);
    const list = getPenjadwalanListMapped_(ss);

    const kelasId = String(payload.kelasId || '').trim();
    const tahunAjaran = String(payload.tahunAjaran || '').trim();
    const semester = String(payload.semester || 'Ganjil').trim();
    const polaJadwal = String(payload.polaJadwal || 'POLA_1').trim();

    const existingIdx = list.findIndex(
      x => x.kelasId === kelasId && x.tahunAjaran === tahunAjaran && x.semester === semester && x.polaJadwal === polaJadwal
    );
    const id = existingIdx >= 0 ? list[existingIdx].id : ('JDW-' + Date.now());

    const rowObj = {
      ID: id,
      KelasID: kelasId,
      TahunAjaran: tahunAjaran,
      Semester: semester,
      PolaJadwal: polaJadwal,
      ConfigJson: JSON.stringify(payload.config || {}),
      GridJson: JSON.stringify(payload.grid || {}),
      UpdatedAt: new Date().toISOString()
    };

    if (existingIdx >= 0) {
      sh.getRange(findRowById_(sh, id), 1, 1, headers.length).setValues([headers.map(h => rowObj[h])]);
    } else {
      sh.appendRow(headers.map(h => rowObj[h]));
    }

    return {
      id: id,
      jadwalList: getPenjadwalanListMapped_(ss)
    };
  });
}

/* ================= PRESENSI ================= */
