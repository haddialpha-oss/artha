// ARTHA — modul/Kurikuler

// Kolom bawah ini (MenitPerJP dst.) ditambahkan di KANAN agar sheet lama tidak bergeser.
// AlokasiIntra/AlokasiKoku = JP per TAHUN; JPPerMinggu = JP per MINGGU (dipakai Prota/Promes mapel).
// Yang diisi guru: MenitPerJP, JPPerMinggu, JPPerPertemuan. MenitPerPertemuan = MenitPerJP x JPPerPertemuan
// (dihitung saat simpan, kolomnya dipertahankan agar sheet lama tidak bergeser).
const KURIKULER_HEADERS_ = [
  'ID', 'Jenis', 'Fase', 'Tingkat', 'NamaKurikuler', 'Kode',
  'GuruMapel', 'AlokasiIntra', 'AlokasiKoku', 'TotalJP', 'KKTP',
  'RombelTerkait', 'Catatan', 'UpdatedAt',
  'MenitPerJP', 'JPPerMinggu', 'MenitPerPertemuan', 'JPPerPertemuan',
  'PesertaMode', 'PesertaAgama', 'CaraPenilaian', 'PeranGuru'
];

// Status penugasan guru pada mapel ini; tampil di kolom tanda tangan dokumen perencanaan (ATP, Prota, Promes).
// Kosong (data lama) = ikuti Penugasan Bawaan di Profil.
const PERAN_GURU_ = ['Guru Mapel', 'Guru Kelas', 'Wali Kelas'];

// Peserta mapel: siapa saja murid di kelas yang mengikuti mapel ini.
//   Semua    = seluruh murid kelas (default)
//   Agama    = murid dengan agama tertentu (PesertaAgama), mis. Pendidikan Agama Kristen
//   Tertentu = murid yang dipilih manual per kelas (sheet PesertaMapel)
// CaraPenilaian: 'TP' (nilai per TP, STS, SAS) | 'NilaiAkhir' (nilai akhir + deskripsi saja) | '' (data lama: ikut setelan Penugasan).
const PESERTA_MODE_ = ['Semua', 'Agama', 'Tertentu'];
const AGAMA_DAFTAR_ = ['Islam', 'Kristen', 'Katolik', 'Buddha', 'Hindu', 'Khonghucu', 'Kepercayaan'];
const CARA_NILAI_ = ['TP', 'NilaiAkhir'];
const PESERTA_MAPEL_HEADERS_ = ['ID', 'KurikulerID', 'KelasID', 'MuridID', 'UpdatedAt'];
const PESERTA_MAPEL_TEKS_ = [1, 2, 3, 4, 5];   // semua kolom teks (ID murid bisa berupa angka murni)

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
      menitPerMinggu: menitJp * jpMinggu,
      pesertaMode: PESERTA_MODE_.indexOf(String(r.PesertaMode || '')) !== -1 ? String(r.PesertaMode) : 'Semua',
      pesertaAgama: AGAMA_DAFTAR_.indexOf(String(r.PesertaAgama || '')) !== -1 ? String(r.PesertaAgama) : '',
      caraPenilaian: CARA_NILAI_.indexOf(String(r.CaraPenilaian || '')) !== -1 ? String(r.CaraPenilaian) : '',
      peranGuru: PERAN_GURU_.indexOf(String(r.PeranGuru || '')) !== -1 ? String(r.PeranGuru) : ''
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
    rombelList: rombelList,
    pesertaList: getPesertaMapelList_(ss)
  };
}

/** Susun satu objek baris Kurikuler dari payload form. Murni (tanpa akses sheet). */
function kurikulerBaris_(payload, id, tingkat, kode) {
  const intra = Number(payload.alokasiIntra || 0);
  const koku = Number(payload.alokasiKoku || 0);
  const menitJp = numOr_(payload.menitPerJp, 0);
  const jpPertemuan = numOr_(payload.jpPerPertemuan, 0);
  const jenis = String(payload.jenis || 'Intrakurikuler').trim();

  // Peserta & cara penilaian hanya bermakna untuk Intrakurikuler.
  let mode = 'Semua', agama = '', cara = '', peran = '';
  if (jenis === 'Intrakurikuler') {
    const pg = String(payload.peranGuru || '').trim();
    peran = PERAN_GURU_.indexOf(pg) !== -1 ? pg : '';
    const m = String(payload.pesertaMode || 'Semua').trim();
    mode = PESERTA_MODE_.indexOf(m) !== -1 ? m : 'Semua';
    if (mode === 'Agama') {
      agama = String(payload.pesertaAgama || '').trim();
      if (AGAMA_DAFTAR_.indexOf(agama) === -1) throw new Error('Pilih agama peserta mata pelajaran.');
    }
    const c = String(payload.caraPenilaian || '').trim();
    cara = CARA_NILAI_.indexOf(c) !== -1 ? c : '';
  }
  return {
    ID: id,
    Jenis: jenis,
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
    JPPerPertemuan: jpPertemuan,
    PesertaMode: mode,
    PesertaAgama: agama,
    CaraPenilaian: cara,
    PeranGuru: peran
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
      return { items: getKurikulerItemsMapped_(ss), masterMapel: getMasterMapelList_(ss), dilewati: dilewati, dibuat: baru.length, pesertaList: getPesertaMapelList_(ss) };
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
      dibuat: 1,
      pesertaList: getPesertaMapelList_(ss)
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
    // Bersihkan daftar peserta yang menempel pada mapel ini.
    const shPes = getOrCreateSheet_(ss, SHEET_NAMES.PESERTA_MAPEL, PESERTA_MAPEL_HEADERS_);
    replaceRowsByKey_(shPes, PESERTA_MAPEL_HEADERS_.length, r => String(r[1]) === String(id), [], PESERTA_MAPEL_TEKS_);
    return { items: getKurikulerItemsMapped_(ss), pesertaList: getPesertaMapelList_(ss) };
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

/* ================= PESERTA MAPEL (mode "Tertentu") ================= */

function getPesertaMapelList_(ss) {
  return readSheetObjects_(ss, SHEET_NAMES.PESERTA_MAPEL, PESERTA_MAPEL_HEADERS_).map(r => ({
    kurikulerId: String(r.KurikulerID || ''),
    kelasId: String(r.KelasID || ''),
    muridId: String(r.MuridID || '')
  })).filter(x => x.kurikulerId && x.kelasId && x.muridId);
}

/**
 * Data untuk jendela "Atur Peserta": rombel tertaut beserta murid aktif dan tanda sudah dipilih.
 * Rombel dibatasi pada tahun ajaran aktif bila ada; jika tidak ada yang cocok, semua rombel tertaut ditampilkan.
 */
function getKalonPesertaMapel(kurikulerId) {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  const rombelList = getRombelList();
  const item = getKurikulerItemsMapped_(ss, rombelList).find(x => x.id === String(kurikulerId));
  if (!item) throw new Error('Mata pelajaran tidak ditemukan.');
  const taAktif = String(getSettingsMap_(ss).TahunAjaranAktif || '').trim();
  let kelas = kurikulerRombelTertaut_(item, rombelList);
  const kelasTA = kelas.filter(r => String(r.tahunAjaran || '').trim() === taAktif);
  if (taAktif && kelasTA.length > 0) kelas = kelasTA;

  const dipilih = {};
  getPesertaMapelList_(ss).filter(p => p.kurikulerId === item.id).forEach(p => { dipilih[p.kelasId + '|' + p.muridId] = true; });
  const murid = getMuridListMapped_(ss, true, rombelList).filter(m => (m.statusMurid || 'Aktif') === 'Aktif');

  return {
    item: { id: item.id, nama: item.namaKurikuler, fase: item.fase, tingkat: item.tingkat, pesertaMode: item.pesertaMode },
    kelas: kelas.map(rm => ({
      id: rm.id, namaKelas: rm.namaKelas, tahunAjaran: rm.tahunAjaran,
      murid: murid.filter(m => m.kelasId === rm.id)
        .sort((a, b) => String(a.namaPesertaDidik).localeCompare(String(b.namaPesertaDidik), 'id'))
        .map(m => ({ id: m.id, nama: m.namaPesertaDidik, agama: m.agama || '', dipilih: !!dipilih[rm.id + '|' + m.id] }))
    }))
  };
}

/** daftar = [{ kelasId, muridIds: [...] }]. Mengganti peserta hanya pada kelas yang dikirim. */
function savePesertaMapel(kurikulerId, daftar) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const kid = String(kurikulerId || '').trim();
    const rombelList = getRombelList();
    if (!getKurikulerItemsMapped_(ss, rombelList).some(x => x.id === kid)) throw new Error('Mata pelajaran tidak ditemukan.');

    const murid = getMuridListMapped_(ss, true, rombelList);
    const kelasDari = {};
    murid.forEach(m => { kelasDari[m.id] = m.kelasId; });
    const kelasValid = {};
    rombelList.forEach(r => { kelasValid[r.id] = true; });

    const sh = getOrCreateSheet_(ss, SHEET_NAMES.PESERTA_MAPEL, PESERTA_MAPEL_HEADERS_);
    const now = new Date().toISOString();
    const stamp = Date.now();
    const kelasDikirim = {};
    const baru = [];
    let n = 0;
    (Array.isArray(daftar) ? daftar : []).forEach(d => {
      const kelasId = String((d && d.kelasId) || '').trim();
      if (!kelasValid[kelasId]) throw new Error('Rombel tidak dikenal.');
      kelasDikirim[kelasId] = true;
      const sudah = {};
      (Array.isArray(d.muridIds) ? d.muridIds : []).forEach(mid => {
        const id = String(mid || '').trim();
        if (!id || sudah[id]) return;
        if (kelasDari[id] !== kelasId) throw new Error('Ada murid yang bukan anggota rombel terpilih.');
        sudah[id] = true;
        n += 1;
        baru.push(['PSM-' + stamp + '-' + n, kid, kelasId, id, now]);
      });
    });
    replaceRowsByKey_(sh, PESERTA_MAPEL_HEADERS_.length, r => String(r[1]) === kid && kelasDikirim[String(r[2])], baru, PESERTA_MAPEL_TEKS_);
    return { pesertaList: getPesertaMapelList_(ss) };
  });
}
