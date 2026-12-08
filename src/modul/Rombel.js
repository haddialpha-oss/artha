// ARTHA — modul/Rombel

function getRombelList() {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  const rows = readSheetObjects_(ss, SHEET_NAMES.ROMBEL);
  return rows.map(r => ({
    id: String(r.ID || ''),
    namaKelas: String(r.NamaKelas || ''),
    fase: String(r.Fase || ''),
    tingkat: String(r.Tingkat || ''),
    jenjang: String(r.Jenjang || ''),
    jenisSekolah: String(r.JenisSekolah || 'Sekolah Reguler'),
    tahunAjaran: String(r.TahunAjaran || ''),
    semester: String(r.Semester || 'Ganjil'),
    waliKelas: String(r.WaliKelas || ''),
    catatan: String(r.Catatan || ''),
    // Peran guru di rombel ini: 'Wali Kelas' | 'Guru Kelas' | 'Guru Mapel'; kosong = ikuti setelan Penugasan di Profil.
    peranGuru: ROMBEL_PERAN_.indexOf(String(r.PeranGuru || '')) !== -1 ? String(r.PeranGuru) : ''
  }));
}

const ROMBEL_PERAN_ = ['Wali Kelas', 'Guru Kelas', 'Guru Mapel'];

function saveRombel(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = [
      'ID', 'NamaKelas', 'Fase', 'Tingkat', 'Jenjang', 'JenisSekolah',
      'TahunAjaran', 'Semester', 'WaliKelas', 'Catatan', 'UpdatedAt', 'PeranGuru'
    ];
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.ROMBEL, headers);
    const list = getRombelList();

    const id = String(payload.id || '').trim() || ('RMB-' + Date.now());
    const existingIdx = list.findIndex(x => x.id === id);

    const namaKelas = String(payload.namaKelas || '').trim();
    const tahunAjaran = String(payload.tahunAjaran || '').trim();
    const semester = String(payload.semester || 'Ganjil').trim();
    if (!namaKelas) throw new Error('Nama kelas / rombel wajib diisi.');
    const bentrok = list.find(x => x.id !== id && eqNorm_(x.namaKelas, namaKelas) &&
      eqNorm_(x.tahunAjaran, tahunAjaran) && eqNorm_(x.semester, semester));
    if (bentrok) {
      throw new Error('Rombel "' + namaKelas + '" pada tahun ajaran ' + (tahunAjaran || '-') +
        ' semester ' + semester + ' sudah ada.');
    }

    const rowObj = {
      ID: id,
      NamaKelas: namaKelas,
      Fase: String(payload.fase || '').trim(),
      Tingkat: String(payload.tingkat || '').trim(),
      Jenjang: String(payload.jenjang || '').trim(),
      JenisSekolah: String(payload.jenisSekolah || 'Sekolah Reguler').trim(),
      TahunAjaran: tahunAjaran,
      Semester: semester,
      WaliKelas: String(payload.waliKelas || '').trim(),
      Catatan: String(payload.catatan || '').trim(),
      UpdatedAt: new Date().toISOString(),
      PeranGuru: ROMBEL_PERAN_.indexOf(String(payload.peranGuru || '').trim()) !== -1 ? String(payload.peranGuru).trim() : ''
    };

    if (existingIdx >= 0) {
      sh.getRange(findRowById_(sh, id), 1, 1, headers.length).setValues([headers.map(h => rowObj[h])]);
    } else {
      sh.appendRow(headers.map(h => rowObj[h]));
    }

    return getRombelList();
  });
}

function deleteRombel(id) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const headers = [
      'ID', 'NamaKelas', 'Fase', 'Tingkat', 'Jenjang', 'JenisSekolah',
      'TahunAjaran', 'Semester', 'WaliKelas', 'Catatan', 'UpdatedAt', 'PeranGuru'
    ];
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.ROMBEL, headers);

    if (getRombelList().some(x => x.id === id)) {
      const masihAda = readSheetObjects_(ss, SHEET_NAMES.MURID)
        .filter(m => String(m.KelasID || '') === String(id));
      if (masihAda.length > 0) {
        throw new Error('Rombel ini masih memiliki ' + masihAda.length +
          ' murid. Pindahkan atau hapus murid terlebih dahulu.');
      }

      // Hanya baris rombel yang dihapus. Presensi, nilai, rapor, dan dokumen periode lama
      // sengaja dibiarkan tersimpan sebagai arsip, tidak ikut dihapus.
      const row = findRowById_(sh, id);
      if (row > 1) sh.deleteRow(row);
    }

    return getRombelList();
  });
}

/* ================= MURID & RIWAYAT ================= */
