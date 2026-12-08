// ARTHA — modul/PerencanaanCP
// Data Elemen & CP dan Analisis CP-TP-ATP (dipindahkan dari ARUNDA).
// Kunci data: (NamaMapel, Fase). Daftar mapel diambil dari Data Kurikuler (Intrakurikuler), bukan diketik bebas.

const ELEMEN_CP_HEADERS_ = ['ID', 'NamaMapel', 'Fase', 'NoElemen', 'Elemen', 'CP', 'UpdatedAt'];
const ANALISIS_CP_HEADERS_ = ['ID', 'NamaMapel', 'Fase', 'NoElemen', 'Elemen', 'CP', 'TP', 'LingkupMateri', 'NoUrutTP', 'Tingkat', 'UpdatedAt'];
const ELEMEN_CP_MAKS_ = 10;

function cpCocok_(row, mapel, fase) {
  return eqNorm_(row.NamaMapel, mapel) && faseKode_(row.Fase) === faseKode_(fase);
}

/** Daftar (mapel, fase) yang bisa direncanakan = mapel Intrakurikuler di Data Kurikuler, sesuai urutan input. */
function getDaftarMapelPerencanaan() {
  ensureSheetsInitialized_();
  const items = getKurikulerItemsMapped_(getSpreadsheet_());
  const out = [];
  const idx = {};
  items.forEach(it => {
    if (it.jenis !== 'Intrakurikuler') return;
    const nama = String(it.namaKurikuler || '').trim();
    const fase = faseKode_(it.fase);
    if (!nama || !/^Fase [A-F]$/.test(fase)) return;
    const key = normStr_(nama) + '|' + fase;
    if (!idx[key]) {
      idx[key] = { mapel: nama, fase: fase, tingkat: [], guru: String(it.guruMapel || '') };
      out.push(idx[key]);
    }
    const t = String(it.tingkat || '').trim();
    if (t && idx[key].tingkat.indexOf(t) === -1) idx[key].tingkat.push(t);
  });
  // Urutan = urutan guru menginput di Data Kurikuler (urutan baris), dikelompokkan per fase A-F.
  // sort() pada JS stabil, jadi urutan input dalam satu fase tetap terjaga.
  out.sort((a, b) => a.fase.localeCompare(b.fase));
  return out;
}

function getElemenCP(mapel, fase) {
  ensureSheetsInitialized_();
  const rows = readSheetObjects_(getSpreadsheet_(), SHEET_NAMES.ELEMEN_CP, ELEMEN_CP_HEADERS_)
    .filter(r => cpCocok_(r, mapel, fase))
    .sort((a, b) => Number(a.NoElemen) - Number(b.NoElemen));
  return rows.map(r => ({ noEl: Number(r.NoElemen) || 0, elemen: String(r.Elemen || ''), cp: String(r.CP || '') }));
}

function saveElemenCP(mapel, fase, list) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const m = String(mapel || '').trim();
    const f = faseKode_(fase);
    if (!m || !/^Fase [A-F]$/.test(f)) throw new Error('Pilih mata pelajaran dan fase terlebih dahulu.');

    const bersih = (Array.isArray(list) ? list : [])
      .map(e => ({ elemen: String((e && e.elemen) || '').trim(), cp: String((e && e.cp) || '').trim() }))
      .filter(e => e.elemen || e.cp);
    if (bersih.length > ELEMEN_CP_MAKS_) throw new Error('Maksimal ' + ELEMEN_CP_MAKS_ + ' elemen per mata pelajaran.');
    bersih.forEach((e, i) => {
      if (!e.elemen) throw new Error('Elemen nomor ' + (i + 1) + ' belum diberi nama.');
      if (!e.cp) throw new Error('Capaian Pembelajaran untuk elemen "' + e.elemen + '" belum diisi.');
    });

    const now = new Date().toISOString();
    const stamp = Date.now();
    const baru = bersih.map((e, i) => ['ECP-' + stamp + '-' + (i + 1), m, f, i + 1, e.elemen, e.cp, now]);
    const sh = getOrCreateSheet_(getSpreadsheet_(), SHEET_NAMES.ELEMEN_CP, ELEMEN_CP_HEADERS_);
    replaceRowsByKey_(sh, ELEMEN_CP_HEADERS_.length, row => eqNorm_(row[1], m) && faseKode_(row[2]) === f, baru);
    return { items: getElemenCP(m, f) };
  });
}

/**
 * Gabungkan daftar elemen (sumber utama: Data Elemen & CP) dengan TP yang pernah disimpan.
 * Murni (tanpa akses sheet) agar mudah diuji. Pencocokan 2 tahap: (no + nama) -> nama saja.
 * Sengaja TIDAK mencocokkan berdasarkan nomor: bila elemen dihapus, nomor elemen lain bergeser
 * dan TP bisa menempel ke elemen yang salah tanpa disadari.
 * TP yang elemennya tidak cocok dikembalikan di `yatim` (tidak dibuang); guru memindahkannya sendiri.
 */
function cpGabungAnalisis_(elemenList, rows) {
  const grup = [];
  const peta = {};
  rows.forEach(r => {
    const k = String(r.NoElemen) + '|' + normStr_(r.Elemen);
    if (!peta[k]) {
      peta[k] = { noEl: Number(r.NoElemen) || 0, elemen: String(r.Elemen || ''), cp: String(r.CP || ''), tpList: [], dipakai: false };
      grup.push(peta[k]);
    }
    const tp = {
      tp: String(r.TP || ''), lingkupMateri: String(r.LingkupMateri || ''),
      noUrutTP: r.NoUrutTP === '' || r.NoUrutTP == null ? '' : String(r.NoUrutTP), tingkat: String(r.Tingkat || '')
    };
    if (tp.tp.trim() || tp.lingkupMateri.trim() || tp.noUrutTP.trim()) peta[k].tpList.push(tp);
  });

  const hasil = elemenList.map(e => ({ noEl: e.noEl, elemen: e.elemen, cp: e.cp, tpList: [], _g: null }));
  const tahap = [
    (e, g) => g.noEl === e.noEl && eqNorm_(g.elemen, e.elemen),
    (e, g) => eqNorm_(g.elemen, e.elemen)
  ];
  tahap.forEach(cocok => {
    hasil.forEach(e => {
      if (e._g) return;
      const g = grup.find(x => !x.dipakai && cocok(e, x));
      if (g) { g.dipakai = true; e._g = g; }
    });
  });
  hasil.forEach(e => { e.tpList = e._g ? e._g.tpList : []; delete e._g; });
  const yatim = grup.filter(g => !g.dipakai && g.tpList.length > 0)
    .map(g => ({ noEl: g.noEl, elemen: g.elemen, cp: g.cp, tpList: g.tpList }));
  return { elemen: hasil, yatim: yatim };
}

function getAnalisisCP(mapel, fase) {
  ensureSheetsInitialized_();
  const rows = readSheetObjects_(getSpreadsheet_(), SHEET_NAMES.ANALISIS_CP, ANALISIS_CP_HEADERS_)
    .filter(r => cpCocok_(r, mapel, fase));
  return cpGabungAnalisis_(getElemenCP(mapel, fase), rows);
}

/** Validasi & ratakan hasil edit menjadi baris sheet. Murni. Melempar Error bila ada yang salah. */
function cpSiapkanBarisAnalisis_(mapel, fase, groups, now, stamp) {
  const urutDipakai = {};
  const baris = [];
  let n = 0;
  (Array.isArray(groups) ? groups : []).forEach(g => {
    const namaEl = String((g && g.elemen) || '').trim();
    (Array.isArray(g && g.tpList) ? g.tpList : []).forEach((t, i) => {
      const tp = String((t && t.tp) || '').trim();
      const lm = String((t && t.lingkupMateri) || '').trim();
      const urutRaw = String((t && t.noUrutTP) == null ? '' : t.noUrutTP).trim();
      const tingkat = String((t && t.tingkat) || '').trim();
      if (!tp && !lm && !urutRaw) return; // baris kosong dibuang
      if (!tp) throw new Error('Tujuan Pembelajaran kosong pada elemen "' + namaEl + '" (TP ke-' + (i + 1) + ').');
      let urut = '';
      if (urutRaw !== '') {
        const u = Number(urutRaw);
        if (!Number.isInteger(u) || u <= 0) throw new Error('No Urut TP harus angka bulat positif (elemen "' + namaEl + '").');
        if (urutDipakai[u]) throw new Error('No Urut TP ' + u + ' dipakai lebih dari sekali. Setiap TP harus punya nomor unik.');
        urutDipakai[u] = true;
        urut = u;
      }
      n += 1;
      baris.push(['ACP-' + stamp + '-' + n, mapel, fase, Number(g.noEl) || 0, namaEl, String(g.cp || '').trim(), tp, lm, urut, tingkat, now]);
    });
  });
  return baris;
}

function saveAnalisisCP(mapel, fase, groups) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const m = String(mapel || '').trim();
    const f = faseKode_(fase);
    if (!m || !/^Fase [A-F]$/.test(f)) throw new Error('Pilih mata pelajaran dan fase terlebih dahulu.');
    const baru = cpSiapkanBarisAnalisis_(m, f, groups, new Date().toISOString(), Date.now());
    const sh = getOrCreateSheet_(getSpreadsheet_(), SHEET_NAMES.ANALISIS_CP, ANALISIS_CP_HEADERS_);
    replaceRowsByKey_(sh, ANALISIS_CP_HEADERS_.length, row => eqNorm_(row[1], m) && faseKode_(row[2]) === f, baru);
    return { count: baru.length, data: getAnalisisCP(m, f) };
  });
}
