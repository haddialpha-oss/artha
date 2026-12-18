// Uji form Data Kurikuler di browser tiruan (jsdom): centang banyak tingkat, saran menit, info waktu, kirim payload.
const { JSDOM } = require('jsdom');
const fs = require('fs'), path = require('path');
const J = path.join(__dirname, '..', 'src', 'html', 'js') + '/';
const strip = f => fs.readFileSync(J + f, 'utf8').replace('<script>', '').replace('</script>', '');
const rombel = fs.readFileSync(J + 'rombel.html', 'utf8');
// ambil kode ASLI TINGKAT_BY_FASE dan updateTingkatOptions dari rombel.html
const tingkatSrc = rombel.match(/const TINGKAT_BY_FASE = \{[\s\S]*?\};/)[0] + '\n' +
  rombel.match(/function updateTingkatOptions[\s\S]*?\n    \}\n/)[0];

const dipanggil = [];
const dom = new JSDOM(`<!DOCTYPE html><body>
  <div id="modalKurikuler"><h3 id="modalKurikulerTitle"></h3>
  <form id="formKurikuler"><input type="hidden" id="krkId"><input type="hidden" id="krkJenis">
    <div id="krkFieldsContainer"></div><button type="submit">Simpan</button></form></div>
  <form id="formAddMapel"></form><datalist id="masterMapelDatalist"></datalist>
  <div id="krkWorkspace"></div>
  <div id="modalPeserta"><h3 id="modalPesertaTitle"></h3><div id="pesertaBody"></div><button id="btnSimpanPeserta">Simpan Peserta</button></div></body>`,
  { runScripts: 'dangerously', pretendToBeVisual: true });
const w = dom.window;
let balasan = { items: [], masterMapel: [], dibuat: 1, dilewati: [] };
let balasanPer = {};   // balasan khusus per nama fungsi server
w.google = { script: { get run() { const h = {}; const o = new Proxy({}, { get: (_, n) => {
  if (n === 'withSuccessHandler') return f => { h.ok = f; return o; };
  if (n === 'withFailureHandler') return f => { h.err = f; return o; };
  return (...a) => { dipanggil.push([n, ...a]); setTimeout(() => h.ok && h.ok(n in balasanPer ? balasanPer[n] : balasan), 0); };
} }); return o; } } };
const pasang = kode => { const s = w.document.createElement('script'); s.textContent = kode; w.document.body.appendChild(s); };
pasang(`
  var state = { dashboard: { settings: { NamaGuru: 'Pak Budi' }, counts: {} }, kurikulerItems: [], krkActiveTab: 'Intrakurikuler',
    listRombel: [{ namaKelas: '7A', fase: 'Fase D', tingkat: 'VII', tahunAjaran: '2026/2027' }, { namaKelas: '8A', fase: 'Fase D', tingkat: 'VIII', tahunAjaran: '2026/2027' }, { namaKelas: '5A', fase: 'Fase C', tingkat: 'V', tahunAjaran: '2026/2027' }] };
  var TOASTS = []; function toast(m) { TOASTS.push(m); }
  function esc(v) { return v == null ? '' : String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function svg(n) { return '<i>' + n + '</i>'; }
  function renderMenu() {} function angulaConfirm() { return Promise.resolve(true); }
`);
pasang(tingkatSrc);
pasang(strip('peran-rombel.html'));
pasang(strip('peserta-mapel.html'));
pasang(strip('kurikuler.html'));

let ok = 0, gagal = 0;
const t = (n, c) => { c ? ok++ : (gagal++, console.log('GAGAL:', n)); };
const $ = s => w.document.querySelector(s), $$ = s => Array.from(w.document.querySelectorAll(s));
const set = (id, v, ev = 'input') => { const el = w.document.getElementById(id); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); };
const sleep = () => new Promise(r => setTimeout(r, 20));

(async () => {
  // ===== MODE TAMBAH =====
  w.eval("state.krkActiveTab = 'Intrakurikuler'; openModalKurikuler('')");
  t('mode tambah: ada kotak centang, bukan pilihan tunggal', !!$('#krkTingkatBox') && !$('#krkTingkat'));
  t('sebelum pilih fase: belum ada centang', $$('#krkTingkatBox input').length === 0);
  set('krkFase', 'Fase D', 'change');
  t('Fase D -> 3 centang VII, VIII, IX, semuanya tercentang', $$('#krkTingkatBox input').length === 3 && $$('#krkTingkatBox input:checked').length === 3);
  t('saran menit per JP Fase D = 40', $('#krkMenitJp').value === '40');
  set('krkFase', 'Fase B', 'change');
  t('ganti ke Fase B -> 2 centang & saran 35 (ikut berubah karena belum diubah guru)', $$('#krkTingkatBox input').length === 2 && $('#krkMenitJp').value === '35');
  set('krkFase', 'Fase D', 'change');
  set('krkMenitJp', '38');           // guru mengubah sendiri
  set('krkFase', 'Fase E', 'change');
  t('menit yang sudah diubah guru TIDAK ditimpa saran', $('#krkMenitJp').value === '38');
  set('krkFase', 'Fase D', 'change');

  // pratinjau rombel mengikuti tingkat yang dicentang
  t('pratinjau rombel: 7A dan 8A (5A beda fase tidak ikut)', /7A/.test($('#krkRombelPreview').textContent) && /8A/.test($('#krkRombelPreview').textContent) && !/5A/.test($('#krkRombelPreview').textContent));
  const cb = $$('#krkTingkatBox input');
  cb[1].checked = false; cb[1].dispatchEvent(new w.Event('change', { bubbles: true }));
  t('hilangkan centang VIII -> pratinjau hanya 7A', /7A/.test($('#krkRombelPreview').textContent) && !/8A/.test($('#krkRombelPreview').textContent));

  // kode & hint
  set('krkNama', 'Matematika');
  t('kode dasar otomatis tanpa akhiran tingkat', $('#krkKode').value === 'MAT');
  t('hint kode akhir: MAT-VII, MAT-IX', /MAT-VII, MAT-IX/.test($('#krkKodeHint').textContent) && !/VIII/.test($('#krkKodeHint').textContent));

  // info waktu
  set('krkJpMinggu', '4'); set('krkJpPertemuan', '2');
  t('info waktu: 152 menit/minggu, 76 menit/pertemuan, 2 pertemuan', /152/.test($('#krkWaktuInfo').textContent) && /76/.test($('#krkWaktuInfo').textContent) && /Pertemuan per minggu: 2/.test($('#krkWaktuInfo').textContent));
  set('krkJpPertemuan', '3');
  t('JP tidak habis dibagi -> ada peringatan', /tidak habis dibagi/.test($('#krkWaktuInfo').textContent));
  set('krkJpPertemuan', '2');

  // kirim
  $('#formKurikuler').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await sleep();
  let p = (dipanggil.find(c => c[0] === 'saveKurikuler') || [])[1];
  t('payload: tingkatList = [VII, IX], id kosong', p && p.tingkatList.join() === 'VII,IX' && p.id === '');
  t('payload: kode dasar MAT, menit 38, JP/minggu 4, JP/pertemuan 2', p && p.kode === 'MAT' && p.menitPerJp === 38 && p.jpPerMinggu === 4 && p.jpPerPertemuan === 2);
  t('payload tidak lagi mengirim menitPerPertemuan', p && !('menitPerPertemuan' in p));

  // respons banyak baris -> toast jelas
  dipanggil.length = 0; w.TOASTS.length = 0;
  balasan = { items: [], masterMapel: [], dibuat: 2, dilewati: ['IX'] };
  $('#formKurikuler').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await sleep();
  t('toast: 2 baris dibuat + tingkat yang dilewati disebut', w.TOASTS.some(m => /2 baris dibuat/.test(m) && /IX/.test(m)));

  // tanpa centang -> ditolak di browser
  dipanggil.length = 0;
  $$('#krkTingkatBox input').forEach(c => { c.checked = false; });
  $('#formKurikuler').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await sleep();
  t('tidak ada centang -> tidak dikirim, ada pesan', !dipanggil.length && w.TOASTS.some(m => /minimal satu tingkat/.test(m)));

  // ===== MODE EDIT =====
  w.eval(`state.kurikulerItems = [{ id: 'K1', jenis: 'Intrakurikuler', fase: 'Fase D', tingkat: 'VIII', namaKurikuler: 'Matematika', kode: 'MAT-VIII',
    guruMapel: 'Budi', alokasiIntra: 144, alokasiKoku: 0, totalJP: 144, kktp: '75', menitPerJp: 40, jpPerMinggu: 4, jpPerPertemuan: 2 }]; openModalKurikuler('K1')`);
  t('mode edit: pilihan tunggal, bukan kotak centang', !!$('#krkTingkat') && !$('#krkTingkatBox'));
  t('mode edit: tingkat VIII terpilih & field terisi', $('#krkTingkat').value === 'VIII' && $('#krkJpPertemuan').value === '2' && $('#krkMenitJp').value === '40');
  t('mode edit: info waktu terisi (160 menit/minggu)', /160/.test($('#krkWaktuInfo').textContent));
  set('krkFase', 'Fase D', 'change');
  t('mode edit: ganti fase TIDAK menimpa menit per JP yang ada', $('#krkMenitJp').value === '40');
  dipanggil.length = 0; balasan = { items: [], masterMapel: [], dibuat: 1, dilewati: [] };
  set('krkTingkat', 'VIII', 'change');
  $('#formKurikuler').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await sleep();
  p = (dipanggil.find(c => c[0] === 'saveKurikuler') || [])[1];
  t('payload edit: id K1, tingkat VIII, tanpa tingkatList', p && p.id === 'K1' && p.tingkat === 'VIII' && p.tingkatList.length === 0);


  // ===== PESERTA MAPEL DI FORM =====
  w.eval("state.kurikulerItems = []; state.pesertaList = []; openModalKurikuler('')");
  set('krkFase', 'Fase D', 'change');
  t('form baru: peserta default Semua, cara penilaian default Per TP', $('#krkPesertaMode').value === 'Semua' && $('#krkCaraNilai').value === 'TP');
  t('mode Semua: pilihan agama dan catatan murid tertentu tersembunyi', $('#krkPesertaAgamaWrap').style.display === 'none' && $('#krkPesertaTertentuNote').style.display === 'none');
  set('krkNama', 'Pendidikan Agama Kristen dan Budi Pekerti');
  t('nama mapel agama Kristen -> peserta otomatis Murid beragama Kristen', $('#krkPesertaMode').value === 'Agama' && $('#krkPesertaAgama').value === 'Kristen' && $('#krkPesertaAgamaWrap').style.display !== 'none');
  set('krkNama', 'Pendidikan Agama Hindu dan Budi Pekerti');
  t('ganti nama ke agama lain -> ikut berubah (Hindu)', $('#krkPesertaAgama').value === 'Hindu');
  set('krkNama', 'Matematika');
  t('ganti ke mapel biasa -> kembali Semua', $('#krkPesertaMode').value === 'Semua' && $('#krkPesertaAgamaWrap').style.display === 'none');
  set('krkNama', 'Pendidikan Agama Katolik dan Budi Pekerti');
  set('krkPesertaMode', 'Tertentu', 'change');
  t('pilihan manual: catatan "Atur Peserta" tampil', $('#krkPesertaTertentuNote').style.display !== 'none' && $('#krkPesertaAgamaWrap').style.display === 'none');
  set('krkNama', 'Pendidikan Agama Islam dan Budi Pekerti');
  t('setelah diubah manual, nama mapel TIDAK lagi menimpa pilihan peserta', $('#krkPesertaMode').value === 'Tertentu');
  set('krkPesertaMode', 'Agama', 'change'); set('krkPesertaAgama', 'Islam', 'change');
  set('krkCaraNilai', 'NilaiAkhir', 'change');
  dipanggil.length = 0; balasan = { items: [], masterMapel: [], dibuat: 1, dilewati: [], pesertaList: [] };
  $('#formKurikuler').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await sleep();
  p = (dipanggil.find(c => c[0] === 'saveKurikuler') || [])[1];
  t('payload: peserta Agama Islam dan cara penilaian NilaiAkhir', p && p.pesertaMode === 'Agama' && p.pesertaAgama === 'Islam' && p.caraPenilaian === 'NilaiAkhir');

  // edit data lama (cara penilaian kosong) mengikuti Penugasan
  const lama = { id: 'K9', jenis: 'Intrakurikuler', fase: 'Fase D', tingkat: 'VII', namaKurikuler: 'IPA', kode: 'IPA-VII', menitPerJp: 40, jpPerMinggu: 4, jpPerPertemuan: 2, caraPenilaian: '', pesertaMode: 'Semua' };
  w.eval("state.dashboard.settings.Penugasan = 'Wali Kelas'");
  w.eval(`state.kurikulerItems = [${JSON.stringify(lama)}]; openModalKurikuler('K9')`);
  t('data lama + Penugasan Wali Kelas -> Nilai akhir saja', $('#krkCaraNilai').value === 'NilaiAkhir');
  w.eval("state.dashboard.settings.Penugasan = 'Guru Kelas'");
  w.eval(`openModalKurikuler('K9')`);
  t('data lama + Penugasan Guru Kelas -> Per TP', $('#krkCaraNilai').value === 'TP');
  w.eval(`state.kurikulerItems = [${JSON.stringify({ ...lama, caraPenilaian: 'NilaiAkhir', pesertaMode: 'Agama', pesertaAgama: 'Hindu' })}]; openModalKurikuler('K9')`);
  t('edit: nilai tersimpan ditampilkan apa adanya (Agama Hindu, Nilai akhir)', $('#krkPesertaMode').value === 'Agama' && $('#krkPesertaAgama').value === 'Hindu' && $('#krkCaraNilai').value === 'NilaiAkhir');
  set('krkNama', 'Matematika');
  t('edit: ganti nama TIDAK menebak ulang peserta', $('#krkPesertaMode').value === 'Agama');

  // ===== STATUS PENUGASAN PER MAPEL =====
  const profilPenugasan = v => w.eval(`state.dashboard.settings.Penugasan = ${JSON.stringify(v)}`);
  w.eval("state.kurikulerItems = []; openModalKurikuler('')");
  t('status penugasan: kolom tersedia dengan tiga pilihan (Guru Mata Pelajaran, Guru Kelas, Wali Kelas)', $$('#krkPeran option').map(o => o.value + '=' + o.textContent).join() === 'Guru Mapel=Guru Mata Pelajaran,Guru Kelas=Guru Kelas,Wali Kelas=Wali Kelas');
  t('status penugasan: nilai awal mapel baru = Penugasan Bawaan Profil (kosong -> Guru Kelas)', $('#krkPeran').value === 'Guru Kelas');
  profilPenugasan('Wali Kelas'); w.eval("openModalKurikuler('')");
  t('status penugasan: Profil Wali Kelas -> nilai awal Wali Kelas', $('#krkPeran').value === 'Wali Kelas');
  profilPenugasan('Guru Mapel'); w.eval("openModalKurikuler('')");
  t('status penugasan: Profil Guru Mata Pelajaran -> nilai awal Guru Mata Pelajaran', $('#krkPeran').value === 'Guru Mapel');
  set('krkFase', 'Fase D', 'change'); set('krkNama', 'Matematika'); set('krkPeran', 'Wali Kelas', 'change');
  dipanggil.length = 0; balasan = { items: [], masterMapel: [], dibuat: 1, dilewati: [], pesertaList: [] };
  $('#formKurikuler').dispatchEvent(new w.Event('submit', { cancelable: true })); await sleep();
  t('status penugasan: pilihan dikirim pada payload simpan (Wali Kelas)', ((dipanggil.find(c => c[0] === 'saveKurikuler') || [])[1] || {}).peranGuru === 'Wali Kelas');
  profilPenugasan('Guru Kelas');
  w.eval(`state.kurikulerItems = [{ id: 'KP', jenis: 'Intrakurikuler', fase: 'Fase D', tingkat: 'VII', namaKurikuler: 'IPA', kode: '', peranGuru: 'Guru Mapel', caraPenilaian: 'TP' }, { id: 'KL', jenis: 'Intrakurikuler', fase: 'Fase D', tingkat: 'VII', namaKurikuler: 'Lama', kode: '', peranGuru: '', caraPenilaian: 'TP' }]; openModalKurikuler('KP')`);
  t('status penugasan: edit mapel yang sudah punya status menampilkan statusnya (Guru Mapel) walau Profil Guru Kelas', $('#krkPeran').value === 'Guru Mapel');
  w.eval("openModalKurikuler('KL')");
  t('status penugasan: edit data lama (status kosong) menampilkan nilai dari Penugasan Bawaan (Guru Kelas)', $('#krkPeran').value === 'Guru Kelas');
  w.eval("state.kurikulerItems = []");

  // ===== DAFTAR: chip tingkat & kolom peserta =====
  const mk = (id, fase, tingkat, nama, extra = {}) => ({ id, jenis: 'Intrakurikuler', fase, tingkat, namaKurikuler: nama, kode: '', guruMapel: '', alokasiIntra: 0, alokasiKoku: 0, totalJP: 0, kktp: '', rombelTerkait: '', pesertaMode: 'Semua', pesertaAgama: '', caraPenilaian: '', ...extra });
  const items = [
    mk('a1', 'Fase F', 'XI', 'Pendidikan Agama Islam dan Budi Pekerti', { pesertaMode: 'Agama', pesertaAgama: 'Islam' }),
    mk('a2', 'Fase F', 'XII', 'Pendidikan Agama Islam dan Budi Pekerti', { pesertaMode: 'Agama', pesertaAgama: 'Islam' }),
    mk('a3', 'Fase F', 'XI', 'Pendidikan Agama Kristen dan Budi Pekerti', { pesertaMode: 'Agama', pesertaAgama: 'Kristen', caraPenilaian: 'NilaiAkhir' }),
    mk('a4', 'Fase F', 'XII', 'Pilihan Seni', { pesertaMode: 'Tertentu' }),
    mk('a5', 'Fase D', 'VII', 'Matematika'), mk('a6', 'Fase D', 'VIII', 'Matematika'), mk('a7', 'Fase D', 'IX', 'Matematika')];
  w.eval(`state.krkActiveTab = 'Intrakurikuler'; state.krkFilterFase = 'ALL'; state.krkFilterTingkat = 'ALL'; state.krkSearch = '';
          state.kurikulerItems = ${JSON.stringify(items)}; state.pesertaList = [{ kurikulerId: 'a4', kelasId: 'K1', muridId: 'M1' }, { kurikulerId: 'a4', kelasId: 'K1', muridId: 'M2' }];
          renderKurikulerWorkspace();`);
  const chipsTingkat = () => $$('.filter-pills')[1] ? Array.from($$('.filter-pills')[1].querySelectorAll('.pill-btn')).map(b => b.textContent.replace(/\s+/g, ' ').trim()) : [];
  const barisTabel = () => $$('tbody tr').length;
  t('semua fase: chip tingkat urut jenjang VII, VIII, IX, XI, XII dengan jumlah', chipsTingkat().join('|') === 'Semua Tingkat 7|VII 1|VIII 1|IX 1|XI 2|XII 2');
  t('tanpa filter: 7 baris', barisTabel() === 7);
  w.eval("setKrkFilterFase('Fase F')");
  t('pilih Fase F: chip tingkat hanya XI dan XII', chipsTingkat().join('|') === 'Semua Tingkat 4|XI 2|XII 2');
  w.eval("setKrkFilterTingkat('XI')");
  t('filter XI: 2 baris dan kolom tingkat keduanya XI (tidak ada XII)', barisTabel() === 2 && Array.from($$('tbody tr')).every(tr => tr.children[2].textContent.trim() === 'XI'));
  t('filter XI: chip XI aktif', $$('.filter-pills')[1].querySelector('.pill-btn.active').textContent.indexOf('XI') !== -1 && $$('.filter-pills')[1].querySelector('.pill-btn.active').textContent.indexOf('XII') === -1);
  set('inputSearchKrk', 'kristen', 'input');
  t('filter XI + cari "kristen": 1 baris', barisTabel() === 1);
  w.eval("state.krkSearch = ''; setKrkFilterFase('Fase D')");
  t('ganti fase mereset filter tingkat ke Semua', chipsTingkat()[0].indexOf('Semua Tingkat') === 0 && barisTabel() === 3);
  w.eval("setKrkFilterTingkat('VIII'); switchKrkTab('Kokurikuler'); switchKrkTab('Intrakurikuler')");
  t('pindah tab mereset filter tingkat', barisTabel() === 7);
  w.eval("setKrkFilterTingkat('XII'); setKrkFilterFase('Fase D')");
  t('filter tingkat yang tak ada di fase baru tidak membuat tabel kosong', barisTabel() === 3);
  w.eval("switchKrkTab('Ekstrakurikuler')");
  t('tab Ekstrakurikuler tidak punya chip tingkat', $$('.filter-pills').length === 0);

  // kolom peserta
  w.eval("switchKrkTab('Intrakurikuler'); setKrkFilterFase('Fase F')");
  const sel = Array.from($$('tbody tr')).map(tr => tr.children[tr.children.length - 2].textContent.replace(/\s+/g, ' ').trim());
  t('kolom peserta: Murid Islam (x2), Murid Kristen + Nilai akhir saja, 2 murid terpilih + tombol Atur',
    sel[0].indexOf('Murid Islam') === 0 && sel[1].indexOf('Murid Islam') === 0 && /Murid Kristen.*Nilai akhir saja/.test(sel[2]) && /2 murid terpilih.*Atur Peserta/.test(sel[3]));
  w.eval("setKrkFilterFase('Fase D')");
  t('mapel biasa: kolom peserta "Semua murid"', /Semua murid/.test($('tbody tr').children[$('tbody tr').children.length - 2].textContent));
  w.eval("state.pesertaList = []; setKrkFilterFase('Fase F')");
  t('mode Tertentu tanpa peserta -> badge "Belum dipilih" bertanda kosong', !!$('.peserta-badge.kosong') && /Belum dipilih/.test($('.peserta-badge.kosong').textContent));

  // ===== ATUR PESERTA =====
  balasanPer.getKalonPesertaMapel = { item: { id: 'a4', nama: 'Pilihan Seni', fase: 'Fase F', tingkat: 'XII', pesertaMode: 'Tertentu' },
    kelas: [{ id: 'KA', namaKelas: 'XII.A', tahunAjaran: '2026/2027', murid: [{ id: 'M1', nama: 'Budi', agama: 'Islam', dipilih: true }, { id: 'M2', nama: 'Agus', agama: '', dipilih: false }] },
            { id: 'KB', namaKelas: 'XII.B', tahunAjaran: '2026/2027', murid: [] }] };
  dipanggil.length = 0;
  w.eval("openModalPeserta('a4')");
  await sleep();
  t('Atur Peserta: judul memuat nama mapel, 2 kelas tampil', /Pilihan Seni/.test($('#modalPesertaTitle').textContent) && $$('.psr-kelas').length === 2);
  t('Atur Peserta: murid tersimpan tercentang, lainnya tidak; agama kosong diberi catatan', $$('.psr-murid input')[0].checked === true && $$('.psr-murid input')[1].checked === false && /agama belum diisi/.test($('.psr-kelas').textContent));
  t('Atur Peserta: kelas kosong menampilkan keterangan', /Belum ada murid aktif/.test($$('.psr-kelas')[1].textContent));
  w.eval('pesertaPilihSemua(0, true)');
  t('Pilih semua mencentang semua murid kelas itu', $$('.psr-kelas')[0].querySelectorAll('input:checked').length === 2);
  w.eval('pesertaCentang(0, 0, false)');
  balasanPer.savePesertaMapel = { pesertaList: [{ kurikulerId: 'a4', kelasId: 'KA', muridId: 'M2' }] };
  w.eval('simpanPeserta()');
  await sleep();
  const sp = dipanggil.find(c => c[0] === 'savePesertaMapel');
  t('simpan: kirim id mapel dan daftar per kelas (hanya yang dicentang)', sp && sp[1] === 'a4' && JSON.stringify(sp[2]) === JSON.stringify([{ kelasId: 'KA', muridIds: ['M2'] }, { kelasId: 'KB', muridIds: [] }]));
  t('simpan: state peserta diperbarui dan daftar digambar ulang (1 murid terpilih)', w.eval('state.pesertaList.length') === 1 && /1 murid terpilih/.test($('tbody').textContent));
  balasanPer.getKalonPesertaMapel = { item: { id: 'a4', nama: 'Pilihan Seni' }, kelas: [] };
  w.eval("openModalPeserta('a4')"); await sleep();
  t('mapel tanpa rombel tertaut: pesan arahan ke Data Rombel', /Data Rombel/.test($('#pesertaBody').textContent));

  console.log(gagal === 0 ? `SEMUA LULUS (${ok} pemeriksaan)` : `${gagal} GAGAL, ${ok} lulus`);
  process.exit(gagal ? 1 : 0);
})().catch(e => { console.log('ERROR UJI:', e); process.exit(2); });
