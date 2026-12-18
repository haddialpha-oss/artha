// Uji backend Data Kurikuler: banyak tingkat, kode, JP per pertemuan, migrasi data lama, urutan daftar mapel.
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..', 'src') + '/';
const H = ['ID','Jenis','Fase','Tingkat','NamaKurikuler','Kode','GuruMapel','AlokasiIntra','AlokasiKoku','TotalJP','KKTP','RombelTerkait','Catatan','UpdatedAt','MenitPerJP','JPPerMinggu','MenitPerPertemuan','JPPerPertemuan'];
const sheet = { h: H, rows: [] };
const SH = {
  getLastRow: () => sheet.rows.length + 1,
  getRange: (r, c, n, m) => ({
    getValues: () => sheet.rows.slice(r - 2, r - 2 + n).map(x => x.slice(c - 1, c - 1 + m)),
    setValues: v => v.forEach((x, i) => { sheet.rows[r - 2 + i] = x.slice(); })
  }),
  appendRow: x => sheet.rows.push(x.slice())
};
const src = ['core/Util.js', 'modul/Kurikuler.js', 'modul/PerencanaanCP.js'].map(f => fs.readFileSync(R + f, 'utf8')).join('\n');
const ctx = `
const SHEET_NAMES = { KURIKULER: 'Kurikuler', MASTER_MAPEL: 'MasterMapel', ELEMEN_CP: 'ElemenCP', ANALISIS_CP: 'AnalisisCPATP' };
const LockService = { getUserLock: () => ({ waitLock() {}, releaseLock() {} }) };
function ensureSheetsInitialized_() {} function getSpreadsheet_() { return {}; }
function getOrCreateSheet_() { return SH; }
function getRombelList() { return ROMBEL; }
function getSettingsMap_() { return { TahunAjaranAktif: '2026/2027' }; }
function getMasterMapelList_() { return []; }
function readSheetObjects_() { return sheet.rows.map(r => { const o = {}; sheet.h.forEach((k, i) => o[k] = r[i]); return o; }); }
`;
const ROMBEL = [{ id: 'R7A', namaKelas: '7A', fase: 'Fase D', tingkat: 'VII', tahunAjaran: '2026/2027' }, { id: 'R7B', namaKelas: '7B', fase: 'Fase D', tingkat: 'VII', tahunAjaran: '2025/2026' }, { id: 'R8A', namaKelas: '8A', fase: 'Fase D', tingkat: 'VIII', tahunAjaran: '2026/2027' }, { id: 'R4A', namaKelas: 'IV-A', fase: 'Fase B', tingkat: 'IV', tahunAjaran: '2026/2027' }];
const api = new Function('SH', 'sheet', 'ROMBEL', ctx + src +
  ';return { saveKurikuler, getKurikulerItemsMapped_, getDaftarMapelPerencanaan, kurikulerKodeTingkat_, KURIKULER_HEADERS_ };')(SH, sheet, ROMBEL);
// header diambil dari modul agar uji tidak ketinggalan saat kolom bertambah
H.length = 0; api.KURIKULER_HEADERS_.forEach(x => H.push(x));

let ok = 0, gagal = 0;
const t = (n, c) => { c ? ok++ : (gagal++, console.log('GAGAL:', n)); };
const err = f => { try { f(); return null; } catch (e) { return e.message; } };
const reset = () => { sheet.rows.length = 0; };
const dasar = { jenis: 'Intrakurikuler', fase: 'Fase D', namaKurikuler: 'Matematika', kode: 'MAT', guruMapel: 'Budi',
  alokasiIntra: 144, alokasiKoku: 0, kktp: '75', menitPerJp: 40, jpPerMinggu: 4, jpPerPertemuan: 2 };
const kol = (nama) => H.indexOf(nama);

// 1. tambah 3 tingkat sekaligus
let r = api.saveKurikuler({ ...dasar, id: '', tingkat: '', tingkatList: ['VII', 'VIII', 'IX'] });
t('3 tingkat -> 3 baris dibuat', r.dibuat === 3 && sheet.rows.length === 3 && r.dilewati.length === 0);
t('tiap baris punya tingkatnya sendiri', sheet.rows.map(x => x[kol('Tingkat')]).join() === 'VII,VIII,IX');
t('kode otomatis per tingkat', sheet.rows.map(x => x[kol('Kode')]).join() === 'MAT-VII,MAT-VIII,MAT-IX');
t('ID unik', new Set(sheet.rows.map(x => x[0])).size === 3);
t('semua baris membawa JP/KKTP/menit yang sama', sheet.rows.every(x => x[kol('AlokasiIntra')] === 144 && x[kol('KKTP')] === '75' && x[kol('MenitPerJP')] === 40 && x[kol('JPPerMinggu')] === 4 && x[kol('JPPerPertemuan')] === 2));
t('menit per pertemuan dihitung = menit/JP x JP/pertemuan (80)', sheet.rows.every(x => x[kol('MenitPerPertemuan')] === 80));

// 2. semua tingkat sudah ada -> ditolak, data utuh
let pesan = err(() => api.saveKurikuler({ ...dasar, namaKurikuler: 'matematika', id: '', tingkatList: ['IX', 'VIII'] }));
t('semua sudah ada (beda kapital) -> ditolak dengan pesan', pesan && /sudah ada untuk tingkat IX, VIII/.test(pesan));
t('data tetap 3 baris setelah penolakan', sheet.rows.length === 3);

// 3. sebagian sudah ada -> yang baru dibuat, yang lama dilewati
reset();
api.saveKurikuler({ ...dasar, namaKurikuler: 'IPA', kode: 'IPA', id: '', tingkatList: ['VII'] });
r = api.saveKurikuler({ ...dasar, namaKurikuler: 'IPA', kode: 'IPA', id: '', tingkatList: ['VII', 'VIII'] });
t('sebagian ada: dibuat 1, dilewati VII', r.dibuat === 1 && r.dilewati.join() === 'VII' && sheet.rows.length === 2);

// 4. tingkat ganda / berspasi dirapikan; nama kosong ditolak
reset();
r = api.saveKurikuler({ ...dasar, id: '', tingkatList: ['VII', 'VII', ' VIII '] });
t('tingkat ganda dan berspasi dirapikan -> 2 baris', r.dibuat === 2 && sheet.rows.map(x => x[kol('Tingkat')]).join() === 'VII,VIII');
t('nama kosong ditolak pada jalur banyak tingkat', /wajib diisi/.test(err(() => api.saveKurikuler({ ...dasar, namaKurikuler: ' ', id: '', tingkatList: ['VII'] }))));

// 5. edit satu baris: hanya baris itu yang berubah
reset();
api.saveKurikuler({ ...dasar, id: '', tingkatList: ['VII', 'VIII'] });
const idVIII = sheet.rows[1][0];
const sebelumVII = JSON.stringify(sheet.rows[0]);
r = api.saveKurikuler({ ...dasar, id: idVIII, tingkat: 'VIII', jpPerMinggu: 5, jpPerPertemuan: 1, kode: 'MAT-VIII' });
t('edit tidak menambah baris', sheet.rows.length === 2 && r.dibuat === 1);
t('edit: JP per pertemuan baru -> menit per pertemuan dihitung ulang (40)', sheet.rows[1][kol('MenitPerPertemuan')] === 40 && sheet.rows[1][kol('JPPerMinggu')] === 5);
t('edit: baris tingkat lain tidak tersentuh', JSON.stringify(sheet.rows[0]) === sebelumVII);

// 6. field turunan pada pembacaan
const item = api.getKurikulerItemsMapped_({})[0];
t('turunan: 2 pertemuan/minggu, 160 menit/minggu, 80 menit/pertemuan', item.pertemuanPerMinggu === 2 && item.menitPerMinggu === 160 && item.menitPerPertemuan === 80);
t('5 JP/minggu dengan 1 JP/pertemuan -> 5 pertemuan', api.getKurikulerItemsMapped_({})[1].pertemuanPerMinggu === 5);
api.saveKurikuler({ ...dasar, id: idVIII, tingkat: 'VIII', jpPerMinggu: 4, jpPerPertemuan: 3, kode: 'MAT-VIII' });
t('4 JP/minggu dengan 3 JP/pertemuan -> pecahan 1,33 (UI memberi peringatan)', Math.abs(api.getKurikulerItemsMapped_({})[1].pertemuanPerMinggu - 4 / 3) < 1e-9);

// 7. migrasi data ARTHA 0.2 (hanya ada menit per pertemuan)
reset();
sheet.rows.push(['K1','Intrakurikuler','Fase C','IV','Matematika','MAT-IV','',0,0,0,'','','','',35,4,70,'']);
sheet.rows.push(['K2','Intrakurikuler','Fase C','V','IPA','IPA-V','',0,0,0,'','','','',35,4,50,'']);
sheet.rows.push(['K3','Intrakurikuler','Fase C','VI','PKN','PKN-VI','',0,0,0,'','','','',0,0,0,'']);
const m = api.getKurikulerItemsMapped_({});
t('migrasi: 70 menit / 35 = 2 JP per pertemuan', m[0].jpPerPertemuan === 2 && m[0].pertemuanPerMinggu === 2);
t('migrasi: 50 menit tidak habis dibagi 35 -> dibiarkan 0, tidak menebak', m[1].jpPerPertemuan === 0 && m[1].pertemuanPerMinggu === 0);
t('baris kosong tidak error', m[2].jpPerPertemuan === 0 && m[2].menitPerMinggu === 0);

// 8. jalur lama (satu baris, tanpa tingkatList) tetap bekerja, termasuk Kokurikuler tanpa tingkat
reset();
r = api.saveKurikuler({ jenis: 'Kokurikuler', fase: 'Fase C', tingkat: '', namaKurikuler: 'Gaya Hidup Berkelanjutan', kode: '' });
t('jalur satu-baris tanpa tingkatList tetap membuat 1 baris', r.dibuat === 1 && sheet.rows.length === 1 && sheet.rows[0][kol('Tingkat')] === '');

// 9. kode per tingkat
t('kode: MAT + VII -> MAT-VII', api.kurikulerKodeTingkat_('MAT', 'VII') === 'MAT-VII');
t('kode: tanpa tingkat -> kode apa adanya', api.kurikulerKodeTingkat_('MAT', '') === 'MAT');
t('kode: kosong tetap kosong', api.kurikulerKodeTingkat_('', 'VII') === '');

// 10. urutan daftar mapel Perencanaan = urutan input, dikelompokkan per fase
reset();
[['Matematika', 'Fase D'], ['Bahasa Indonesia', 'Fase C'], ['IPA', 'Fase D'], ['Agama', 'Fase C']].forEach(([n, f]) =>
  api.saveKurikuler({ ...dasar, namaKurikuler: n, fase: f, kode: '', id: '', tingkatList: f === 'Fase C' ? ['IV'] : ['VII'] }));
const d = api.getDaftarMapelPerencanaan();
t('fase C lebih dulu daripada fase D', d.map(x => x.fase).join() === 'Fase C,Fase C,Fase D,Fase D');
t('urutan input dipertahankan (BUKAN abjad: Bahasa Indonesia sebelum Agama)', d.map(x => x.mapel).join() === 'Bahasa Indonesia,Agama,Matematika,IPA');

/* ---------- status penugasan per mapel + info untuk tanda tangan dokumen ---------- */
reset();
api.saveKurikuler({ ...dasar, namaKurikuler: 'PAI', fase: 'Fase D', kode: '', id: '', tingkatList: ['VII', 'VIII'], peranGuru: 'Wali Kelas' });
let itemsP = api.getKurikulerItemsMapped_({});
t('peran guru tersimpan di tiap baris (banyak tingkat) dan terbaca', itemsP.length === 2 && itemsP.every(x => x.peranGuru === 'Wali Kelas'));
api.saveKurikuler({ ...dasar, namaKurikuler: 'Matematika', fase: 'Fase D', kode: '', id: '', tingkatList: ['VII'], peranGuru: 'Kepala Sekolah' });
t('peran tak dikenal dikosongkan (ikut Penugasan Bawaan di Profil), baik saat dibaca MAUPUN di isi sel mentah', api.getKurikulerItemsMapped_({}).find(x => x.namaKurikuler === 'Matematika').peranGuru === '' && sheet.rows.find(r => r[kol('NamaKurikuler')] === 'Matematika')[kol('PeranGuru')] === '');
t('peran valid tersimpan apa adanya di isi sel mentah (Wali Kelas)', sheet.rows.filter(r => r[kol('NamaKurikuler')] === 'PAI').every(r => r[kol('PeranGuru')] === 'Wali Kelas'));
api.saveKurikuler({ jenis: 'Kokurikuler', fase: 'Fase D', namaKurikuler: 'Tema', peranGuru: 'Guru Kelas' });
t('Kokurikuler: peran guru dipaksa kosong (hanya bermakna untuk Intrakurikuler)', api.getKurikulerItemsMapped_({}).find(x => x.namaKurikuler === 'Tema').peranGuru === '');
sheet.rows.push(['K-lama', 'Intrakurikuler', 'Fase B', 'IV', 'IPAS', 'IPAS-IV', '', 0, 0, 0, '', '', '', '', 0, 0, 0, '']);   // baris lama tanpa kolom baru
t('baris lama (kolom PeranGuru belum ada) tetap terbaca, peran kosong', api.getKurikulerItemsMapped_({}).find(x => x.id === 'K-lama').peranGuru === '');
const dm = api.getDaftarMapelPerencanaan();
const pai = dm.find(x => x.mapel === 'PAI'), mat = dm.find(x => x.mapel === 'Matematika'), ipas = dm.find(x => x.mapel === 'IPAS');
t('daftar mapel membawa peran per tingkat (PAI: VII dan VIII = Wali Kelas)', pai.peran.VII === 'Wali Kelas' && pai.peran.VIII === 'Wali Kelas');
t('peran kosong tetap kosong di daftar (frontend memakai Penugasan Bawaan)', mat.peran.VII === '' && ipas.peran.IV === '');
t('daftar mapel membawa nama rombel per tingkat, hanya tahun ajaran aktif (VII: 7A saja, 7B tahun lalu tidak ikut)', pai.kelas.VII.join() === '7A' && pai.kelas.VIII.join() === '8A' && ipas.kelas.IV.join() === 'IV-A');

console.log(gagal === 0 ? `SEMUA LULUS (${ok} pemeriksaan)` : `${gagal} GAGAL, ${ok} lulus`);
process.exit(gagal ? 1 : 0);
