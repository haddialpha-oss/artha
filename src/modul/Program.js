// ARTHA — modul/Program
// Program Tahunan (Prota) dan Program Semester (Promes), dipindahkan dari ARUNDA.
// Bahannya Alur Tujuan Pembelajaran (getATPDokumen). Kunci data: (NamaMapel, Fase, Tingkat, teks TP).
// Teks TP dipakai sebagai kunci (bukan kode "2.1") supaya menambah/menyisipkan TP di Analisis tidak mengacaukan data tersimpan.

const PROGRAM_TAHUNAN_HEADERS_ = ['ID', 'NamaMapel', 'Fase', 'Tingkat', 'TP', 'Semester', 'JumlahMinggu', 'Keterangan', 'UpdatedAt'];
const PROGRAM_SEMESTER_HEADERS_ = ['ID', 'NamaMapel', 'Fase', 'Tingkat', 'Semester', 'TP', 'Minggu', 'UpdatedAt'];
const PROGRAM_SEMESTER_LIST_ = ['GANJIL', 'GENAP'];
const PROTA_TEKS_ = [1, 2, 3, 4, 5, 6, 8, 9];              // JumlahMinggu (7) tetap angka
const PROMES_TEKS_ = [1, 2, 3, 4, 5, 6, 7, 8];             // semua teks, termasuk Minggu
const PROMES_JUMLAH_MINGGU_ = 30;       // 6 bulan x 5 minggu
const PROMES_AWALAN_ = 'w';             // "w" + 30 angka 0/1. Angka murni dibaca Sheets sebagai bilangan (nol di depan hilang).
const PROTA_MINGGU_MAKS_ = 60;

function programKunciTP_(tingkat, tp) {
  return normStr_(tingkat) + '|' + normStr_(tp);
}

function programSemesterValid_(v) {
  const s = String(v == null ? '' : v).trim().toUpperCase();
  return PROGRAM_SEMESTER_LIST_.indexOf(s) !== -1 ? s : '';
}

/** Apakah tingkat ini diajarkan di rombel SLB? Rombel tingkat itu (tahun ajaran aktif dulu), lalu setelan Profil. */
function programIsSLB_(tingkat, rombelList, settings) {
  const t = normStr_(tingkat);
  const taAktif = String((settings || {}).TahunAjaranAktif || '').trim();
  const cocok = (rombelList || []).filter(r => normStr_(r.tingkat) === t);
  const pilih = cocok.find(r => String(r.tahunAjaran || '').trim() === taAktif) || cocok[0];
  const js = String((pilih && pilih.jenisSekolah) || (settings || {}).JenisSekolah || '').trim().toLowerCase();
  return js.indexOf('luar biasa') !== -1 || js.indexOf('slb') !== -1;
}

/** Minggu efektif yang tersedia untuk satu tingkat (sumber yang sama dengan Pengorganisasian). */
function programAlokasi_(tingkat, isSLB) {
  const m = mingguEfektifDefault_(tingkat, isSLB);
  return { slb: !!isSLB, ganjil: m.intraSem1, genap: m.intraSem2, total: m.intraSem1 + m.intraSem2 };
}

/** Dokumen ATP + isian Prota tersimpan + alokasi minggu per tingkat. Dasar Prota dan Promes. */
function getProtaData(mapel, fase) {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  const doc = getATPDokumen(mapel, fase);
  const saved = readSheetObjects_(ss, SHEET_NAMES.PROGRAM_TAHUNAN, PROGRAM_TAHUNAN_HEADERS_)
    .filter(r => cpCocok_(r, mapel, fase))
    .map(r => ({
      tingkat: String(r.Tingkat || ''), tp: String(r.TP || ''),
      semester: programSemesterValid_(r.Semester),
      jumlahMinggu: (r.JumlahMinggu === '' || r.JumlahMinggu == null) ? '' : Number(r.JumlahMinggu),
      keterangan: String(r.Keterangan || '')
    }));
  const rombelList = getRombelList();
  const settings = getSettingsMap_(ss);
  const alokasi = {};
  doc.tingkatList.forEach(tk => { alokasi[tk] = programAlokasi_(tk, programIsSLB_(tk, rombelList, settings)); });
  return {
    doc: doc, saved: saved, alokasi: alokasi, tingkatList: doc.tingkatList,
    tanpaKelas: doc.atpList.filter(t => !t.tingkat).length     // TP bernomor tetapi belum diberi kelas: tidak bisa masuk Prota
  };
}

/** Validasi baris Prota dan susun baris sheet. Murni. Baris kosong (tanpa semester, minggu, ket) tidak disimpan. */
function protaSiapkanBaris_(mapel, fase, rows, now, stamp) {
  const seen = {};
  const out = [];
  let n = 0;
  (Array.isArray(rows) ? rows : []).forEach((r, i) => {
    const tingkat = String((r && r.tingkat) || '').trim();
    const tp = String((r && r.tp) || '').trim();
    if (!tingkat || !tp) throw new Error('Baris ke-' + (i + 1) + ' tidak lengkap: kelas dan TP wajib ada.');
    const semRaw = String((r && r.semester) || '').trim();
    const sem = programSemesterValid_(semRaw);
    if (semRaw && !sem) throw new Error('Semester harus GANJIL atau GENAP (TP: "' + tp.slice(0, 40) + '").');
    let minggu = '';
    const mRaw = String(r && r.jumlahMinggu != null ? r.jumlahMinggu : '').trim();
    if (mRaw !== '') {
      const m = Number(mRaw);
      if (!Number.isInteger(m) || m < 0 || m > PROTA_MINGGU_MAKS_) {
        throw new Error('Jumlah minggu harus bilangan bulat 0 sampai ' + PROTA_MINGGU_MAKS_ + ' (TP: "' + tp.slice(0, 40) + '").');
      }
      minggu = m;
    }
    const key = programKunciTP_(tingkat, tp);
    if (seen[key]) return;
    seen[key] = true;
    const ket = String((r && r.keterangan) || '').trim();
    if (!sem && minggu === '' && !ket) return;
    n += 1;
    out.push(['PTH-' + stamp + '-' + n, mapel, fase, tingkat, tp, sem, minggu, ket, now]);
  });
  return out;
}

function saveProta(mapel, fase, rows) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const m = String(mapel || '').trim();
    const f = faseKode_(fase);
    if (!m || !/^Fase [A-F]$/.test(f)) throw new Error('Pilih mata pelajaran dan fase terlebih dahulu.');
    const baru = protaSiapkanBaris_(m, f, rows, new Date().toISOString(), Date.now());
    const sh = getOrCreateSheet_(getSpreadsheet_(), SHEET_NAMES.PROGRAM_TAHUNAN, PROGRAM_TAHUNAN_HEADERS_);
    replaceRowsByKey_(sh, PROGRAM_TAHUNAN_HEADERS_.length, row => eqNorm_(row[1], m) && faseKode_(row[2]) === f, baru, PROTA_TEKS_);
    return { disimpan: baru.length, data: getProtaData(m, f) };
  });
}

/* ---------------- Promes ---------------- */

/**
 * Isi sel Minggu yang sah: "w" + 30 angka 0/1 (bentuk baru) atau 30 angka 0/1 polos (bila tidak sempat diubah jadi bilangan).
 * Selain itu (mis. 1.11e+24 hasil konversi Sheets pada versi sebelumnya) TIDAK sah: nol di depannya sudah hilang
 * sehingga posisi minggunya tidak bisa dipulihkan.
 */
function promesMingguSah_(s) {
  const str = String(s == null ? '' : s).trim();
  if (new RegExp('^' + PROMES_AWALAN_ + '[01]{' + PROMES_JUMLAH_MINGGU_ + '}$').test(str)) return str.slice(PROMES_AWALAN_.length);
  if (new RegExp('^[01]{' + PROMES_JUMLAH_MINGGU_ + '}$').test(str)) return str;
  return '';
}

/** Isi sel Minggu -> 30 boolean. Isi tidak sah dianggap kosong (semua false), bukan ditafsirkan sembarangan. */
function promesPecahMinggu_(s) {
  const bits = promesMingguSah_(s);
  const out = [];
  for (let i = 0; i < PROMES_JUMLAH_MINGGU_; i++) out.push(bits.charAt(i) === '1');
  return out;
}

/** 30 boolean -> 30 karakter 0/1 (tanpa awalan; awalan ditambahkan saat menulis ke sheet). */
function promesGabungMinggu_(arr) {
  let s = '';
  for (let i = 0; i < PROMES_JUMLAH_MINGGU_; i++) {
    const v = Array.isArray(arr) ? arr[i] : false;
    s += (v === true || v === 1 || v === '1') ? '1' : '0';
  }
  return s;
}

/**
 * Data Promes untuk satu (mapel, fase, tingkat, semester): butir ATP kelas itu yang di Prota diberi semester tersebut,
 * berurutan menurut No Urut, lengkap dengan minggu yang sudah dicentang.
 * tingkat kosong/tidak dikenal -> tingkat pertama yang punya TP.
 */
function getPromesData(mapel, fase, tingkat, semester) {
  ensureSheetsInitialized_();
  const sem = programSemesterValid_(semester) || 'GANJIL';
  const p = getProtaData(mapel, fase);
  let tk = String(tingkat || '').trim();
  if (!tk || p.tingkatList.indexOf(tk) === -1) tk = p.tingkatList[0] || '';

  const protaPeta = {};
  p.saved.forEach(s => { protaPeta[programKunciTP_(s.tingkat, s.tp)] = s; });
  const minggu = {};
  let centangRusak = 0;
  readSheetObjects_(getSpreadsheet_(), SHEET_NAMES.PROGRAM_SEMESTER, PROGRAM_SEMESTER_HEADERS_)
    .filter(r => cpCocok_(r, mapel, fase) && eqNorm_(r.Tingkat, tk) && programSemesterValid_(r.Semester) === sem)
    .forEach(r => {
      const raw = String(r.Minggu == null ? '' : r.Minggu);
      minggu[normStr_(r.TP)] = raw;
      if (raw.trim() !== '' && promesMingguSah_(raw) === '') centangRusak += 1;
    });

  const items = p.doc.atpList.filter(t => t.tingkat === tk);
  const rows = [];
  let belumSemester = 0;
  items.forEach(t => {
    const sp = protaPeta[programKunciTP_(tk, t.tp)];
    if (!sp || !sp.semester) { belumSemester += 1; return; }
    if (sp.semester !== sem) return;
    rows.push({
      kode: t.kode, tp: t.tp, elemen: t.elemen, noEl: t.noEl, noUrutTP: t.noUrutTP, tingkat: tk,
      jumlahMingguProta: Number(sp.jumlahMinggu) || 0,
      minggu: promesPecahMinggu_(minggu[normStr_(t.tp)])
    });
  });
  return {
    mapel: String(mapel || ''), fase: faseKode_(fase), tingkat: tk, semester: sem,
    tingkatList: p.tingkatList, rows: rows, belumSemester: belumSemester, totalATP: items.length, centangRusak: centangRusak,
    adaElemen: p.doc.adaElemen, alokasi: p.alokasi[tk] || null
  };
}

/** Validasi dan susun baris Promes. Murni. Hanya baris yang punya minimal satu centang yang disimpan. */
function promesSiapkanBaris_(mapel, fase, tingkat, semester, rows, now, stamp) {
  const out = [];
  const seen = {};
  let n = 0;
  (Array.isArray(rows) ? rows : []).forEach((r, i) => {
    const tp = String((r && r.tp) || '').trim();
    if (!tp) throw new Error('Baris ke-' + (i + 1) + ' tidak punya TP.');
    if (Array.isArray(r.minggu) && r.minggu.length !== PROMES_JUMLAH_MINGGU_) {
      throw new Error('Jumlah kolom minggu harus ' + PROMES_JUMLAH_MINGGU_ + ' (baris ke-' + (i + 1) + ').');
    }
    const key = normStr_(tp);
    if (seen[key]) return;
    seen[key] = true;
    const s = promesGabungMinggu_(r.minggu);
    if (s.indexOf('1') === -1) return;
    n += 1;
    out.push(['PSM-' + stamp + '-' + n, mapel, fase, tingkat, semester, tp, PROMES_AWALAN_ + s, now]);
  });
  return out;
}

function savePromes(mapel, fase, tingkat, semester, rows) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const m = String(mapel || '').trim();
    const f = faseKode_(fase);
    const tk = String(tingkat || '').trim();
    const sem = programSemesterValid_(semester);
    if (!m || !/^Fase [A-F]$/.test(f)) throw new Error('Pilih mata pelajaran dan fase terlebih dahulu.');
    if (!tk) throw new Error('Pilih tingkat terlebih dahulu.');
    if (!sem) throw new Error('Semester harus GANJIL atau GENAP.');
    const baru = promesSiapkanBaris_(m, f, tk, sem, rows, new Date().toISOString(), Date.now());
    const sh = getOrCreateSheet_(getSpreadsheet_(), SHEET_NAMES.PROGRAM_SEMESTER, PROGRAM_SEMESTER_HEADERS_);
    replaceRowsByKey_(sh, PROGRAM_SEMESTER_HEADERS_.length,
      row => eqNorm_(row[1], m) && faseKode_(row[2]) === f && eqNorm_(row[3], tk) && programSemesterValid_(row[4]) === sem, baru, PROMES_TEKS_);
    return { disimpan: baru.length, data: getPromesData(m, f, tk, sem) };
  });
}
