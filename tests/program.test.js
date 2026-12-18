// Uji backend Program Tahunan (Prota) dan Program Semester (Promes).
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..', 'src') + '/';
const read = f => fs.readFileSync(R + f, 'utf8');
let ok = 0, gagal = 0;
const t = (n, c) => { c ? ok++ : (gagal++, console.log('GAGAL:', n)); };
const err = f => { try { f(); return null; } catch (e) { return e.message; } };

/* ---------- harness backend ---------- */
const HE = ['ID','NamaMapel','Fase','NoElemen','Elemen','CP','UpdatedAt'];
const HA = ['ID','NamaMapel','Fase','NoElemen','Elemen','CP','TP','LingkupMateri','NoUrutTP','Tingkat','UpdatedAt'];
const { mk } = require('./helpers/sheet-mock.js');
const SH = { ElemenCP: mk(HE), AnalisisCPATP: mk(HA), ProgramTahunan: mk(['ID','NamaMapel','Fase','Tingkat','TP','Semester','JumlahMinggu','Keterangan','UpdatedAt']),
  ProgramSemester: mk(['ID','NamaMapel','Fase','Tingkat','Semester','TP','Minggu','UpdatedAt']) };
const ROMBEL = [{ id: 'R1', namaKelas: 'XI.A', fase: 'Fase F', tingkat: 'XI', tahunAjaran: '2026/2027', jenisSekolah: 'Sekolah Reguler' }];
const SETTINGS = { TahunAjaranAktif: '2026/2027', JenisSekolah: 'Sekolah Reguler' };
const ctx = `
const SHEET_NAMES = { ELEMEN_CP: 'ElemenCP', ANALISIS_CP: 'AnalisisCPATP', PROGRAM_TAHUNAN: 'ProgramTahunan', PROGRAM_SEMESTER: 'ProgramSemester' };
const LockService = { getUserLock: () => ({ waitLock() {}, releaseLock() {} }) };
function ensureSheetsInitialized_() {} function getSpreadsheet_() { return {}; }
function getOrCreateSheet_(ss, name) { return SH[name]; }
function readSheetObjects_(ss, name) { const s = SH[name]; return s.rows.map(r => { const o = {}; s.h.forEach((k, i) => o[k] = r[i]); return o; }); }
function getKurikulerItemsMapped_() { return []; }
function getRombelList() { return ROMBEL; }
function getSettingsMap_() { return SETTINGS; }
`;
const dbSrc = read('core/Database.js').match(/function replaceRowsByKey_[\s\S]*$/)[0];
const api = new Function('SH', 'ROMBEL', 'SETTINGS', ctx + read('core/Util.js') + read('modul/PerencanaanCP.js') + read('modul/Pengorganisasian.js') + read('modul/Program.js') + dbSrc +
  ';return { mingguEfektifDefault_, programIsSLB_, programAlokasi_, protaSiapkanBaris_, saveProta, getProtaData, getPromesData, savePromes, promesPecahMinggu_, promesGabungMinggu_, saveElemenCP, saveAnalisisCP };')(SH, ROMBEL, SETTINGS);

/* ===== minggu efektif: hasil ekstraksi identik dengan logika lama ===== */
const lama = fs.readFileSync('/tmp/prev34/src/modul/Pengorganisasian.js', 'utf8');
const badan = lama.match(/const t = String\(rm\.tingkat[\s\S]*?intraSem2: intraSem2\n  \};/)[0]
  .replace("const t = String(rm.tingkat || '').trim().toUpperCase();", "const t = String(tingkatMasuk || '').trim().toUpperCase();")
  .replace(/const js = [^\n]*\n\s*const isSLB = [^\n]*\n/, '');
const logikaLama = new Function('tingkatMasuk', 'isSLB', badan.replace(/^const t = /m, 'const t = ') + '')
let sama = true, jumlahKasus = 0;
['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','1','6','7','9','12','',' vii ','x?', null].forEach(tk => [false, true].forEach(slb => {
  jumlahKasus += 1;
  const a = JSON.stringify(api.mingguEfektifDefault_(tk, slb)), b = JSON.stringify(logikaLama(tk, slb));
  if (a !== b) { sama = false; console.log('  beda:', tk, slb, a, b); }
}));
t('mingguEfektifDefault_ identik dengan logika lama untuk ' + jumlahKasus + ' kombinasi tingkat dan jenis sekolah', sama && jumlahKasus === 42);
const al = (tk, slb) => { const a = api.programAlokasi_(tk, slb); return a.ganjil + '/' + a.genap + '=' + a.total; };
t('alokasi reguler: VII 20/16=36, IX 20/12=32, XII 20/12=32, XI 20/16=36', al('VII', false) === '20/16=36' && al('IX', false) === '20/12=32' && al('XII', false) === '20/12=32' && al('XI', false) === '20/16=36');
t('alokasi SLB (cocok dengan ARUNDA): SD kelas VI 20/12=32, VII 15/12=27, IX 15/9=24, XI 15/12=27, XII 15/9=24', al('VI', true) === '20/12=32' && al('VII', true) === '15/12=27' && al('IX', true) === '15/9=24' && al('XI', true) === '15/12=27' && al('XII', true) === '15/9=24');
t('jenis sekolah SLB: dari rombel tingkat itu, lalu setelan Profil', api.programIsSLB_('VII', [{ tingkat: 'VII', jenisSekolah: 'Sekolah Luar Biasa', tahunAjaran: 'x' }], { JenisSekolah: 'Sekolah Reguler' }) === true
  && api.programIsSLB_('VII', [], { JenisSekolah: 'Sekolah Luar Biasa' }) === true && api.programIsSLB_('VII', [], {}) === false
  && api.programIsSLB_('VII', [{ tingkat: 'VII', jenisSekolah: 'Sekolah Reguler' }], { JenisSekolah: 'SLB' }) === false);

/* ===== validasi baris Prota ===== */
const now = '2026-12-10T00:00:00Z';
const baris = (rows) => api.protaSiapkanBaris_('Mat', 'Fase F', rows, now, 1);
t('Prota: baris kosong (tanpa semester, minggu, keterangan) tidak disimpan', baris([{ tingkat: 'XI', tp: 'a', semester: '', jumlahMinggu: '', keterangan: '' }]).length === 0);
t('Prota: semester huruf kecil dinormalkan dan disimpan; minggu angka bulat', (r => r.length === 1 && r[0][5] === 'GANJIL' && r[0][6] === 4)(baris([{ tingkat: 'XI', tp: 'a', semester: 'ganjil', jumlahMinggu: '4', keterangan: '' }])));
t('Prota: semester ngawur ditolak', /GANJIL atau GENAP/.test(err(() => baris([{ tingkat: 'XI', tp: 'a', semester: 'TRIWULAN', jumlahMinggu: 1 }]))));
t('Prota: jumlah minggu desimal / negatif / > 60 ditolak', /bilangan bulat/.test(err(() => baris([{ tingkat: 'XI', tp: 'a', semester: 'GANJIL', jumlahMinggu: '1.5' }]))) && /bilangan bulat/.test(err(() => baris([{ tingkat: 'XI', tp: 'a', semester: 'GANJIL', jumlahMinggu: -1 }]))) && /bilangan bulat/.test(err(() => baris([{ tingkat: 'XI', tp: 'a', semester: 'GANJIL', jumlahMinggu: 61 }]))));
t('Prota: jumlah minggu 0 sah (disimpan sebagai 0, bukan kosong)', baris([{ tingkat: 'XI', tp: 'a', semester: 'GANJIL', jumlahMinggu: 0 }])[0][6] === 0);
t('Prota: baris tanpa kelas atau tanpa TP ditolak dengan nomor barisnya', /Baris ke-2/.test(err(() => baris([{ tingkat: 'XI', tp: 'a', semester: 'GANJIL', jumlahMinggu: 1 }, { tingkat: '', tp: 'b' }]))));
t('Prota: TP kembar (teks sama, beda spasi/kapital, tingkat sama) hanya disimpan sekali', baris([{ tingkat: 'XI', tp: 'Memahami  A', semester: 'GANJIL', jumlahMinggu: 1 }, { tingkat: 'xi', tp: 'memahami a', semester: 'GENAP', jumlahMinggu: 2 }]).length === 1);
t('Prota: TP sama pada tingkat berbeda keduanya disimpan', baris([{ tingkat: 'XI', tp: 'a', semester: 'GANJIL', jumlahMinggu: 1 }, { tingkat: 'XII', tp: 'a', semester: 'GANJIL', jumlahMinggu: 1 }]).length === 2);

/* ===== data nyata pengguna: PAI Fase F (14 TP) ===== */
const MAPEL = 'Pendidikan Agama Islam dan Budi Pekerti';
const tp = (x, u, k, lm = '') => ({ tp: x, lingkupMateri: lm, noUrutTP: String(u), tingkat: k });
const elemenPai = [['Al-Qur`an Hadis', 'CP qh', [["Memahami Al-Qur'an tentang etos kerja.", 5, 'XI'], ['Memahami hadits tentang etos kerja.', 6, 'XI'], ["Memahami Al-Qur'an tentang hidup mandiri.", 3, 'XI'], ['Memahami hadits tentang hidup mandiri.', 4, 'XI']]],
  ['Akidah', 'CP ak', [['Memahami keselamatan diri.', 1, 'XI'], ['Memahami keselamatan lingkungan.', 2, 'XII']]],
  ['Akhlak', 'CP al', [['Memahami penyakit sosial.', 9, 'XII'], ['Memahami etika bermasyarakat.', 7, 'XI'], ['Memahami komunikasi digital.', 8, 'XI']]],
  ['Fikih', 'CP fk', [['Memahami pernikahan.', 13, 'XII'], ['Memahami kurban.', 12, 'XII'], ['Memahami salat idain.', 11, 'XII'], ['Memahami salat jamak qasar.', 10, 'XII']]],
  ['Sejarah', 'CP sj', [['Memahami keteladanan ulama.', 14, 'XII']]]];
api.saveElemenCP(MAPEL, 'Fase F', elemenPai.map(e => ({ elemen: e[0], cp: e[1] })));
api.saveAnalisisCP(MAPEL, 'Fase F', elemenPai.map((e, i) => ({ noEl: i + 1, elemen: e[0], cp: e[1], tpList: e[2].map(x => tp(x[0], x[1], x[2])) })));

let p = api.getProtaData(MAPEL, 'F');
t('getProtaData: 14 butir ATP, tingkat XI dan XII, belum ada isian tersimpan', p.doc.atpList.length === 14 && p.tingkatList.join() === 'XI,XII' && p.saved.length === 0 && p.tanpaKelas === 0);
t('getProtaData: alokasi XI 20/16 (36) dan XII 20/12 (32) untuk sekolah reguler', p.alokasi.XI.total === 36 && p.alokasi.XII.genap === 12 && p.alokasi.XII.total === 32 && p.alokasi.XI.slb === false);

const baru = (semester, minggu) => ({ semester, jumlahMinggu: minggu, keterangan: '' });
const isi = {};   // teks TP -> isian
const tpDoc = p.doc.atpList;
// XI: 7 butir -> semester GANJIL 3 minggu tiap butir kecuali dua butir di GENAP; XII: 7 butir GENAP 2 minggu
tpDoc.filter(x => x.tingkat === 'XI').forEach((x, i) => { isi[x.tingkat + '|' + x.tp] = i < 5 ? baru('GANJIL', 3) : baru('GENAP', 2); });
tpDoc.filter(x => x.tingkat === 'XII').forEach((x, i) => { isi[x.tingkat + '|' + x.tp] = i < 2 ? baru('GANJIL', 1) : baru('GENAP', 2); });
const kirim = tpDoc.map(x => Object.assign({ tingkat: x.tingkat, tp: x.tp }, isi[x.tingkat + '|' + x.tp] || {}));
let r = api.saveProta(MAPEL, 'Fase F', kirim);
t('saveProta: 14 baris tersimpan dan terbaca kembali menurut kunci (tingkat + teks TP)', r.disimpan === 14 && r.data.saved.length === 14 && r.data.saved.every(s => isi[s.tingkat + '|' + s.tp].semester === s.semester && isi[s.tingkat + '|' + s.tp].jumlahMinggu === s.jumlahMinggu));
t('saveProta: tersimpan di sheet dengan nama mapel dan "Fase F"', SH.ProgramTahunan.rows.length === 14 && SH.ProgramTahunan.rows.every(x => x[1] === MAPEL && x[2] === 'Fase F'));

// mapel lain tidak tersentuh, dan menyimpan ulang MENGGANTI (bukan menambah)
SH.ProgramTahunan.rows.push(['PTH-x', 'Matematika', 'Fase F', 'XI', 'TP mat', 'GANJIL', 4, '', now]);
api.saveProta(MAPEL, 'Fase F', kirim.slice(0, 3));
t('menyimpan ulang mengganti isian mapel itu saja (3 baris + 1 baris mapel lain)', SH.ProgramTahunan.rows.length === 4 && SH.ProgramTahunan.rows.some(x => x[1] === 'Matematika'));
api.saveProta(MAPEL, 'Fase F', kirim);

// kunci = teks TP: menyisipkan TP baru di tengah elemen (kode bergeser) TIDAK mengacaukan isian tersimpan
const analisisBaru = elemenPai.map((e, i) => ({ noEl: i + 1, elemen: e[0], cp: e[1], tpList: e[2].map(x => tp(x[0], x[1], x[2])) }));
analisisBaru[2].tpList.unshift(tp('TP baru disisipkan di depan Akhlak', 15, 'XI'));   // kode Akhlak bergeser: 3.1 menjadi 3.2, dst.
api.saveAnalisisCP(MAPEL, 'Fase F', analisisBaru);
p = api.getProtaData(MAPEL, 'F');
const kodeEtika = p.doc.atpList.find(x => x.tp === 'Memahami etika bermasyarakat.').kode;
t('sisipan TP menggeser kode (etika: 3.2 -> 3.3) tetapi 14 isian tersimpan tetap utuh', kodeEtika === '3.3' && p.saved.length === 14);
const etika = p.saved.find(s => s.tp === 'Memahami etika bermasyarakat.');
t('isian etika (XI) masih menempel pada TP-nya setelah kode bergeser', etika && isi['XI|Memahami etika bermasyarakat.'].semester === etika.semester);

/* ===== Promes ===== */
let pm = api.getPromesData(MAPEL, 'F', 'XI', 'GANJIL');
t('Promes XI Ganjil: butir ATP kelas XI yang di Prota bersemester Ganjil, berurutan menurut No Urut', pm.rows.map(x => x.noUrutTP).join() === '1,3,4,5,6' && pm.tingkat === 'XI' && pm.semester === 'GANJIL');
t('Promes: membawa jumlah minggu dari Prota (3) dan 30 kolom minggu kosong', pm.rows.every(x => x.jumlahMingguProta === 3 && x.minggu.length === 30 && x.minggu.every(v => v === false)));
t('Promes: butir XI baru (belum diberi semester di Prota) dihitung sebagai belumSemester', pm.belumSemester === 1 && pm.totalATP === 8);
t('Promes: alokasi tingkat dan daftar tingkat ikut dikirim', pm.alokasi.ganjil === 20 && pm.tingkatList.join() === 'XI,XII');
pm = api.getPromesData(MAPEL, 'F', '', 'genap');
t('Promes: tingkat kosong -> tingkat pertama (XI); semester huruf kecil dinormalkan (GENAP)', pm.tingkat === 'XI' && pm.semester === 'GENAP' && pm.rows.length === 2);
pm = api.getPromesData(MAPEL, 'F', 'IX', 'GANJIL');
t('Promes: tingkat yang tidak ada TP-nya -> kembali ke tingkat pertama', pm.tingkat === 'XI');
t('Promes: semester ngawur -> GANJIL', api.getPromesData(MAPEL, 'F', 'XI', 'xx').semester === 'GANJIL');
t('Promes: mapel tanpa ATP -> daftar kosong, adaElemen false, tidak error', (x => x.rows.length === 0 && x.adaElemen === false && x.tingkat === '')(api.getPromesData('IPA', 'F', 'XI', 'GANJIL')));

// simpan centang
const weeks = (...idx) => Array.from({ length: 30 }, (_, i) => idx.indexOf(i) !== -1);
pm = api.getPromesData(MAPEL, 'F', 'XI', 'GANJIL');
const kirimPm = pm.rows.map((x, i) => ({ tp: x.tp, minggu: i === 0 ? weeks(0, 1, 2) : i === 1 ? weeks(5, 6, 7) : weeks() }));
let sp = api.savePromes(MAPEL, 'F', 'XI', 'GANJIL', kirimPm);
t('savePromes: hanya baris yang punya centang yang disimpan (2 dari 5)', sp.disimpan === 2 && SH.ProgramSemester.rows.length === 2);
t('savePromes: tersimpan sebagai "w" + 30 karakter 0/1 (teks yang tidak bisa dianggap angka)', SH.ProgramSemester.rows.every(x => typeof x[6] === 'string' && /^w[01]{30}$/.test(x[6])) && SH.ProgramSemester.rows[0][6].slice(1, 5) === '1110');
t('savePromes: terbaca kembali pada butir yang benar (butir 1: minggu 1-3; butir 2: minggu 6-8)', sp.data.rows[0].minggu.join() === weeks(0, 1, 2).join() && sp.data.rows[1].minggu.join() === weeks(5, 6, 7).join() && sp.data.rows[2].minggu.every(v => !v));
// semester lain, tingkat lain tidak tersentuh
api.savePromes(MAPEL, 'F', 'XI', 'GENAP', api.getPromesData(MAPEL, 'F', 'XI', 'GENAP').rows.map(x => ({ tp: x.tp, minggu: weeks(10) })));
api.savePromes(MAPEL, 'F', 'XII', 'GENAP', api.getPromesData(MAPEL, 'F', 'XII', 'GENAP').rows.map(x => ({ tp: x.tp, minggu: weeks(20) })));
t('Promes disimpan terpisah per tingkat dan semester (2 + 2 + 5 baris)', SH.ProgramSemester.rows.length === 2 + 2 + 5);
api.savePromes(MAPEL, 'F', 'XI', 'GANJIL', [{ tp: pm.rows[0].tp, minggu: weeks(29) }]);
t('menyimpan ulang XI Ganjil mengganti hanya kelompok itu (1 baris) tanpa menyentuh XI Genap / XII Genap', SH.ProgramSemester.rows.filter(x => x[3] === 'XI' && x[4] === 'GANJIL').length === 1 && SH.ProgramSemester.rows.length === 1 + 2 + 5);
t('savePromes: kolom minggu bukan 30 ditolak', /harus 30/.test(err(() => api.savePromes(MAPEL, 'F', 'XI', 'GANJIL', [{ tp: 'a', minggu: [true, false] }]))));
t('savePromes: tingkat/semester kosong atau ngawur ditolak', /tingkat/.test(err(() => api.savePromes(MAPEL, 'F', '', 'GANJIL', []))) && /GANJIL atau GENAP/.test(err(() => api.savePromes(MAPEL, 'F', 'XI', 'X', []))));
t('savePromes: baris tanpa TP ditolak', /tidak punya TP/.test(err(() => api.savePromes(MAPEL, 'F', 'XI', 'GANJIL', [{ tp: ' ', minggu: weeks(1) }]))));
t('promesGabungMinggu_/PecahMinggu_ bolak-balik untuk bentuk sah ("w"+30 angka, atau 30 angka polos)', api.promesPecahMinggu_('w' + api.promesGabungMinggu_(weeks(0, 29))).join() === weeks(0, 29).join() && api.promesPecahMinggu_(api.promesGabungMinggu_(weeks(3))).join() === weeks(3).join());
t('isi sel tidak sah (pendek, huruf, null, bilangan hasil konversi Sheets) dianggap KOSONG, tidak ditafsirkan sembarangan', ['1', '1x1', '', null, undefined, '1.11e+24', 1.11e24, 111000, 'w101', 'w' + '2'.repeat(30)].every(x => api.promesPecahMinggu_(x).length === 30 && api.promesPecahMinggu_(x).every(v => v === false)));
// pindah semester di Prota: centang lama tidak muncul di semester baru
const kirim2 = kirim.map(x => x.tp === pm.rows[0].tp && x.tingkat === 'XI' ? Object.assign({}, x, { semester: 'GENAP' }) : x);
api.saveProta(MAPEL, 'Fase F', kirim2);
t('TP dipindah ke semester lain di Prota: hilang dari Promes semester lama (tidak muncul di Ganjil)', !api.getPromesData(MAPEL, 'F', 'XI', 'GANJIL').rows.some(x => x.tp === pm.rows[0].tp) && api.getPromesData(MAPEL, 'F', 'XI', 'GENAP').rows.some(x => x.tp === pm.rows[0].tp));

/* ===== SLB ===== */
ROMBEL[0].jenisSekolah = 'Sekolah Luar Biasa';
p = api.getProtaData(MAPEL, 'F');
t('rombel SLB: alokasi XI = 15/12 = 27 dan XII = 15/9 = 24 (tetapi hanya untuk tingkat yang punya rombel SLB; XII ikut setelan Profil)', p.alokasi.XI.total === 27 && p.alokasi.XI.slb === true && p.alokasi.XII.slb === false);

console.log(gagal === 0 ? `SEMUA LULUS (${ok} pemeriksaan)` : `${gagal} GAGAL, ${ok} lulus`);
process.exit(gagal ? 1 : 0);
