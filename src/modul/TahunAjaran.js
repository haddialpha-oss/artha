// ARTHA — modul/TahunAjaran

function getTahunAjaranList() {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  const rows = readSheetObjects_(ss, SHEET_NAMES.TAHUN_AJARAN);
  return rows.map(r => ({
    id: String(r.ID || ''),
    tahun: String(r.Tahun || ''),
    semester: String(r.Semester || 'Ganjil'),
    tglMulai: formatDateYMD_(r.TglMulai),
    tglSelesai: formatDateYMD_(r.TglSelesai),
    status: String(r.Status || 'Nonaktif'),
    catatan: String(r.Catatan || '')
  }));
}

function saveTahunAjaran(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = ['ID', 'Tahun', 'Semester', 'TglMulai', 'TglSelesai', 'Status', 'Catatan', 'UpdatedAt'];
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.TAHUN_AJARAN, headers);
    const list = getTahunAjaranList();

    const id = String(payload.id || '').trim() || ('TA-' + Date.now());
    const existingIdx = list.findIndex(x => x.id === id);
    const statusVal = existingIdx >= 0 ? list[existingIdx].status : (list.length === 0 ? 'Aktif' : 'Nonaktif');

    const item = {
      ID: id,
      Tahun: String(payload.tahun || '').trim(),
      Semester: String(payload.semester || 'Ganjil').trim(),
      TglMulai: formatDateYMD_(payload.tglMulai),
      TglSelesai: formatDateYMD_(payload.tglSelesai),
      Status: statusVal,
      Catatan: String(payload.catatan || '').trim(),
      UpdatedAt: new Date().toISOString()
    };

    if (existingIdx >= 0) {
      sh.getRange(findRowById_(sh, id), 1, 1, headers.length).setValues([headers.map(h => item[h])]);
    } else {
      sh.appendRow(headers.map(h => item[h]));
    }

    if (statusVal === 'Aktif') {
      const settings = getSettingsMap_(ss);
      settings.TahunAjaranAktif = item.Tahun;
      settings.SemesterAktif = item.Semester;
      saveSettingsMap_(ss, settings);
    }

    return getTahunAjaranList();
  });
}

function setAktifTahunAjaran(id) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = ['ID', 'Tahun', 'Semester', 'TglMulai', 'TglSelesai', 'Status', 'Catatan', 'UpdatedAt'];
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.TAHUN_AJARAN, headers);
    const list = getTahunAjaranList();

    let selected = null;
    const rows = list.map(item => {
      const isTarget = item.id === id;
      const newStatus = isTarget ? 'Aktif' : 'Nonaktif';
      if (isTarget) selected = { ...item, status: 'Aktif' };
      return [item.id, item.tahun, item.semester, item.tglMulai, item.tglSelesai, newStatus, item.catatan, new Date().toISOString()];
    });

    if (rows.length > 0) {
      sh.getRange(2, 1, rows.length, headers.length).setValues(rows);
    }

    if (selected) {
      const settings = getSettingsMap_(ss);
      settings.TahunAjaranAktif = selected.tahun;
      settings.SemesterAktif = selected.semester;
      saveSettingsMap_(ss, settings);
    }

    return getTahunAjaranList();
  });
}

function deleteTahunAjaran(id) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = ['ID', 'Tahun', 'Semester', 'TglMulai', 'TglSelesai', 'Status', 'Catatan', 'UpdatedAt'];
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.TAHUN_AJARAN, headers);
    const list = getTahunAjaranList();
    const target = list.find(x => x.id === id);

    // Hapus hanya baris yang diminta; baris lain (beserta UpdatedAt-nya) tidak disentuh.
    const row = findRowById_(sh, id);
    if (row > 1) sh.deleteRow(row);

    const remaining = list.filter(x => x.id !== id);
    const settings = getSettingsMap_(ss);
    const aktifTerhapus = !!(target && (target.status === 'Aktif' ||
      (eqNorm_(settings.TahunAjaranAktif, target.tahun) && eqNorm_(settings.SemesterAktif, target.semester))));

    // Jangan biarkan Settings menunjuk ke periode yang sudah dihapus.
    if (aktifTerhapus) {
      const pengganti = remaining.find(x => x.status === 'Aktif') || remaining[0] || null;
      if (!pengganti) {
        settings.TahunAjaranAktif = '';
        settings.SemesterAktif = '';
      } else {
        if (pengganti.status !== 'Aktif') {
          const rRow = findRowById_(sh, pengganti.id);
          if (rRow > 1) {
            sh.getRange(rRow, 1, 1, headers.length).setValues([[
              pengganti.id, pengganti.tahun, pengganti.semester, pengganti.tglMulai,
              pengganti.tglSelesai, 'Aktif', pengganti.catatan, new Date().toISOString()
            ]]);
          }
        }
        settings.TahunAjaranAktif = pengganti.tahun;
        settings.SemesterAktif = pengganti.semester;
      }
      saveSettingsMap_(ss, settings);
    }

    return getTahunAjaranList();
  });
}

/* ================= ROMBEL ================= */
