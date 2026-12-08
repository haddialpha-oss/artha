// Uji backend Rombel: peran guru per rombel tersimpan, divalidasi, dan data lama tetap terbaca.
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..', 'src') + '/';
const H = ['ID','NamaKelas','Fase','Tingkat','Jenjang','JenisSekolah','TahunAjaran','Semester','WaliKelas','Catatan','UpdatedAt','PeranGuru'];
const sheet = { h: H, rows: [] };
const SH = { getLastRow: () => sheet.rows.length + 1,
  getRange: (r, c, n, m) => ({ getValues: () => sheet.rows.slice(r - 2, r - 2 + n).map(x => x.slice(c - 1, c - 1 + m)), setValues: v => v.forEach((x, i) => { sheet.rows[r - 2 + i] = x.slice(); }) }),
  appendRow: x => sheet.rows.push(x.slice()) };
const ctx = `
const SHEET_NAMES = { ROMBEL: 'Rombel', TAHUN_AJARAN: 'TahunAjaran' };
const LockService = { getUserLock: () => ({ waitLock() {}, releaseLock() {} }) };
function ensureSheetsInitialized_() {} function getSpreadsheet_() { return {}; }
function getOrCreateSheet_() { return SH; }
function readSheetObjects_() { return sheet.rows.map(r => { const o = {}; sheet.h.forEach((k, i) => o[k] = r[i]); return o; }); }
function getTahunAjaranList() { return [{ nama: '2026/2027' }]; }
`;
let ok = 0, gagal = 0;
const t = (n, c) => { c ? ok++ : (gagal++, console.log('GAGAL:', n)); };
let api;
try { api = new Function('SH', 'sheet', ctx + fs.readFileSync(R + 'core/Util.js', 'utf8') + fs.readFileSync(R + 'modul/Rombel.js', 'utf8') + ';return { getRombelList, saveRombel };')(SH, sheet); }
catch (e) { console.log('GAGAL memuat:', e.message); process.exit(2); }
const dasar = { namaKelas: '7A', fase: 'Fase D', tingkat: 'VII', jenjang: 'SMP', tahunAjaran: '2026/2027', semester: 'Ganjil', waliKelas: 'Pak Guru' };
let r;
try { r = api.saveRombel({ ...dasar, id: '', peranGuru: 'Guru Mapel' }); } catch (e) { console.log('saveRombel error:', e.message); }
t('peran Guru Mapel tersimpan dan terbaca', api.getRombelList()[0] && api.getRombelList()[0].peranGuru === 'Guru Mapel');
const id = api.getRombelList()[0].id;
api.saveRombel({ ...dasar, id, peranGuru: 'Wali Kelas' });
t('mengubah peran: baris sama, tidak dobel', api.getRombelList().length === 1 && api.getRombelList()[0].peranGuru === 'Wali Kelas');
api.saveRombel({ ...dasar, id, peranGuru: 'Kepala Sekolah' });
t('peran tak dikenal -> dikosongkan (ikut Profil)', api.getRombelList()[0].peranGuru === '');
api.saveRombel({ ...dasar, id, peranGuru: '' });
t('peran kosong tetap kosong', api.getRombelList()[0].peranGuru === '');
sheet.rows.push(['RMB-lama', '6B', 'Fase C', 'VI', 'SD', 'Sekolah Reguler', '2026/2027', 'Ganjil', 'Bu Lama', '', '2026-01-01']);   // baris lama tanpa kolom PeranGuru
t('baris lama (tanpa kolom PeranGuru) tetap terbaca, peran kosong', api.getRombelList().find(x => x.id === 'RMB-lama').peranGuru === '');
console.log(gagal === 0 ? `SEMUA LULUS (${ok} pemeriksaan)` : `${gagal} GAGAL, ${ok} lulus`);
process.exit(gagal ? 1 : 0);
