// Uji 3.2d: Penilaian dan Rapor memakai peserta mapel + cara penilaian per mapel, dan tautan mapel->rombel yang benar.
const { JSDOM } = require('jsdom');
const fs = require('fs'), path = require('path');
const J = path.join(__dirname, '..', 'src', 'html', 'js') + '/';
const strip = f => fs.readFileSync(J + f, 'utf8').replace('<script>', '').replace('</script>', '');
const pemb = fs.readFileSync(J + 'pembimbingan.html', 'utf8');
const helper = ['function normStr_', 'function matchPeriodeKK_', 'function getKKMapelIntraForRombel']
  .map(h => pemb.match(new RegExp(h + '[\\s\\S]*?\\n    \\}\\n'))[0]).join('\n');

const dom = new JSDOM('<!DOCTYPE html><body><div id="main"></div></body>', { runScripts: 'dangerously', pretendToBeVisual: true });
const w = dom.window;
const dipanggil = [];
w.google = { script: { get run() { const h = {}; const o = new Proxy({}, { get: (_, n) => {
  if (n === 'withSuccessHandler') return f => { h.ok = f; return o; };
  if (n === 'withFailureHandler') return f => { h.err = f; return o; };
  return (...a) => { dipanggil.push([n, ...a]); setTimeout(() => h.ok && h.ok({ kelasId: 'K1', rows: [] }), 0); };
} }); return o; } } };
const pasang = kode => { const s = w.document.createElement('script'); s.textContent = kode; w.document.body.appendChild(s); };
pasang(`
  var state = { currentMenu: 'nilai-intra', dashboard: { settings: {} }, kurikulerItems: [], listRombel: [] };
  function esc(v) { return v == null ? '' : String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function svg(n) { return '<i>' + n + '</i>'; } var TOASTS = []; function showToast(m) { TOASTS.push(m); }
  function toast(m) { TOASTS.push(m); } function selectMenu() {} function angulaConfirm() { return Promise.resolve(true); }
  function goToGuruProfile() {}
`);
pasang(helper);
['peserta-mapel.html', 'peran-rombel.html', 'penilaian.html', 'rapor.html'].forEach(f => pasang(strip(f)));

let ok = 0, gagal = 0;
const t = (n, c) => { c ? ok++ : (gagal++, console.log('GAGAL:', n)); };
const E = k => w.eval(k);
const sleep = () => new Promise(r => setTimeout(r, 15));

/* ---------- data: satu kelas campur agama ---------- */
const rombel = { id: 'K1', namaKelas: '7A', fase: 'Fase D', tingkat: 'VII', tahunAjaran: '2026/2027', jenjang: 'SMP', waliKelas: 'Pak Guru' };
const murid = [
  { id: 'm1', kelasId: 'K1', namaPesertaDidik: 'Budi', agama: 'Islam', statusMurid: 'Aktif' },
  { id: 'm2', kelasId: 'K1', namaPesertaDidik: 'Agus', agama: 'Kristen', statusMurid: 'Aktif' },
  { id: 'm3', kelasId: 'K1', namaPesertaDidik: 'Citra', agama: 'Hindu', statusMurid: 'Aktif' },
  { id: 'm4', kelasId: 'K1', namaPesertaDidik: 'Dewi', agama: '', statusMurid: 'Aktif' },
  { id: 'm5', kelasId: 'K1', namaPesertaDidik: 'Eko', agama: 'Kristen Protestan', statusMurid: 'Aktif' }];
const it = (id, nama, extra = {}) => ({ id, jenis: 'Intrakurikuler', fase: 'Fase D', tingkat: 'VII', namaKurikuler: nama, kode: id.toUpperCase(), guruMapel: '', kktp: '', rombelTerkait: '', pesertaMode: 'Semua', pesertaAgama: '', caraPenilaian: 'TP', ...extra });
const items = [
  it('mat', 'Matematika', { kktp: '75' }),
  it('pai', 'Pendidikan Agama Islam dan Budi Pekerti', { pesertaMode: 'Agama', pesertaAgama: 'Islam' }),
  it('pak', 'Pendidikan Agama Kristen dan Budi Pekerti', { pesertaMode: 'Agama', pesertaAgama: 'Kristen', caraPenilaian: 'NilaiAkhir' }),
  it('seni', 'Pilihan Seni', { pesertaMode: 'Tertentu' }),
  it('ipa', 'IPA', { caraPenilaian: '' }),                                        // data lama
  it('pai8', 'Pendidikan Agama Islam dan Budi Pekerti', { tingkat: 'VIII', pesertaMode: 'Agama', pesertaAgama: 'Islam' }), // tingkat lain, belum punya rombel
  it('xi', 'Sejarah', { fase: 'Fase F', tingkat: 'XI' })];                         // fase lain
const per = { tahunAjaran: '2026/2027', semester: 'Ganjil' };
const rec = (m, k, x) => ({ muridId: m, kurikulerId: k, ...per, tp: {}, sts: '', sas: '', kktp: '', nilaiMapel: '', deskripsiTP: '', deskripsiMapel: '', ...x });
const tp = (id, k, urut, desk) => ({ id, kurikulerId: k, ...per, kelasId: 'K1', kodeTP: 'TP' + urut, deskripsiTP: desk, urutan: urut });
const dataBase = () => ({
  settings: { Penugasan: 'Wali Kelas', TahunAjaranAktif: '2026/2027', SemesterAktif: 'Ganjil', NamaSekolah: 'SMPN 1', NamaGuru: 'Pak Guru' },
  rombelList: [rombel], muridList: murid, kelasId: 'K1', kurikulerItems: items,
  pesertaList: [{ kurikulerId: 'seni', kelasId: 'K1', muridId: 'm1' }, { kurikulerId: 'seni', kelasId: 'K1', muridId: 'm3' }],
  tpList: [tp('t1', 'mat', 1, 'Menghitung pecahan'), tp('t2', 'mat', 2, 'Membandingkan desimal'), tp('t3', 'pai', 1, 'Membaca doa'), tp('t4', 'seni', 1, 'Menggambar')],
  nilaiIntra: [
    rec('m1', 'mat', { tp: { t1: 80, t2: 70 }, sts: 90, sas: 60 }), rec('m2', 'mat', { tp: { t1: 90, t2: 90 }, sts: 90, sas: 90 }),
    rec('m1', 'pai', { tp: { t3: 85 }, sts: 85, sas: 85 }),
    rec('m2', 'pak', { nilaiMapel: 88, deskripsiMapel: 'Baik sekali dalam pelajaran agama.' }), rec('m5', 'pak', { nilaiMapel: 70 }),
    rec('m1', 'ipa', { nilaiMapel: 60, deskripsiMapel: 'Cukup.' }),
    rec('m1', 'seni', { tp: { t4: 75 } })],
  nilaiKoku: [], nilaiEkskul: [], dplList: [], ekskulKompList: [], orgList: [], presensiRekap: [], raporList: []
});
function mulai() {
  const d = dataBase();
  w.__d = d;
  E(`state.kurikulerItems = __d.kurikulerItems; state.listRombel = __d.rombelList; state.currentMenu = 'nilai-intra';
     nilaiState.data = __d; nilaiState.kelasId = 'K1'; nilaiState.semester = 'Ganjil'; nilaiState.menu = 'nilai-intra'; nilaiState.mapelId = '';
     raporState.data = __d; raporState.kelasId = 'K1'; raporState.semester = 'Ganjil'; raporState.menu = 'rapor-nilai'; raporState.draft = {};`);
}
const ids = arr => arr.map(x => x.id).join();
const teks = html => { const d = w.document.createElement('div'); d.innerHTML = html; return d; };

(async () => {
  mulai();
  /* ===== tautan mapel -> rombel (perbaikan bug dobel) ===== */
  t('mapel kelas 7A (VII, Fase D): tidak ada mapel tingkat VIII maupun fase F yang bocor', ids(E('getKKMapelIntraForRombel(nilaiRombel_())')) === 'mat,pai,pak,seni,ipa');
  t('rombel tanpa tingkat/fase tidak membatasi (tidak ada yang hilang)', E(`getKKMapelIntraForRombel({ id: 'X', namaKelas: 'X', tingkat: '', fase: '' }).length`) === 7);
  t('mapel tanpa tingkat tetap berlaku untuk seluruh fase', E(`state.kurikulerItems = [Object.assign({}, __d.kurikulerItems[0], { tingkat: '' })]; getKKMapelIntraForRombel(nilaiRombel_()).length`) === 1);
  mulai();

  /* ===== peserta per mapel ===== */
  const nama = (k) => E(`nilaiMuridMapel_(__d.kurikulerItems.find(x => x.id === '${k}'))`).map(m => m.namaPesertaDidik).join();
  t('Matematika (Semua): 5 murid', E(`nilaiMuridMapel_(__d.kurikulerItems[0]).length`) === 5);
  t('PAI: hanya Budi', nama('pai') === 'Budi');
  t('PAK: Agus dan Eko (ejaan "Kristen Protestan" dikenali)', nama('pak') === 'Agus,Eko');
  t('Pilihan Seni (Tertentu): Budi dan Citra', nama('seni') === 'Budi,Citra');

  /* ===== cara penilaian per mapel ===== */
  const wali = k => E(`nilaiIsWali_(__d.kurikulerItems.find(x => x.id === '${k}'))`);
  t('PAI = Per TP, PAK = Nilai akhir, Matematika = Per TP', wali('pai') === false && wali('pak') === true && wali('mat') === false);
  t('data lama (kosong) + Penugasan Wali Kelas -> Nilai akhir', wali('ipa') === true);
  E("__d.settings.Penugasan = 'Guru Kelas'");
  t('data lama (kosong) + Penugasan Guru Kelas -> Per TP', wali('ipa') === false);
  t('PAK tetap Nilai akhir walau Penugasan Guru Kelas (pengaturan per mapel menang)', wali('pak') === true);
  E("__d.settings.Penugasan = 'Wali Kelas'");

  /* ===== draft & halaman input ===== */
  E("nilaiState.mapelId = 'pak'; nilaiBuatDraft_()");
  t('draft mapel PAK hanya berisi peserta (Agus, Eko)', E('Object.keys(nilaiState.draft).sort().join()') === 'm2,m5');
  E("nilaiState.mapelId = 'pai'; nilaiBuatDraft_()");
  t('draft mapel PAI hanya Budi', E('Object.keys(nilaiState.draft).join()') === 'm1');

  let html = E('renderNilaiIntra_(nilaiMurid_())');
  let d = teks(html);
  t('halaman PAI: hanya baris Budi (tanpa Agus/Citra)', /Budi/.test(d.textContent) && !/Agus|Citra|Eko/.test(d.querySelector('table').textContent));
  t('halaman PAI: keterangan "1 dari 5 murid mengikuti mapel ini"', /1 dari 5 murid mengikuti/.test(d.textContent));
  t('halaman PAI: cara penilaian Per TP ditampilkan + tautan ke Data Kurikuler', /Per TP/.test(d.textContent) && /Data Kurikuler/.test(d.textContent));
  t('peringatan: murid tanpa agama (Dewi) disebut', /1 murid belum diisi agamanya \(Dewi\)/.test(d.textContent));
  t('peringatan: murid Hindu (Citra) belum punya mapel agama', /1 murid beragama Hindu \(Citra\) belum punya mata pelajaran agama/.test(d.textContent));
  t('peringatan tidak dicetak saat dokumen dicetak (kelas no-print)', d.querySelectorAll('.no-print').length >= 2);

  E("nilaiState.mapelId = 'pak'; nilaiBuatDraft_()");
  d = teks(E('renderNilaiIntra_(nilaiMurid_())'));
  t('halaman PAK (Nilai akhir): kolom nilai + deskripsi mapel, 2 baris (Agus, Eko)', d.querySelectorAll('input[data-field="nilaiMapel"]').length === 2 && d.querySelectorAll('textarea[data-field="deskripsiMapel"]').length === 2);
  t('halaman PAK: nilai tersimpan 88 tampil, Budi tidak ada', d.querySelector('input[data-murid="m2"][data-field="nilaiMapel"]').value === '88' && !/Budi/.test(d.querySelector('table').textContent));
  t('halaman PAK: tanpa kolom TP/STS/SAS', !/STS/.test(d.querySelector('thead').textContent));
  t('halaman PAK: keterangan cara penilaian Nilai akhir saja', /Nilai akhir saja/.test(d.textContent));

  E("nilaiState.mapelId = 'mat'; nilaiBuatDraft_()");
  d = teks(E('renderNilaiIntra_(nilaiMurid_())'));
  t('halaman Matematika (Semua, Per TP): 5 murid, kolom TP1 TP2 STS SAS', d.querySelectorAll('tbody tr').length === 5 && /TP1/.test(d.textContent) && /STS/.test(d.textContent));
  t('halaman Matematika: tidak ada keterangan "x dari y murid"', !/dari 5 murid mengikuti/.test(d.textContent));

  E("__d.pesertaList = []; nilaiState.mapelId = 'seni'; nilaiBuatDraft_()");
  d = teks(E('renderNilaiIntra_(nilaiMurid_())'));
  t('mapel "Murid tertentu" tanpa peserta: pesan jelas, tidak ada tabel nilai', /Tidak ada murid di kelas ini yang mengikuti/.test(d.textContent) && !d.querySelector('table'));
  t('mapel "Murid tertentu" tanpa peserta: peringatan atur peserta', /belum punya peserta di kelas ini/.test(d.textContent));
  mulai();

  /* ===== nilai akhir ===== */
  const na = (m, k) => E(`(() => { const mp = __d.kurikulerItems.find(x => x.id === '${k}'); return nilaiAkhir_(nilaiRec_(__d.nilaiIntra, '${m}', '${k}'), nilaiTPMapel_('${k}'), mp); })()`);
  t('nilai akhir Matematika Budi = rata-rata TP, STS, SAS = 75', na('m1', 'mat') === 75);
  t('nilai akhir PAK Agus = nilai yang diketik (88), bukan rata-rata', na('m2', 'pak') === 88);
  t('nilai akhir IPA (data lama Wali) Budi = 60', na('m1', 'ipa') === 60);
  t('deskripsi PAK memakai deskripsi mapel', E(`(() => { const mp = __d.kurikulerItems.find(x => x.id === 'pak'); return nilaiDeskripsi_(__d.muridList[1], nilaiRec_(__d.nilaiIntra, 'm2', 'pak'), [], '', mp); })()`) === 'Baik sekali dalam pelajaran agama.');

  /* ===== rekap ===== */
  E("nilaiState.rekapMuridId = 'm2'");
  d = teks(E('nilaiRekapIntra_(nilaiMurid_())'));
  const baris = n => Array.from(d.querySelectorAll('tbody tr')).find(tr => tr.textContent.indexOf(n) !== -1);
  const sel = n => Array.from(baris(n).querySelectorAll('td')).slice(2).map(td => td.textContent.trim());
  // urutan kolom: mat, pai, pak, seni, ipa, jumlah, rata
  t('rekap Agus: PAI "-" (bukan peserta), PAK 88, Matematika 90', JSON.stringify(sel('Agus')) === JSON.stringify(['90', '-', '88', '-', '-', '178', '89.0']));
  t('rekap Budi: tidak mengikuti PAK ("-"), PAI 85', sel('Budi')[1] === '85' && sel('Budi')[2] === '-');
  d = teks(E('nilaiRekapMurid_(nilaiMurid_())'));
  const mapelAgus = Array.from(d.querySelectorAll('table')[0].querySelectorAll('tbody tr')).map(tr => tr.children[1].textContent);
  t('rekap per murid (Agus): hanya mapel yang diikuti, dengan nomor urut 1..3', mapelAgus.join('|') === 'Matematika|Pendidikan Agama Kristen dan Budi Pekerti|IPA' && Array.from(d.querySelectorAll('table')[0].querySelectorAll('tbody tr')).map(tr => tr.children[0].textContent).join() === '1,2,3');

  /* ===== simpan ===== */
  E("nilaiState.menu = 'nilai-intra'; state.currentMenu = 'nilai-intra'; nilaiState.mapelId = 'pak'; nilaiBuatDraft_(); nilaiState.draft.m2.nilaiMapel = '91'");
  dipanggil.length = 0;
  E('simpanNilai()');
  await sleep();
  const sp = dipanggil.find(c => c[0] === 'saveNilaiIntra');
  t('simpan PAK: kirim hanya Agus & Eko, kurikulerId pak, nilai terbaru', sp && sp[1].kurikulerId === 'pak' && sp[1].rows.map(r => r.muridId).sort().join() === 'm2,m5' && sp[1].rows.find(r => r.muridId === 'm2').nilaiMapel === '91');
  mulai();

  /* ===== RAPOR ===== */
  const info = () => E("rpInfoMapel_('Ganjil')");
  t('rapor: daftar mapel kelas tanpa mapel yang bocor', ids(E('rpMapel_()')) === 'mat,pai,pak,seni,ipa');
  t('rapor: rpInfoMapelAktif_ memuat semua mapel yang ada nilainya', ids(E("rpInfoMapelAktif_('Ganjil').map(x => x.m)".replace('.map(x => x.m)', '')).map(x => x.m)) === 'mat,pai,pak,seni,ipa');
  E("__d.nilaiIntra = __d.nilaiIntra.filter(r => r.kurikulerId !== 'seni')");
  t('rapor: mapel tanpa satu pun nilai peserta tidak dicetak (Pilihan Seni)', ids(E("rpInfoMapelAktif_('Ganjil')").map(x => x.m)) === 'mat,pai,pak,ipa');
  E("__d.nilaiIntra.push(__d.nilaiIntra[0] && Object.assign({}, __d.nilaiIntra[0], { muridId: 'm2', kurikulerId: 'pai', tp: { t3: 99 } }))"); // nilai PAI milik murid yang BUKAN peserta
  t('rapor: nilai nyasar milik non-peserta tidak membuat mapel/nilai terhitung di rapornya', E("rpIkut_(__d.muridList[1], __d.kurikulerItems.find(x => x.id === 'pai'))") === false);
  mulai();

  const m1 = () => E('__d.muridList[0]'), m2 = () => E('__d.muridList[1]');
  const infoAll = "rpInfoMapel_('Ganjil')";
  t('rata-rata rapor Agus = rata-rata Matematika (90) dan PAK (88) = 89', E(`rpRataMurid_(__d.muridList[1], ${infoAll}, 'Ganjil')`) === 89);
  t('rata-rata rapor Budi = (75 + 85 + 75 + 60) / 4 = 74 (tanpa PAK)', E(`rpRataMurid_(__d.muridList[0], ${infoAll}, 'Ganjil')`) === 74);
  const hit = E(`(() => { const i = ${infoAll}; const c = rpHitung_(__d.muridList[1], i, i); return { rg: c.rg, kurang: c.kurang }; })()`);
  t('rekap kenaikan Agus: rata-rata semester 89, tidak ada mapel di bawah KKTP', hit.rg === 89 && hit.kurang === 0);
  // rpHitung_ menghitung "mapel di bawah KKTP" dari semester Genap: sediakan nilai Genap.
  // Budi BUKAN peserta PAK namun sengaja diberi nilai PAK nyasar (10) untuk membuktikan tidak ikut terhitung.
  E(`__d.nilaiIntra.push(Object.assign({}, __d.nilaiIntra[3], { semester: 'Genap', muridId: 'm2', kurikulerId: 'pak', nilaiMapel: 88 }),
                         Object.assign({}, __d.nilaiIntra[3], { semester: 'Genap', muridId: 'm1', kurikulerId: 'pak', nilaiMapel: 10 }))`);
  E("__d.kurikulerItems.find(x => x.id === 'pak').kktp = '90'");
  const hit2 = E(`(() => { const i = ${infoAll}; const c = rpHitung_(__d.muridList[1], i, i); return c.kurang; })()`);
  const hit3 = E(`(() => { const i = ${infoAll}; const c = rpHitung_(__d.muridList[0], i, i); return c.kurang; })()`);
  t('KKTP PAK 90: Agus (88) kurang 1 mapel; Budi (bukan peserta PAK, nilai nyasar 10) TIDAK terhitung', hit2 === 1 && hit3 === 0);
  mulai();

  const halaman = (idx) => E(`(() => { const i = rpInfoMapelAktif_('Ganjil'); const ctx = { sem: 'Ganjil', info: i, eks: [] }; return rpNilaiPage_(__d.muridList[${idx}], ctx); })()`);
  let pg = teks(halaman(1));
  const mapelDiRapor = pg => Array.from(pg.querySelector('.rp-tbl tbody').querySelectorAll('tr')).map(tr => tr.children[1] && tr.children[1].textContent);
  t('rapor Agus: Pendidikan Agama KRISTEN, bukan Islam', /Pendidikan Agama Kristen/.test(pg.textContent) && !/Pendidikan Agama Islam/.test(pg.textContent));
  t('rapor Agus: nilai 88 dan deskripsi dari guru agama', /88/.test(pg.textContent) && /Baik sekali dalam pelajaran agama/.test(pg.textContent));
  t('rapor Agus: bukan peserta Pilihan Seni, daftar mapel = Matematika, PAK, IPA', mapelDiRapor(pg).join('|') === 'Matematika|Pendidikan Agama Kristen dan Budi Pekerti|IPA');
  t('rapor Agus: nomor urut berlanjut 1,2,3 (tanpa lubang)', Array.from(pg.querySelector('.rp-tbl tbody').querySelectorAll('tr')).map(tr => tr.children[0].textContent).join() === '1,2,3');
  pg = teks(halaman(0));
  t('rapor Budi: Pendidikan Agama ISLAM + Pilihan Seni, tanpa Kristen', /Pendidikan Agama Islam/.test(pg.textContent) && !/Pendidikan Agama Kristen/.test(pg.textContent) && /Pilihan Seni/.test(pg.textContent));
  pg = teks(halaman(2));
  t('rapor Citra (Hindu): tidak ada mapel agama sama sekali; ikut Pilihan Seni', !/Pendidikan Agama/.test(pg.textContent) && /Pilihan Seni/.test(pg.textContent));
  pg = teks(halaman(3));
  t('rapor Dewi (agama kosong): hanya mapel umum, tidak ada yang bocor', mapelDiRapor(pg).join('|') === 'Matematika|IPA');

  /* ===== PERAN GURU PER ROMBEL ===== */
  mulai();
  const peran = (p, pen) => E(`peranRombel_(${JSON.stringify(p === null ? null : { peranGuru: p })}, { Penugasan: ${JSON.stringify(pen)} })`);
  t('peran rombel diisi -> dipakai, mengalahkan setelan Profil', peran('Guru Mapel', 'Wali Kelas') === 'Guru Mapel' && peran('Wali Kelas', 'Guru Kelas') === 'Wali Kelas' && peran('Guru Kelas', 'Wali Kelas') === 'Guru Kelas');
  t('peran rombel kosong -> ikut Penugasan Profil (data lama aman)', peran('', 'Wali Kelas') === 'Wali Kelas' && peran('', 'Guru Kelas') === 'Guru Kelas' && peran('', '') === 'Guru Kelas');
  t('rombel tidak ada / nilai asing -> aman (tidak error)', peran(null, 'Wali Kelas') === 'Wali Kelas' && peran('Kepala Sekolah', 'Guru Kelas') === 'Guru Kelas');
  t('sebutan rapor mengikuti peran rombel yang sedang dibuka', E(`(() => { __d.rombelList[0].peranGuru = 'Guru Mapel'; return rpSebutan_(); })()`) === 'Guru Mapel');
  t('halaman lain (tanpa state rapor) memanggil dengan rombelnya sendiri', E(`(() => { raporState.data = null; return rpSebutan_({ peranGuru: 'Wali Kelas' }); })()`) === 'Wali Kelas');
  t('halaman lain tanpa rombel & tanpa state rapor: tidak error, jatuh ke Penugasan', E(`(() => { raporState.data = null; state.dashboard.settings.Penugasan = 'Wali Kelas'; return rpSebutan_(); })()`) === 'Wali Kelas');
  mulai();
  E(`__d.rombelList[0].peranGuru = 'Wali Kelas'`);
  const pgW = teks(E(`(() => { const i = rpInfoMapelAktif_('Ganjil'); return rpNilaiPage_(__d.muridList[0], { sem: 'Ganjil', info: i, eks: [] }); })()`));
  t('rapor: kotak catatan memakai sebutan peran ("Catatan Wali Kelas")', /Catatan Wali Kelas/.test(pgW.textContent));
  E(`__d.rombelList[0].peranGuru = 'Guru Mapel'`);
  const pgG = teks(E(`(() => { const i = rpInfoMapelAktif_('Ganjil'); return rpNilaiPage_(__d.muridList[0], { sem: 'Ganjil', info: i, eks: [] }); })()`));
  t('rapor: peran Guru Mapel -> "Catatan Guru Mapel"', /Catatan Guru Mapel/.test(pgG.textContent) && !/Catatan Wali Kelas/.test(pgG.textContent));

  console.log(gagal === 0 ? `SEMUA LULUS (${ok} pemeriksaan)` : `${gagal} GAGAL, ${ok} lulus`);
  process.exit(gagal ? 1 : 0);
})().catch(e => { console.log('ERROR UJI:', e); process.exit(2); });
