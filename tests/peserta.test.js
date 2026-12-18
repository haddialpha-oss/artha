// Uji peserta mapel: backend (validasi, simpan, penghapusan berantai, katalog) dan pembantu agama di browser.
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..', 'src') + '/';
const read = f => fs.readFileSync(R + f, 'utf8');
let ok = 0, gagal = 0;
const t = (n, c) => { c ? ok++ : (gagal++, console.log('GAGAL:', n)); };
const err = f => { try { f(); return null; } catch (e) { return e.message; } };

/* ---------- harness backend: banyak sheet ---------- */
const HK = ['ID','Jenis','Fase','Tingkat','NamaKurikuler','Kode','GuruMapel','AlokasiIntra','AlokasiKoku','TotalJP','KKTP','RombelTerkait','Catatan','UpdatedAt','MenitPerJP','JPPerMinggu','MenitPerPertemuan','JPPerPertemuan','PesertaMode','PesertaAgama','CaraPenilaian'];
const HP = ['ID','KurikulerID','KelasID','MuridID','UpdatedAt'];
const { mk } = require('./helpers/sheet-mock.js');
const SHEETS = { Kurikuler: mk(HK), PesertaMapel: mk(HP), MasterMapel: mk(['ID', 'NamaMapel', 'Kategori', 'Sumber']) };
const ROMBEL = [
  { id: 'R7A', namaKelas: '7A', fase: 'Fase D', tingkat: 'VII', tahunAjaran: '2026/2027' },
  { id: 'R7B', namaKelas: '7B', fase: 'Fase D', tingkat: 'VII', tahunAjaran: '2025/2026' },
  { id: 'R8A', namaKelas: '8A', fase: 'Fase D', tingkat: 'VIII', tahunAjaran: '2026/2027' }];
const MURID = [
  { id: 'M1', kelasId: 'R7A', namaPesertaDidik: 'Budi', agama: 'Islam', statusMurid: 'Aktif' },
  { id: 'M2', kelasId: 'R7A', namaPesertaDidik: 'Agus', agama: 'Kristen', statusMurid: 'Aktif' },
  { id: 'M3', kelasId: 'R7A', namaPesertaDidik: 'Citra', agama: 'Islam', statusMurid: 'Pindah' },
  { id: 'M4', kelasId: 'R8A', namaPesertaDidik: 'Dewi', agama: 'Hindu', statusMurid: 'Aktif' },
  { id: 'M5', kelasId: 'R7B', namaPesertaDidik: 'Eko', agama: 'Islam', statusMurid: 'Aktif' }];
const ctxSrc = `
const SHEET_NAMES = { KURIKULER: 'Kurikuler', MASTER_MAPEL: 'MasterMapel', PESERTA_MAPEL: 'PesertaMapel' };
const LockService = { getUserLock: () => ({ waitLock() {}, releaseLock() {} }) };
function ensureSheetsInitialized_() {} function getSpreadsheet_() { return {}; }
function getOrCreateSheet_(ss, name) { return SHEETS[name]; }
function getRombelList() { return ROMBEL; }
function getMuridListMapped_() { return MURID; }
function getSettingsMap_() { return { TahunAjaranAktif: TA_AKTIF.v }; }
function readSheetObjects_(ss, name) { const s = SHEETS[name]; return s.rows.map(r => { const o = {}; s.h.forEach((k, i) => o[k] = r[i]); return o; }); }
`;
const TA_AKTIF = { v: '2026/2027' };
const dbSrc = read('core/Database.js').match(/function replaceRowsByKey_[\s\S]*$/)[0];
const api = new Function('SHEETS', 'ROMBEL', 'MURID', 'TA_AKTIF',
  ctxSrc + read('core/Util.js') + read('modul/Kurikuler.js') + dbSrc +
  ';return { saveKurikuler, deleteKurikuler, getKurikulerItemsMapped_, getKalonPesertaMapel, savePesertaMapel, getKurikulerData, KURIKULER_HEADERS_ };')(SHEETS, ROMBEL, MURID, TA_AKTIF);
HK.length = 0; api.KURIKULER_HEADERS_.forEach(x => HK.push(x));
const reset = () => { SHEETS.Kurikuler.rows.length = 0; SHEETS.PesertaMapel.rows.length = 0; };
const dasar = { jenis: 'Intrakurikuler', fase: 'Fase D', namaKurikuler: 'Pendidikan Agama Kristen dan Budi Pekerti', kode: 'PAK', alokasiIntra: 100 };
const item0 = () => api.getKurikulerItemsMapped_({}, ROMBEL)[0];

/* ---------- kolom baru: validasi ---------- */
api.saveKurikuler({ ...dasar, id: '', tingkatList: ['VII'], pesertaMode: 'Agama', pesertaAgama: 'Kristen', caraPenilaian: 'NilaiAkhir' });
let it = item0();
t('simpan mode Agama: mode, agama, cara penilaian tersimpan dan terbaca', it.pesertaMode === 'Agama' && it.pesertaAgama === 'Kristen' && it.caraPenilaian === 'NilaiAkhir');
t('mode Agama tanpa agama -> ditolak', /Pilih agama/.test(err(() => api.saveKurikuler({ ...dasar, namaKurikuler: 'X', id: '', tingkatList: ['VII'], pesertaMode: 'Agama', pesertaAgama: '' }))));
t('agama di luar daftar -> ditolak', /Pilih agama/.test(err(() => api.saveKurikuler({ ...dasar, namaKurikuler: 'X', id: '', tingkatList: ['VII'], pesertaMode: 'Agama', pesertaAgama: 'Pagan' }))));
reset();
api.saveKurikuler({ ...dasar, namaKurikuler: 'Matematika', id: '', tingkatList: ['VII'], pesertaMode: 'Ngawur', caraPenilaian: 'Aneh' });
it = item0();
t('mode dan cara penilaian tak dikenal -> Semua dan kosong (ikut setelan lama)', it.pesertaMode === 'Semua' && it.caraPenilaian === '');
reset();
api.saveKurikuler({ jenis: 'Kokurikuler', fase: 'Fase D', namaKurikuler: 'Tema', pesertaMode: 'Agama', pesertaAgama: '', caraPenilaian: 'TP' });
it = item0();
t('Kokurikuler: peserta dan cara penilaian dipaksa default (tak bermakna)', it.pesertaMode === 'Semua' && it.caraPenilaian === '');
reset();
api.saveKurikuler({ ...dasar, id: '', tingkatList: ['VII', 'VIII'], pesertaMode: 'Agama', pesertaAgama: 'Kristen' });
t('banyak tingkat: tiap baris membawa peserta agama yang sama', api.getKurikulerItemsMapped_({}, ROMBEL).every(x => x.pesertaMode === 'Agama' && x.pesertaAgama === 'Kristen'));

/* ---------- ID murid berupa angka murni dengan nol di depan (mis. NISN) ---------- */
MURID.push({ id: '0012345', kelasId: 'R7A', namaPesertaDidik: 'Fani', agama: 'Islam', statusMurid: 'Aktif' });
reset();
api.saveKurikuler({ ...dasar, namaKurikuler: 'Pilihan Musik', id: '', tingkatList: ['VII'], pesertaMode: 'Tertentu' });
const kidAngka = item0().id;
api.savePesertaMapel(kidAngka, [{ kelasId: 'R7A', muridIds: ['0012345', 'M1'] }]);
t('ID murid "0012345" (angka murni, nol di depan) tersimpan sebagai teks dan tidak berubah jadi 12345', SHEETS.PesertaMapel.rows.some(x => x[3] === '0012345') && SHEETS.PesertaMapel.rows.every(x => typeof x[3] === 'string'));
t('murid ber-ID angka murni tetap tercentang saat dimuat ulang', api.getKalonPesertaMapel(kidAngka).kelas[0].murid.find(m => m.id === '0012345').dipilih === true);
MURID.pop();

/* ---------- peserta tertentu ---------- */
reset();
api.saveKurikuler({ ...dasar, namaKurikuler: 'Pilihan Seni', id: '', tingkatList: ['VII'], pesertaMode: 'Tertentu' });
const kid = item0().id;
let kal = api.getKalonPesertaMapel(kid);
t('calon peserta: hanya rombel tahun ajaran aktif (7A), 7B tahun lalu tidak ikut', kal.kelas.length === 1 && kal.kelas[0].namaKelas === '7A');
t('calon peserta: hanya murid aktif (Citra yang pindah tidak ikut), urut nama', kal.kelas[0].murid.map(m => m.nama).join() === 'Agus,Budi');
t('calon peserta: belum ada yang dipilih', kal.kelas[0].murid.every(m => m.dipilih === false));
TA_AKTIF.v = '2099/2100';
t('tak ada rombel cocok tahun ajaran aktif -> semua rombel tertaut ditampilkan', api.getKalonPesertaMapel(kid).kelas.length === 2);
TA_AKTIF.v = '2026/2027';

let r = api.savePesertaMapel(kid, [{ kelasId: 'R7A', muridIds: ['M2', 'M1', 'M1'] }]);
t('simpan peserta: 2 murid (duplikat dibuang)', r.pesertaList.length === 2 && r.pesertaList.every(p => p.kurikulerId === kid && p.kelasId === 'R7A'));
kal = api.getKalonPesertaMapel(kid);
t('calon peserta: yang tersimpan tercentang', kal.kelas[0].murid.every(m => m.dipilih === true));
r = api.savePesertaMapel(kid, [{ kelasId: 'R7A', muridIds: ['M1'] }]);
t('simpan ulang: diganti (bukan ditambah) -> 1 murid', r.pesertaList.length === 1 && r.pesertaList[0].muridId === 'M1');
api.savePesertaMapel(kid, [{ kelasId: 'R7B', muridIds: ['M5'] }]);
t('menyimpan rombel lain tidak menyentuh peserta rombel 7A', SHEETS.PesertaMapel.rows.filter(x => x[2] === 'R7A').length === 1 && SHEETS.PesertaMapel.rows.filter(x => x[2] === 'R7B').length === 1);
t('murid dari rombel lain -> ditolak', /bukan anggota/.test(err(() => api.savePesertaMapel(kid, [{ kelasId: 'R7A', muridIds: ['M4'] }]))));
t('rombel tak dikenal -> ditolak', /Rombel tidak dikenal/.test(err(() => api.savePesertaMapel(kid, [{ kelasId: 'RX', muridIds: [] }]))));
t('mapel tak dikenal -> ditolak', /tidak ditemukan/.test(err(() => api.savePesertaMapel('KRK-xx', []))));
t('data tetap utuh setelah penolakan', SHEETS.PesertaMapel.rows.length === 2);
api.savePesertaMapel(kid, [{ kelasId: 'R7A', muridIds: [] }]);
t('mengosongkan satu rombel menghapus pesertanya saja', SHEETS.PesertaMapel.rows.length === 1 && SHEETS.PesertaMapel.rows[0][2] === 'R7B');
t('getKurikulerData menyertakan pesertaList', api.getKurikulerData().pesertaList.length === 1);

/* ---------- hapus berantai ---------- */
const res = api.deleteKurikuler(kid);
t('hapus mapel membersihkan peserta yang menempel', SHEETS.PesertaMapel.rows.length === 0 && res.pesertaList.length === 0 && SHEETS.Kurikuler.rows.length === 0);

/* ---------- tanpa rombel tertaut ---------- */
reset();
api.saveKurikuler({ ...dasar, namaKurikuler: 'Fase A', fase: 'Fase A', id: '', tingkatList: ['I'], pesertaMode: 'Tertentu' });
t('tanpa rombel tertaut -> daftar kelas kosong, tidak error', api.getKalonPesertaMapel(item0().id).kelas.length === 0);

/* ---------- katalog ---------- */
const kat = new Function(read('core/Util.js') + read('core/KatalogMapel.js') + ';return { KATALOG_MAPEL_, mapelKey_ };')();
const nama = kat.KATALOG_MAPEL_.map(x => x[0]);
t('katalog memuat 7 mapel agama/kepercayaan lengkap', ['Islam', 'Kristen', 'Katolik', 'Buddha', 'Hindu', 'Khonghucu'].every(a => nama.some(n => n === 'Pendidikan Agama ' + a + ' dan Budi Pekerti')) && nama.some(n => /^Pendidikan Kepercayaan terhadap Tuhan/.test(n)));
// Daftar katalog boleh memuat varian mirip; penggabung membuang duplikat. Pastikan 2 mapel baru TIDAK bentrok dengan yang lain.
const kunciBaru = ['Pendidikan Agama Khonghucu dan Budi Pekerti', 'Pendidikan Kepercayaan terhadap Tuhan Yang Maha Esa dan Budi Pekerti'].map(kat.mapelKey_);
t('mapel agama baru unik (tidak dianggap duplikat varian lain)', kunciBaru.every(k => nama.filter(n => kat.mapelKey_(n) === k).length === 1));
const sheetMapel = { rows: [], getLastRow() { return this.rows.length + 1; }, getRange(r, c, n, m) { const s = this; return { getValues: () => s.rows.slice(r - 2, r - 2 + n).map(x => x.slice(c - 1, c - 1 + m)), setValues: v => v.forEach((x, i) => { s.rows[r - 2 + i] = x.slice(); }) }; } };
const gab = new Function(read('core/Util.js') + read('core/KatalogMapel.js') + ';return gabungKatalogMapel_;')();
gab(sheetMapel);
t('penggabungan ke sheet kosong memasukkan Khonghucu dan Kepercayaan', sheetMapel.rows.some(x => /Khonghucu/.test(x[1])) && sheetMapel.rows.some(x => /^Pendidikan Kepercayaan/.test(x[1])));
t('penggabungan kedua kali tidak menambah apa pun', (() => { const n = sheetMapel.rows.length; gab(sheetMapel); return sheetMapel.rows.length === n; })());

/* ---------- pembantu browser ---------- */
const H = fs.readFileSync(path.join(R, 'html/js/peserta-mapel.html'), 'utf8').replace('<script>', '').replace('</script>', '');
const ui = new Function(H + ';return { agamaKanon_, agamaDariNamaMapel_, muridPesertaMapel_, pesertaRingkas_, AGAMA_LIST_ };')();
const kanon = { 'Islam': 'Islam', 'islam': 'Islam', ' ISLAM ': 'Islam', 'Kristen': 'Kristen', 'Kristen Protestan': 'Kristen', 'Protestan': 'Kristen',
  'Katolik': 'Katolik', 'Katholik': 'Katolik', 'Kristen Katolik': 'Katolik', 'Budha': 'Buddha', 'Buddha': 'Buddha', 'Hindu': 'Hindu',
  'Konghucu': 'Khonghucu', 'Khonghucu': 'Khonghucu', 'Kong Hu Cu': 'Khonghucu', 'Kepercayaan': 'Kepercayaan', 'Kepercayaan terhadap Tuhan YME': 'Kepercayaan',
  '': '', 'Lainnya': '', null: '', undefined: '' };
Object.keys(kanon).forEach(k => t('agamaKanon_(' + JSON.stringify(k) + ') = ' + JSON.stringify(kanon[k]), ui.agamaKanon_(k === 'null' ? null : k === 'undefined' ? undefined : k) === kanon[k]));
t('daftar agama = 7 pilihan form murid', ui.AGAMA_LIST_.join() === 'Islam,Kristen,Katolik,Buddha,Hindu,Khonghucu,Kepercayaan');
const tebak = { 'Pendidikan Agama Kristen dan Budi Pekerti': 'Kristen', 'Pendidikan Agama Islam dan Budi Pekerti': 'Islam', 'Pendidikan Agama Katolik dan Budi Pekerti': 'Katolik',
  'Pendidikan Agama Buddha dan Budi Pekerti': 'Buddha', 'Pendidikan Agama Hindu dan Budi Pekerti': 'Hindu', 'Pendidikan Agama Khonghucu dan Budi Pekerti': 'Khonghucu',
  'Pendidikan Kepercayaan terhadap Tuhan Yang Maha Esa dan Budi Pekerti': 'Kepercayaan',
  'Pendidikan Agama dan Budi Pekerti': '', 'Matematika': '', 'Pendidikan Pancasila': '', '': '' };
Object.keys(tebak).forEach(k => t('agamaDariNamaMapel_("' + k.slice(0, 40) + '") = "' + tebak[k] + '"', ui.agamaDariNamaMapel_(k) === tebak[k]));

const murid = [{ id: 'M1', kelasId: 'K1', agama: 'Islam' }, { id: 'M2', kelasId: 'K1', agama: 'Kristen Protestan' }, { id: 'M3', kelasId: 'K1', agama: '' }, { id: 'M4', kelasId: 'K2', agama: 'Kristen' }];
t('mode Semua: semua murid', ui.muridPesertaMapel_({ id: 'A', pesertaMode: 'Semua' }, murid, []).length === 4);
t('mode tidak diisi: dianggap Semua (data lama)', ui.muridPesertaMapel_({ id: 'A' }, murid, []).length === 4);
t('mode Agama Kristen: M2 (ejaan Protestan) dan M4; agama kosong tidak ikut', ui.muridPesertaMapel_({ id: 'A', pesertaMode: 'Agama', pesertaAgama: 'Kristen' }, murid, []).map(m => m.id).join() === 'M2,M4');
t('mode Agama Islam: hanya M1', ui.muridPesertaMapel_({ id: 'A', pesertaMode: 'Agama', pesertaAgama: 'Islam' }, murid, []).map(m => m.id).join() === 'M1');
const pes = [{ kurikulerId: 'A', kelasId: 'K1', muridId: 'M1' }, { kurikulerId: 'A', kelasId: 'K1', muridId: 'M3' }, { kurikulerId: 'B', kelasId: 'K1', muridId: 'M2' }, { kurikulerId: 'A', kelasId: 'K2', muridId: 'M1' }];
t('mode Tertentu: sesuai daftar untuk mapel DAN kelas yang sama', ui.muridPesertaMapel_({ id: 'A', pesertaMode: 'Tertentu' }, murid, pes).map(m => m.id).join() === 'M1,M3');
t('mode Tertentu tanpa daftar -> tak ada peserta', ui.muridPesertaMapel_({ id: 'Z', pesertaMode: 'Tertentu' }, murid, pes).length === 0);
t('ringkas: Semua', ui.pesertaRingkas_({ id: 'A' }, []).tipe === 'semua');
t('ringkas: Agama', ui.pesertaRingkas_({ id: 'A', pesertaMode: 'Agama', pesertaAgama: 'Hindu' }, []).teks === 'Murid Hindu');
t('ringkas: Tertentu menghitung baris mapel itu saja (3)', ui.pesertaRingkas_({ id: 'A', pesertaMode: 'Tertentu' }, pes).n === 3);
t('ringkas: Tertentu kosong -> Belum dipilih', ui.pesertaRingkas_({ id: 'Z', pesertaMode: 'Tertentu' }, pes).teks === 'Belum dipilih');

console.log(gagal === 0 ? `SEMUA LULUS (${ok} pemeriksaan)` : `${gagal} GAGAL, ${ok} lulus`);
process.exit(gagal ? 1 : 0);
