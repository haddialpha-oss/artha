// Helper uji: backend ARTHA (Perencanaan CP, ATP, Prota, Promes) di atas sheet tiruan di memori.
// Dipakai uji tampilan agar data yang dilihat halaman berasal dari backend asli.
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..', '..', 'src') + '/';
const read = f => fs.readFileSync(R + f, 'utf8');

function mk(h) { return { h, rows: [], getLastRow() { return this.rows.length + 1; },
  getRange(r, c, n, m) { const s = this; return { getValues: () => s.rows.slice(r - 2, r - 2 + n).map(x => x.slice(c - 1, c - 1 + m)),
    setValues: v => v.forEach((x, i) => { s.rows[r - 2 + i] = x.slice(); }), clearContent: () => { s.rows.splice(r - 2, n); } }; } }; }

function buat(opsi = {}) {
  const SH = {
    ElemenCP: mk(['ID','NamaMapel','Fase','NoElemen','Elemen','CP','UpdatedAt']),
    AnalisisCPATP: mk(['ID','NamaMapel','Fase','NoElemen','Elemen','CP','TP','LingkupMateri','NoUrutTP','Tingkat','UpdatedAt']),
    ProgramTahunan: mk(['ID','NamaMapel','Fase','Tingkat','TP','Semester','JumlahMinggu','Keterangan','UpdatedAt']),
    ProgramSemester: mk(['ID','NamaMapel','Fase','Tingkat','Semester','TP','Minggu','UpdatedAt'])
  };
  const ROMBEL = opsi.rombel || [{ id: 'R1', namaKelas: 'XI.A', fase: 'Fase F', tingkat: 'XI', tahunAjaran: '2026/2027', jenisSekolah: 'Sekolah Reguler' }];
  const SETTINGS = opsi.settings || { TahunAjaranAktif: '2026/2027', JenisSekolah: 'Sekolah Reguler' };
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
    ';return { saveElemenCP, saveAnalisisCP, getATPDokumen, getProtaData, saveProta, getPromesData, savePromes, programKunciTP_, protaSiapkanBaris_, atpSusun_ };')(SH, ROMBEL, SETTINGS);
  return { api, SH, ROMBEL, SETTINGS };
}

const MAPEL = 'Pendidikan Agama Islam dan Budi Pekerti';
const tp = (x, u, k, lm) => ({ tp: x, lingkupMateri: lm || '', noUrutTP: String(u), tingkat: k });
const ELEMEN_PAI = [
  ['Al-Qur`an Hadis', 'Memahami nilai-nilai kandungan Al-Qur’an dan hadits tentang etos kerja dan hidup mandiri.', [
    ["Memahami nilai-nilai kandungan Al-Qur'an tentang etos kerja.", 5, 'XI'], ['Memahami nilai-nilai kandungan hadits tentang etos kerja.', 6, 'XI'],
    ["Memahami nilai-nilai kandungan Al-Qur'an tentang hidup mandiri.", 3, 'XI'], ['Memahami nilai-nilai kandungan hadits tentang hidup mandiri.', 4, 'XI']]],
  ['Akidah', 'Memahami perilaku menjaga keselamatan diri dan lingkungan sebagai rasa syukur kepada Allah Swt.', [
    ['Memahami perilaku menjaga keselamatan diri sebagai rasa syukur kepada Allah Swt.', 1, 'XI'], ['Memahami perilaku menjaga keselamatan lingkungan sebagai rasa syukur kepada Allah Swt.', 2, 'XII']]],
  ['Akhlak', 'Memahami perilaku menjaga diri dari penyakit sosial, etika bermasyarakat, dan berkomunikasi secara digital sesuai dengan ketentuan agama', [
    ['Memahami perilaku menjaga diri dari penyakit sosial sesuai dengan ketentuan agama.', 9, 'XII'], ['Memahami etika bermasyarakat sesuai dengan ketentuan agama.', 7, 'XI'],
    ['Memahami perilaku berkomunikasi secara digital sesuai dengan ketentuan agama.', 8, 'XI']]],
  ['Fikih', 'Memahami ketentuan pernikahan, penyembelihan hewan kurban, salat idain, dan salat jamak qasar sesuai dengan ajaran agama', [
    ['Memahami ketentuan pernikahan sesuai dengan ajaran agama.', 13, 'XII'], ['Memahami ketentuan penyembelihan hewan kurban sesuai dengan ajaran agama.', 12, 'XII'],
    ['Memahami ketentuan salat idain sesuai dengan ajaran agama.', 11, 'XII'], ['Memahami ketentuan salat jamak qasar sesuai dengan ajaran agama.', 10, 'XII']]],
  ['Sejarah Peradaban Islam', 'Memahami keteladanan peran tokoh ulama dalam penyebaran agama Islam di Indonesia.', [
    ['Memahami keteladanan peran tokoh ulama dalam penyebaran agama Islam di Indonesia.', 14, 'XII']]]];

/** Isi data PAI Fase F milik pengguna (14 TP) ke backend. */
function isiPAI(api) {
  api.saveElemenCP(MAPEL, 'Fase F', ELEMEN_PAI.map(e => ({ elemen: e[0], cp: e[1] })));
  api.saveAnalisisCP(MAPEL, 'Fase F', ELEMEN_PAI.map((e, i) => ({ noEl: i + 1, elemen: e[0], cp: e[1], tpList: e[2].map(x => tp(x[0], x[1], x[2])) })));
}
const clone = x => JSON.parse(JSON.stringify(x));   // meniru serialisasi google.script.run
module.exports = { buat, isiPAI, MAPEL, ELEMEN_PAI, tp, clone };
