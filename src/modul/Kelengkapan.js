// ARTHA — modul/Kelengkapan

function getTPListMapped_(ss) {
  const rows = readSheetObjects_(ss, SHEET_NAMES.TP_INTRA);
  return rows.map(r => ({
    id: String(r.ID || ''),
    kelasId: String(r.KelasID || ''),
    tahunAjaran: String(r.TahunAjaran || ''),
    semester: String(r.Semester || 'Ganjil'),
    kurikulerId: String(r.KurikulerID || ''),
    kodeTP: String(r.KodeTP || ''),
    deskripsiTP: String(r.DeskripsiTP || ''),
    urutan: Number(r.Urutan || 0)
  }));
}

function getDPLListMapped_(ss) {
  const rows = readSheetObjects_(ss, SHEET_NAMES.DPL_KOKU);
  return rows.map(r => ({
    id: String(r.ID || ''),
    kelasId: String(r.KelasID || ''),
    tahunAjaran: String(r.TahunAjaran || ''),
    semester: String(r.Semester || 'Ganjil'),
    dplItems: parseJsonSafe_(r.DplJson, [])
  }));
}

function getEkskulKompListMapped_(ss) {
  const rows = readSheetObjects_(ss, SHEET_NAMES.KOMP_EKSKUL);
  return rows.map(r => ({
    id: String(r.ID || ''),
    kelasId: String(r.KelasID || ''),
    tahunAjaran: String(r.TahunAjaran || ''),
    semester: String(r.Semester || 'Ganjil'),
    namaEkskul: String(r.NamaEkskul || ''),
    kompetensiList: parseJsonSafe_(r.KompetensiJson, [])
  }));
}

function getKelengkapanKurikulerData() {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  const rombelList = getRombelList();
  return {
    settings: getSettingsMap_(ss),
    rombelList: rombelList,
    kurikulerItems: getKurikulerItemsMapped_(ss, rombelList),
    orgList: getPengorganisasianListMapped_(ss),
    tpList: getTPListMapped_(ss),
    dplList: getDPLListMapped_(ss),
    ekskulKompList: getEkskulKompListMapped_(ss)
  };
}

/**
 * true bila isi baris lama berbeda dengan baris baru pada kolom selain `skipIdx`.
 * `kolomTanggal` (opsional) dinormalkan ke yyyy-MM-dd karena sel tanggal bisa berisi objek Date.
 */
function barisBerbeda_(lama, baru, skipIdx, kolomTanggal) {
  for (let j = 0; j < baru.length; j++) {
    if (j === skipIdx) continue;
    let a = lama[j];
    if (j === kolomTanggal) a = formatDateYMD_(a);
    a = String(a === null || a === undefined ? '' : a).trim();
    const b = String(baru[j] === null || baru[j] === undefined ? '' : baru[j]).trim();
    if (a !== b) return true;
  }
  return false;
}

/**
 * Simpan TP satu periode (kelas + TA + semester) tanpa menulis ulang seluruh sheet:
 * baris yang isinya sama dibiarkan, baris yang berubah ditimpa di tempatnya, baris baru
 * di-append, dan baris periode yang tidak lagi dikirim dihapus. Baris periode lain tidak disentuh.
 */
function saveTPIntrakurikuler(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = [
      'ID', 'KelasID', 'TahunAjaran', 'Semester', 'KurikulerID',
      'KodeTP', 'DeskripsiTP', 'Urutan', 'UpdatedAt'
    ];
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.TP_INTRA, headers);
    const nCol = Math.max(sh.getLastColumn(), headers.length);
    const hdrs = sh.getRange(1, 1, 1, nCol).getValues()[0].map(h => String(h || '').trim());
    const col = name => hdrs.indexOf(name);

    const kelasId = String(payload.kelasId || '').trim();
    const tahunAjaran = String(payload.tahunAjaran || '').trim();
    const semester = String(payload.semester || 'Ganjil').trim();
    const items = Array.isArray(payload.items) ? payload.items : [];
    const nowIso = new Date().toISOString();

    const lastRow = sh.getLastRow();
    const periodeRows = {}; // ID -> { row, values } khusus periode ini
    if (lastRow > 1) {
      sh.getRange(2, 1, lastRow - 1, nCol).getValues().forEach((row, i) => {
        if (row.every(c => String(c === null || c === undefined ? '' : c).trim() === '')) return;
        if (!eqNorm_(row[col('KelasID')], kelasId)) return;
        if (!eqNorm_(row[col('TahunAjaran')], tahunAjaran)) return;
        if (!eqNorm_(row[col('Semester')], semester)) return;
        periodeRows[String(row[col('ID')])] = { row: i + 2, values: row };
      });
    }

    const dipakai = {};
    const tambahan = [];
    items.forEach((it, i) => {
      const id = String(it.id || '').trim() || ('TP-' + Date.now() + '-' + i);
      const rowObj = {
        ID: id,
        KelasID: kelasId,
        TahunAjaran: tahunAjaran,
        Semester: semester,
        KurikulerID: String(it.kurikulerId || '').trim(),
        KodeTP: String(it.kodeTP || ('TP-' + (i + 1))).trim(),
        DeskripsiTP: String(it.deskripsiTP || '').trim(),
        Urutan: Number(it.urutan || (i + 1)),
        UpdatedAt: nowIso
      };
      const values = hdrs.map(h => (rowObj[h] === undefined ? '' : String(rowObj[h])));
      const lama = periodeRows[id];
      if (lama) {
        dipakai[id] = true;
        if (barisBerbeda_(lama.values, values, col('UpdatedAt'))) {
          sh.getRange(lama.row, 1, 1, nCol).setValues([values]);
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
      sh.getRange(start, 1, tambahan.length, nCol).setValues(tambahan);
    }

    return { tpList: getTPListMapped_(ss) };
  });
}

function saveDPLKokurikuler(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = ['ID', 'KelasID', 'TahunAjaran', 'Semester', 'DplJson', 'UpdatedAt'];
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.DPL_KOKU, headers);
    const existing = getDPLListMapped_(ss);

    const kelasId = String(payload.kelasId || '').trim();
    const tahunAjaran = String(payload.tahunAjaran || '').trim();
    const semester = String(payload.semester || 'Ganjil').trim();
    const dplItems = Array.isArray(payload.dplItems) ? payload.dplItems : [];
    const nowIso = new Date().toISOString();

    const idx = existing.findIndex(
      x => eqNorm_(x.kelasId, kelasId) && eqNorm_(x.tahunAjaran, tahunAjaran) && eqNorm_(x.semester, semester)
    );
    const id = idx >= 0 ? existing[idx].id : ('DPL-' + Date.now());

    const rowObj = {
      ID: id,
      KelasID: kelasId,
      TahunAjaran: tahunAjaran,
      Semester: semester,
      DplJson: JSON.stringify(dplItems),
      UpdatedAt: nowIso
    };

    if (idx >= 0) {
      sh.getRange(findRowById_(sh, id), 1, 1, headers.length).setValues([headers.map(h => rowObj[h])]);
    } else {
      sh.appendRow(headers.map(h => rowObj[h]));
    }

    return { dplList: getDPLListMapped_(ss) };
  });
}

function saveKompetensiEkskul(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = [
      'ID', 'KelasID', 'TahunAjaran', 'Semester', 'NamaEkskul',
      'KompetensiJson', 'UpdatedAt'
    ];
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.KOMP_EKSKUL, headers);
    const nCol = Math.max(sh.getLastColumn(), headers.length);
    const hdrs = sh.getRange(1, 1, 1, nCol).getValues()[0].map(h => String(h || '').trim());
    const col = name => hdrs.indexOf(name);

    const kelasId = String(payload.kelasId || '').trim();
    const tahunAjaran = String(payload.tahunAjaran || '').trim();
    const semester = String(payload.semester || 'Ganjil').trim();
    const groups = Array.isArray(payload.ekskulGroups) ? payload.ekskulGroups : [];
    const nowIso = new Date().toISOString();

    const lastRow = sh.getLastRow();
    const periodeRows = {}; // ID -> { row, values } khusus periode ini
    const perNama = {};     // nama ekskul (dinormalisasi) -> ID
    if (lastRow > 1) {
      sh.getRange(2, 1, lastRow - 1, nCol).getValues().forEach((row, i) => {
        if (row.every(c => String(c === null || c === undefined ? '' : c).trim() === '')) return;
        if (!eqNorm_(row[col('KelasID')], kelasId)) return;
        if (!eqNorm_(row[col('TahunAjaran')], tahunAjaran)) return;
        if (!eqNorm_(row[col('Semester')], semester)) return;
        const id = String(row[col('ID')]);
        periodeRows[id] = { row: i + 2, values: row };
        perNama[normStr_(row[col('NamaEkskul')])] = id;
      });
    }

    const dipakai = {};
    const tambahan = [];
    groups.forEach((g, i) => {
      const namaEkskul = String(g.namaEkskul || '').trim();
      if (!namaEkskul) return;
      const idKirim = String(g.id || '').trim();
      // Kelompok tanpa ID dicocokkan lewat nama ekskul supaya tidak menjadi baris duplikat.
      const id = (idKirim && periodeRows[idKirim]) ? idKirim : (perNama[normStr_(namaEkskul)] || '');
      const rowObj = {
        ID: id || ('EKSK-' + Date.now() + '-' + i),
        KelasID: kelasId,
        TahunAjaran: tahunAjaran,
        Semester: semester,
        NamaEkskul: namaEkskul,
        KompetensiJson: JSON.stringify(Array.isArray(g.kompetensiList) ? g.kompetensiList : []),
        UpdatedAt: nowIso
      };
      const values = hdrs.map(h => (rowObj[h] === undefined ? '' : String(rowObj[h])));
      const lama = id ? periodeRows[id] : null;
      if (lama) {
        dipakai[id] = true;
        if (barisBerbeda_(lama.values, values, col('UpdatedAt'))) {
          sh.getRange(lama.row, 1, 1, nCol).setValues([values]);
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
      sh.getRange(start, 1, tambahan.length, nCol).setValues(tambahan);
    }

    return { ekskulKompList: getEkskulKompListMapped_(ss) };
  });
}
