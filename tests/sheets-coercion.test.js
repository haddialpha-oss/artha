// Audit konversi otomatis Google Sheets: nilai teks "mirip angka / tanggal / rumus" harus kembali PERSIS sama setelah disimpan.
// Uji memakai sheet tiruan yang meniru Sheets (helpers/sheet-mock.js). Tanpa format teks pada kolom, uji ini gagal.
const H = require('./helpers/program-backend.js');
const { koersi } = require('./helpers/sheet-mock.js');
let ok = 0, gagal = 0;
const t = (n, c) => { c ? ok++ : (gagal++, console.log('GAGAL:', n)); };

// Pastikan tiruannya memang meniru Sheets (kalau tidak, uji ini tidak berarti apa-apa)
t('tiruan: "000123" jadi bilangan 123, "1E5" jadi 100000, "1/2" jadi tanggal, "=1+1" jadi rumus, "XI" tetap teks',
  koersi('000123') === 123 && koersi('1E5') === 100000 && koersi('1/2') instanceof Date && typeof koersi('=1+1') === 'object' && koersi('XI') === 'XI' && koersi('w000123') === 'w000123');

const TRIK = ['007', '1/2', '=1+1', '+62', '1E5', '2026-12-09', '3,5', '000000000000000000000000111000'];
const { api, SH } = H.buat();

// --- ElemenCP: nama elemen dan CP
api.saveElemenCP('Mapel', 'Fase D', TRIK.slice(0, 4).map((x, i) => ({ elemen: x, cp: TRIK[4 + i] })));
const el = api.getATPDokumen('Mapel', 'Fase D');   // memastikan jalur baca tidak error
let gagalEl = [];
api.saveAnalisisCP('Mapel', 'Fase D', []);
// baca langsung lewat fungsi publik
const dibaca = api.getProtaData('Mapel', 'Fase D');
// getElemenCP tidak diekspor helper; periksa lewat sheet: nilai di sel harus berupa string yang sama
TRIK.slice(0, 4).forEach((x, i) => { if (SH.ElemenCP.rows[i][4] !== x) gagalEl.push(['elemen', x, SH.ElemenCP.rows[i][4]]); if (SH.ElemenCP.rows[i][5] !== TRIK[4 + i]) gagalEl.push(['cp', TRIK[4 + i], SH.ElemenCP.rows[i][5]]); });
t('ElemenCP: nama elemen dan CP bernilai "mirip angka/tanggal/rumus" tersimpan sebagai teks persis (' + TRIK.slice(0, 4).join(' | ') + ')', gagalEl.length === 0);
t('ElemenCP: kolom NoElemen tetap angka', SH.ElemenCP.rows.every(r => typeof r[3] === 'number'));

// --- AnalisisCPATP: elemen, CP, TP, lingkup materi, tingkat
const tp = (x, u, k, lm) => ({ tp: x, lingkupMateri: lm, noUrutTP: String(u), tingkat: k });
api.saveElemenCP('Mapel2', 'Fase D', [{ elemen: '10', cp: '2026-12-09' }]);
api.saveAnalisisCP('Mapel2', 'Fase D', [{ noEl: 1, elemen: '10', cp: '2026-12-09', tpList: [tp('1/2', 1, 'VII', '1E5'), tp('007', 2, '10', '=1+1'), tp('+62', 3, 'VII', '3,5')] }]);
const rows = SH.AnalisisCPATP.rows.filter(r => r[1] === 'Mapel2');
t('AnalisisCPATP: elemen "10", CP tanggal, TP "1/2", "007", "+62", lingkup "1E5", "=1+1", "3,5", tingkat "10" tersimpan persis sebagai teks',
  rows.length === 3 && rows[0][4] === '10' && rows[0][5] === '2026-12-09' && rows.map(r => r[6]).join('|') === '1/2|007|+62' && rows.map(r => r[7]).join('|') === '1E5|=1+1|3,5' && rows[1][9] === '10');
t('AnalisisCPATP: kolom NoElemen dan NoUrutTP tetap angka (dipakai pengurutan)', rows.every(r => typeof r[3] === 'number' && typeof r[8] === 'number'));
const doc = api.getATPDokumen('Mapel2', 'Fase D');
t('dokumen ATP dari data bernilai tricky: teks TP, elemen, dan tingkat kembali persis', doc.atpList.map(x => x.tp).join('|') === '1/2|007|+62' && doc.atpList[1].tingkat === '10' && doc.elemenList[0].elemen === '10' && doc.atpList.map(x => x.lingkupMateri).join('|') === '1E5|=1+1|3,5');

// --- ProgramTahunan: TP sebagai kunci, keterangan bebas
const p = api.getProtaData('Mapel2', 'Fase D');
api.saveProta('Mapel2', 'Fase D', [{ tingkat: 'VII', tp: '1/2', semester: 'GANJIL', jumlahMinggu: 3, keterangan: '007' }, { tingkat: '10', tp: '007', semester: 'GENAP', jumlahMinggu: 2, keterangan: '=1+1' }, { tingkat: 'VII', tp: '+62', semester: 'GANJIL', jumlahMinggu: 1, keterangan: '3/4' }]);
const pr = SH.ProgramTahunan.rows.filter(r => r[1] === 'Mapel2');
t('ProgramTahunan: TP "1/2", "007", "+62" dan keterangan "007", "=1+1", "3/4" tersimpan persis', pr.map(r => r[4]).join('|') === '1/2|007|+62' && pr.map(r => r[7]).join('|') === '007|=1+1|3/4');
t('ProgramTahunan: JumlahMinggu tetap angka', pr.every(r => typeof r[6] === 'number'));
const pb = api.getProtaData('Mapel2', 'Fase D');
t('ProgramTahunan: dibaca kembali, isian menempel pada TP yang tepat walau TP berbentuk "1/2" atau "007" (keterangan "007", "3/4")', pb.saved.length === 3 && pb.saved.find(s => s.tp === '1/2').keterangan === '007' && pb.saved.find(s => s.tp === '+62').keterangan === '3/4' && pb.saved.find(s => s.tp === '1/2').jumlahMinggu === 3);

// --- ProgramSemester: kunci TP + minggu
const w = (...i) => Array.from({ length: 30 }, (_, k) => i.indexOf(k) !== -1);
const pm0 = api.getPromesData('Mapel2', 'Fase D', 'VII', 'GANJIL');
api.savePromes('Mapel2', 'Fase D', 'VII', 'GANJIL', pm0.rows.map((r, i) => ({ tp: r.tp, minggu: i === 0 ? w(5, 6, 7) : w(24, 25, 26) })));
const pm1 = api.getPromesData('Mapel2', 'Fase D', 'VII', 'GANJIL');
const idx = r => r.minggu.map((v, i) => v ? i + 1 : null).filter(Boolean).join(',');
t('Promes: butir dengan TP "1/2" dan "+62" kembali dengan minggu yang sama (6,7,8 dan 25,26,27)', pm1.rows.map(idx).join('|') === '6,7,8|25,26,27' && pm1.centangRusak === 0);
t('Promes: sel Minggu tersimpan sebagai teks berawalan "w" (bukan bilangan)', SH.ProgramSemester.rows.filter(r => r[1] === 'Mapel2').every(r => typeof r[6] === 'string' && /^w[01]{30}$/.test(r[6])));

// --- skenario persis laporan pengguna: centang tersebar di beberapa bulan
const { api: api2, SH: SH2 } = H.buat(); H.isiPAI(api2);
const p2 = api2.getProtaData(H.MAPEL, 'Fase F');
api2.saveProta(H.MAPEL, 'Fase F', p2.doc.atpList.filter(x => x.tingkat === 'XI').map(x => ({ tingkat: 'XI', tp: x.tp, semester: 'GANJIL', jumlahMinggu: 3 })));
const awal = api2.getPromesData(H.MAPEL, 'Fase F', 'XI', 'GANJIL');
const pola = [w(0, 1, 2), w(5, 6, 7), w(10, 11, 12, 13), w(24, 25, 26), w(29), w(7, 8), w(15, 16, 17)];
api2.savePromes(H.MAPEL, 'Fase F', 'XI', 'GANJIL', awal.rows.map((r, i) => ({ tp: r.tp, minggu: pola[i] })));
const akhir = api2.getPromesData(H.MAPEL, 'Fase F', 'XI', 'GANJIL');
t('LAPORAN PENGGUNA: centang di Juli, Agustus, September, Oktober, dan Desember kembali TEPAT di minggunya setelah simpan dan muat ulang', akhir.rows.every((r, i) => r.minggu.join() === pola[i].join()));
t('LAPORAN PENGGUNA: tidak ada data rusak yang terdeteksi', akhir.centangRusak === 0);

// --- data lama yang rusak (bilangan hasil konversi Sheets pada versi sebelumnya)
SH2.ProgramSemester.rows.length = 0;
SH2.ProgramSemester.rows.push(['PSM-lama-1', H.MAPEL, 'Fase F', 'XI', 'GANJIL', awal.rows[0].tp, 1.11e24, 'x'], ['PSM-lama-2', H.MAPEL, 'Fase F', 'XI', 'GANJIL', awal.rows[1].tp, 111000, 'x']);
const rusak = api2.getPromesData(H.MAPEL, 'Fase F', 'XI', 'GANJIL');
t('data lama yang rusak (1.11e+24 dan 111000): dikosongkan, TIDAK muncul di minggu yang salah, dan dilaporkan (2 baris)', rusak.centangRusak === 2 && rusak.rows[0].minggu.every(v => !v) && rusak.rows[1].minggu.every(v => !v));
// menyimpan ulang kelompok itu membersihkan baris rusak
api2.savePromes(H.MAPEL, 'Fase F', 'XI', 'GANJIL', rusak.rows.map((r, i) => ({ tp: r.tp, minggu: i === 0 ? w(3) : w() })));
t('menyimpan ulang membersihkan data rusak: laporan 0 dan centang baru tersimpan benar', (x => x.centangRusak === 0 && x.rows[0].minggu.join() === w(3).join())(api2.getPromesData(H.MAPEL, 'Fase F', 'XI', 'GANJIL')));

console.log(gagal === 0 ? `SEMUA LULUS (${ok} pemeriksaan)` : `${gagal} GAGAL, ${ok} lulus`);
process.exit(gagal ? 1 : 0);
