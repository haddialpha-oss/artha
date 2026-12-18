// Uji tampilan Program Tahunan (Prota) dan Program Semester (Promes) di browser tiruan, dengan backend asli di sheet tiruan.
const { JSDOM } = require('jsdom');
const fs = require('fs'), path = require('path');
const H = require('./helpers/program-backend.js');
const J = path.join(__dirname, '..', 'src', 'html', 'js') + '/';
const strip = f => fs.readFileSync(J + f, 'utf8').replace('<script>', '').replace('</script>', '');
let ok = 0, gagal = 0;
const t = (n, c) => { c ? ok++ : (gagal++, console.log('GAGAL:', n)); };

const { api, SH } = H.buat();
H.isiPAI(api);
// mapel kedua untuk uji keamanan & peringatan: TP berisi HTML, satu TP tanpa kelas, satu TP tanpa No Urut
api.saveElemenCP('Matematika', 'Fase D', [{ elemen: 'Bilangan <b>x</b>', cp: 'cp' }]);
api.saveAnalisisCP('Matematika', 'Fase D', [{ noEl: 1, elemen: 'Bilangan <b>x</b>', cp: 'cp', tpList: [H.tp('TP <img src=x onerror=alert(1)> aman', 1, 'VII'), H.tp('TP tanpa kelas', 2, ''), H.tp('TP tanpa nomor', '', 'VII')] }]);
// mapel ketiga: ada elemen, belum ada TP
api.saveElemenCP('IPA', 'Fase D', [{ elemen: 'Zat', cp: 'cp' }]);

const calls = [];
const server = {
  daftar: [{ mapel: H.MAPEL, fase: 'Fase F', tingkat: ['XI', 'XII'], peran: { XI: 'Guru Kelas', XII: 'Guru Mapel' }, kelas: { XI: ['XI.A'], XII: ['XII.C'] } }, { mapel: 'Matematika', fase: 'Fase D', tingkat: ['VII'] }, { mapel: 'IPA', fase: 'Fase D', tingkat: ['VII'] }, { mapel: 'Kosong', fase: 'Fase D', tingkat: [] }],
  getDaftarMapelPerencanaan: () => server.daftar,
  getProtaData: (m, f) => H.clone(api.getProtaData(m, f)),
  saveProta: (m, f, rows) => { calls.push(['saveProta', m, f, rows]); return H.clone(api.saveProta(m, f, rows)); },
  getPromesData: (m, f, tk, sem) => { calls.push(['getPromesData', m, f, tk, sem]); return H.clone(api.getPromesData(m, f, tk, sem)); },
  savePromes: (m, f, tk, sem, rows) => { calls.push(['savePromes', m, f, tk, sem, rows]); return H.clone(api.savePromes(m, f, tk, sem, rows)); }
};
const dom = new JSDOM('<!DOCTYPE html><body><div id="main"></div></body>', { runScripts: 'dangerously', pretendToBeVisual: true });
const w = dom.window;
w.google = { script: { get run() { const h = {}; const o = new Proxy({}, { get: (_, n) => {
  if (n === 'withSuccessHandler') return f => { h.ok = f; return o; };
  if (n === 'withFailureHandler') return f => { h.err = f; return o; };
  return (...a) => { setTimeout(() => { try { const r = server[n](...a); h.ok && h.ok(r); } catch (e) { h.err && h.err(e); } }, 0); };
} }); return o; } } };
const pasang = kode => { const s = w.document.createElement('script'); s.textContent = kode; w.document.body.appendChild(s); };
pasang(`
  var state = { currentMenu: 'prota', dashboard: { settings: { NamaSekolah: 'SLBN 1', NamaGuru: 'Wisnu', NIP: '1988', NamaKepsek: 'Siti', NIPKepsek: '1967', TahunAjaranAktif: '2026/2027', TempatTTD: 'Lubuk Basung', TanggalTTD: '2026-12-19', TtdGuruUrl: '' } } };
  var TINGKAT_BY_FASE = {};
  function esc(v) { return v == null ? '' : String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function svg() { return ''; } var TOASTS = []; function toast(m) { TOASTS.push(m); } function selectMenu(id) { MENU.push(id); } var MENU = [];
  var ALERTS = []; function angulaAlert(m, ty, ti) { ALERTS.push([m, ty, ti]); return Promise.resolve(true); }
  var KONFIRMASI = true; function angulaConfirm() { return Promise.resolve(KONFIRMASI); }
`);
['elemen-cp.html', 'peran-rombel.html', 'ttd-dokumen.html', 'atp.html', 'prota.html', 'promes.html'].forEach(f => pasang(strip(f)));
const E = k => w.eval(k);
const $ = s => w.document.querySelector(s), $$ = s => Array.from(w.document.querySelectorAll(s));
const sleep = () => new Promise(r => setTimeout(r, 25));
const ubah = (el, v, ev = 'input') => { el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); };
const pilih = async (kunci) => { const s = $('#cpPilih'); s.value = kunci; s.dispatchEvent(new w.Event('change')); await sleep(); };
const PAI = H.MAPEL + '|Fase F';
const teks = el => el.textContent.replace(/\s+/g, ' ').trim();

(async () => {
  /* ================= PROGRAM TAHUNAN ================= */
  w.eval("state.currentMenu = 'prota'; renderProta()"); await sleep(); await pilih(PAI);
  const docs = () => $$('.pg-doc');
  t('Prota: dua dokumen (kelas XI dan XII), judul PROGRAM TAHUNAN, tombol Cetak dan Simpan tampil', docs().length === 2 && docs().every(d => /PROGRAM TAHUNAN/.test(d.querySelector('h2').textContent)) && $('#pgBtnCetak').style.display === '' && $('#pgBtnSimpan').style.display === '');
  t('Prota: identitas dari Profil dan Kelas / Tingkat per dokumen', /Kelas \/ Tingkat\s*XI/.test(teks(docs()[0].querySelector('.atp-meta'))) && /Kelas \/ Tingkat\s*XII/.test(teks(docs()[1].querySelector('.atp-meta'))) && /SLBN 1/.test(teks(docs()[0].querySelector('.atp-meta'))) && /Fase F/.test(teks(docs()[0].querySelector('.atp-meta'))));
  const atpXI = ['1) 2.1 Memahami perilaku menjaga keselamatan diri sebagai rasa syukur kepada Allah Swt.', "3) 1.3 Memahami nilai-nilai kandungan Al-Qur'an tentang hidup mandiri.", '4) 1.4 Memahami nilai-nilai kandungan hadits tentang hidup mandiri.',
    "5) 1.1 Memahami nilai-nilai kandungan Al-Qur'an tentang etos kerja.", '6) 1.2 Memahami nilai-nilai kandungan hadits tentang etos kerja.', '7) 3.2 Memahami etika bermasyarakat sesuai dengan ketentuan agama.', '8) 3.3 Memahami perilaku berkomunikasi secara digital sesuai dengan ketentuan agama.'];
  const atpXII = ['2) 2.2 Memahami perilaku menjaga keselamatan lingkungan sebagai rasa syukur kepada Allah Swt.', '9) 3.1 Memahami perilaku menjaga diri dari penyakit sosial sesuai dengan ketentuan agama.', '10) 4.4 Memahami ketentuan salat jamak qasar sesuai dengan ajaran agama.',
    '11) 4.3 Memahami ketentuan salat idain sesuai dengan ajaran agama.', '12) 4.2 Memahami ketentuan penyembelihan hewan kurban sesuai dengan ajaran agama.', '13) 4.1 Memahami ketentuan pernikahan sesuai dengan ajaran agama.', '14) 5.1 Memahami keteladanan peran tokoh ulama dalam penyebaran agama Islam di Indonesia.'];
  const barisDoc = d => Array.from(d.querySelectorAll('tbody tr:not(.pg-total)'));
  t('Prota XI: 7 butir ATP berurutan menurut No Urut dengan format "No) kode teks"', barisDoc(docs()[0]).map(tr => teks(tr.children[2])).join('|') === atpXI.join('|'));
  t('Prota XII: 7 butir ATP berurutan menurut No Urut', barisDoc(docs()[1]).map(tr => teks(tr.children[2])).join('|') === atpXII.join('|'));
  t('Prota: nomor urut baris 1..7 per dokumen; kolom kelas terisi', barisDoc(docs()[1]).map(tr => tr.children[0].textContent).join() === '1,2,3,4,5,6,7' && barisDoc(docs()[0]).every(tr => tr.children[3].textContent === 'XI'));
  // status penugasan di tanda tangan, per tingkat
  const ttdTeks = d => Array.from(d.querySelectorAll('.atp-ttd-box')[1].children).map(c => c.innerHTML.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').trim()).join('\n').split('\n').filter(x => x.trim());
  t('Prota XI (status Guru Kelas, rombel XI.A): "Guru Kelas XI.A" tanpa nama mapel', ttdTeks(docs()[0])[1] === 'Guru Kelas XI.A' && !/Pendidikan Agama/.test(ttdTeks(docs()[0]).join(' ')));
  t('Prota XII (status Guru Mapel): "Guru Mata Pelajaran" lalu nama mapel, tanpa akhiran FASE F', ttdTeks(docs()[1])[1] === 'Guru Mata Pelajaran' && ttdTeks(docs()[1])[2] === H.MAPEL && !/FASE/.test(ttdTeks(docs()[1]).join(' ')));
  const total = i => teks(docs()[i].querySelector('tr.pg-total'));
  t('Prota: total awal XI = "Ganjil: 0 / 20, Genap: 0 / 16", tersedia 36 minggu', /Ganjil: 0 \/ 20/.test(total(0)) && /Genap: 0 \/ 16/.test(total(0)) && /Tersedia 36 minggu/.test(total(0)));
  t('Prota: total awal XII = 20 dan 12, tersedia 32 minggu (kelas akhir)', /Ganjil: 0 \/ 20/.test(total(1)) && /Genap: 0 \/ 12/.test(total(1)) && /Tersedia 32 minggu/.test(total(1)));

  // isi: Kelas XI semua butir
  const sel = (d, i) => barisDoc(d)[i].querySelector('select'), mg = (d, i) => barisDoc(d)[i].querySelector('input[type=number]'), ket = (d, i) => barisDoc(d)[i].querySelector('input[type=text]');
  ubah(sel(docs()[0], 0), 'GANJIL', 'change'); ubah(mg(docs()[0], 0), '20');
  t('Prota: memilih semester Ganjil mewarnai pilihan, mengetik 20 minggu memperbarui total langsung', sel(docs()[0], 0).className.indexOf('pg-ganjil') !== -1 && /Ganjil: 20 \/ 20/.test(total(0)) && /Sisa 16 minggu/.test(total(0)) && E('cpState.dirty') === true);
  ubah(sel(docs()[0], 1), 'GENAP', 'change'); ubah(mg(docs()[0], 1), '16');
  t('Prota: total 20 + 16 = 36 sama dengan alokasi -> "Sesuai alokasi" berwarna hijau', /Sesuai alokasi/.test(total(0)) && docs()[0].querySelector('tr.pg-total td:nth-child(3)').getAttribute('style').indexOf('#15803d') !== -1 && sel(docs()[0], 1).className.indexOf('pg-genap') !== -1);
  ubah(mg(docs()[0], 0), '21');
  t('Prota: Ganjil 21 > 20 tersedia -> "Melebihi alokasi" berwarna merah', /Melebihi alokasi/.test(total(0)) && docs()[0].querySelector('tr.pg-total td:nth-child(3)').getAttribute('style').indexOf('var(--danger)') !== -1);
  ubah(mg(docs()[0], 0), '20');
  ubah(sel(docs()[0], 2), 'GANJIL', 'change'); ubah(mg(docs()[0], 2), '2');
  t('Prota: butir tanpa semester tidak dihitung ke Ganjil/Genap tetapi tetap ke total (minggu terisi sebelum semester dipilih)', (() => { ubah(sel(docs()[0], 2), '', 'change'); return /Ganjil: 20 \/ 20/.test(total(0)) && /Genap: 16/.test(total(0)); })());
  ubah(ket(docs()[0], 0), 'Awal semester');
  t('Prota: dokumen XII tidak terpengaruh isian XI', /Ganjil: 0 \/ 20/.test(total(1)));

  // filter tingkat
  const f = $('#pgFilter'); ubah(f, 'XII', 'change');
  t('Prota: filter "Kelas XII" menampilkan satu dokumen saja', docs().length === 1 && /Kelas \/ Tingkat\s*XII/.test(teks(docs()[0].querySelector('.atp-meta'))));
  ubah($('#pgFilter'), 'XI', 'change');
  t('Prota: isian XI yang belum disimpan tetap ada setelah filter diganti (state tetap, bukan DOM)', sel(docs()[0], 0).value === 'GANJIL' && mg(docs()[0], 0).value === '20' && ket(docs()[0], 0).value === 'Awal semester');

  // simpan: kirim SEMUA baris (XI dan XII) walau filter XI
  calls.length = 0; w.TOASTS.length = 0;
  E('pgSimpan()'); await sleep();
  const sv = calls.find(c => c[0] === 'saveProta');
  t('Prota: simpan mengirim 14 baris (XI dan XII) walau filter hanya XI; mapel dan fase benar', sv && sv[3].length === 14 && sv[1] === H.MAPEL && sv[2] === 'Fase F' && sv[3].filter(r => r.tingkat === 'XII').length === 7);
  t('Prota: baris terisi terkirim (semester, minggu, keterangan) dan teks TP asli', (r => r && r.semester === 'GANJIL' && String(r.jumlahMinggu) === '20' && r.keterangan === 'Awal semester')(sv[3].find(r => r.tp === 'Memahami perilaku menjaga keselamatan diri sebagai rasa syukur kepada Allah Swt.')));
  t('Prota: setelah simpan dirty=false, toast "tersimpan (3 baris)", tombol aktif lagi', E('cpState.dirty') === false && w.TOASTS.some(x => /tersimpan \(3 baris\)/.test(x)) && $('#pgBtnSimpan').disabled === false);
  t('Prota: backend menyimpan 3 baris terisi di sheet (Ganjil 20, Genap 16, dan butir ke-3 yang hanya berisi 2 minggu tanpa semester); 11 baris kosong tidak disimpan', SH.ProgramTahunan.rows.length === 3 && SH.ProgramTahunan.rows.filter(x => x[5] === '').length === 1);
  // muat ulang -> nilai kembali (pencocokan menurut teks TP)
  w.eval("renderProta()"); await sleep(); await pilih(PAI);
  t('Prota: setelah dimuat ulang, isian kembali pada butir yang benar (semester Ganjil 20 minggu, "Awal semester"; butir ke-2 Genap 16)', sel(docs()[0], 0).value === 'GANJIL' && mg(docs()[0], 0).value === '20' && ket(docs()[0], 0).value === 'Awal semester' && sel(docs()[0], 1).value === 'GENAP' && mg(docs()[0], 1).value === '16' && sel(docs()[0], 3).value === '');

  // kesalahan dari server
  ubah(mg(docs()[0], 3), '1.5'); ubah(sel(docs()[0], 3), 'GANJIL', 'change');
  w.ALERTS.length = 0; E('pgSimpan()'); await sleep();
  t('Prota: jumlah minggu desimal ditolak server -> peringatan jelas, tombol aktif lagi, perubahan tidak hilang', w.ALERTS.length === 1 && /bilangan bulat/.test(w.ALERTS[0][0]) && $('#pgBtnSimpan').disabled === false && E('cpState.dirty') === true && mg(docs()[0], 3).value === '1.5');
  ubah(mg(docs()[0], 3), '3');

  // guard pindah halaman
  E('KONFIRMASI = false');
  t('Prota: ada perubahan belum disimpan + pilih "batal" -> tidak boleh pindah', (await E('cpBolehTinggalkan_()')) === false);
  E('KONFIRMASI = true');

  // kunci frontend = kunci backend
  const pasangan = [['XI', 'Memahami  A.'], ['xi ', ' memahami a.'], ['XII', 'TP Ü'], [' VII', '']];
  t('kunci pencocokan frontend (pgKunci_) identik dengan backend (programKunciTP_) untuk huruf besar/spasi', pasangan.every(([a, b]) => E(`pgKunci_(${JSON.stringify(a)}, ${JSON.stringify(b)})`) === api.programKunciTP_(a, b)));

  // keamanan & peringatan
  w.eval("renderProta()"); await sleep(); await pilih('Matematika|Fase D');
  t('Prota: TP berisi HTML ditampilkan sebagai teks (tidak jadi elemen <img>)', $$('.pg-tbl img, .pg-tbl script').length === 0 && /TP <img src=x onerror=alert\(1\)> aman/.test(teks($('.pg-tbl'))));
  t('Prota: peringatan untuk TP tanpa kelas dan TP tanpa No Urut (masing-masing 1)', /1 TP belum diberi Kelas/.test($('#cpKerja').textContent) && /1 TP belum diberi No Urut/.test($('#cpKerja').textContent) && $$('#cpKerja .card.no-print').length === 2);
  t('Prota: hanya TP berkelas dan bernomor yang menjadi baris (1 baris, kelas VII)', $$('.pg-tbl tbody tr:not(.pg-total)').length === 1);
  w.eval("renderProta()"); await sleep(); await pilih('IPA|Fase D');
  t('Prota: ada elemen tetapi belum ada TP -> arahan ke Analisis, tombol Cetak/Simpan tersembunyi', /Belum ada Tujuan Pembelajaran/.test($('#cpKerja').textContent) && $('#pgBtnSimpan').style.display === 'none' && $('#pgBtnCetak').style.display === 'none');
  w.eval("renderProta()"); await sleep(); await pilih('Kosong|Fase D');
  t('Prota: mapel tanpa elemen -> arahan ke Elemen & CP', /Belum ada Elemen/.test($('#cpKerja').textContent));

  /* ================= PROGRAM SEMESTER ================= */
  // siapkan Prota: XI 5 Ganjil @3 + 2 Genap @2 ; XII 2 Ganjil @1 + 5 Genap @2 (lewat backend)
  const p0 = api.getProtaData(H.MAPEL, 'Fase F');
  api.saveProta(H.MAPEL, 'Fase F', p0.doc.atpList.map(x => {
    const i = p0.doc.atpList.filter(y => y.tingkat === x.tingkat).indexOf(x);
    return x.tingkat === 'XI' ? { tingkat: 'XI', tp: x.tp, semester: i < 5 ? 'GANJIL' : 'GENAP', jumlahMinggu: i < 5 ? 3 : 2 } : { tingkat: 'XII', tp: x.tp, semester: i < 2 ? 'GANJIL' : 'GENAP', jumlahMinggu: i < 2 ? 1 : 2 };
  }));
  w.eval("state.currentMenu = 'promes'; renderPromes()"); await sleep(); await pilih(PAI);
  const pr = () => $$('.pm-tbl tbody tr');
  t('Promes: judul PROGRAM SEMESTER, kelas XI dan semester GANJIL terpilih awal, 5 butir', /PROGRAM SEMESTER/.test($('.atp-head h2').textContent) && $('#pmTingkat').value === 'XI' && $('#pmSemester').value === 'GANJIL' && pr().length === 5);
  t('Promes: judul bulan Ganjil = Juli sampai Desember, 30 kolom minggu bernomor 1-5', $$('.pm-bulan').map(x => x.textContent).join() === 'JULI,AGUSTUS,SEPTEMBER,OKTOBER,NOVEMBER,DESEMBER' && $$('th.pm-mg').length === 30);
  t('Promes: tiap baris 30 kotak centang; <colgroup> menetapkan lebar kolom (ATP tidak dibagi rata dengan kolom minggu)', pr().every(tr => tr.querySelectorAll('input[type=checkbox]').length === 30) && $$('.pm-tbl colgroup col').length === 7 + 30 + 1 && !!$('.pm-tbl col.pm-c-atp') && $$('.pm-tbl col.pm-c-wk').length === 30);
  t('Promes: butir mengikuti No Urut dan semester Ganjil dari Prota (1,3,4,5,6); membawa jumlah minggu Prota (3)', pr().map(tr => tr.querySelector('.pm-atp b').textContent).join() === '1),3),4),5),6)' && pr().every(tr => tr.children[5].textContent === '3'));
  t('Promes: ringkasan "tersedia 20, dialokasikan di Prota 15, dicentang 0"', /tersedia[^:]*: 20/.test($('#pmRingkas').textContent) && /Prota: 15/.test($('#pmRingkas').textContent) && /Dicentang di sini: 0/.test($('#pmRingkas').textContent));
  t('Promes: butir XI yang di Prota bersemester Genap (2) tidak tampil di Ganjil; tanpa peringatan semester', !/belum diberi semester/.test($('#cpKerja').textContent));
  t('Promes XI: tanda tangan "Guru Kelas XI.A" (status per tingkat, dari Data Kurikuler)', ttdTeks($('.pg-doc'))[1] === 'Guru Kelas XI.A');

  const cb = (r, k) => pr()[r].querySelectorAll('input[type=checkbox]')[k];
  const klik = (el, v) => { el.checked = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const ketTeks = r => teks(pr()[r].querySelector('.pm-ket'));
  t('Promes: tanpa centang -> "Kurang 3"', ketTeks(0) === 'Kurang 3');
  klik(cb(0, 0), true); klik(cb(0, 1), true);
  t('Promes: 2 centang dari 3 minggu -> "Kurang 1", hitungan baris 2', ketTeks(0) === 'Kurang 1' && pr()[0].querySelector('.pm-cnt').textContent === '2');
  klik(cb(0, 2), true);
  t('Promes: 3 centang = 3 minggu -> "Sesuai"; sel berwarna semester Ganjil; dirty', ketTeks(0) === 'Sesuai' && cb(0, 2).parentElement.className.indexOf('on-ganjil') !== -1 && E('cpState.dirty') === true);
  klik(cb(0, 3), true);
  t('Promes: 4 centang -> "Lebih 1"; ringkasan "Dicentang di sini: 4" ikut berubah langsung', ketTeks(0) === 'Lebih 1' && /Dicentang di sini: 4/.test($('#pmRingkas').textContent));
  klik(cb(0, 3), false); klik(cb(1, 5), true); klik(cb(1, 6), true); klik(cb(1, 7), true);
  t('Promes: membatalkan centang mengembalikan hitungan dan warna; baris lain independen', ketTeks(0) === 'Sesuai' && !cb(0, 3).parentElement.classList.contains('on') && ketTeks(1) === 'Sesuai');

  calls.length = 0; w.TOASTS.length = 0;
  E('pmSimpan()'); await sleep();
  const sp = calls.find(c => c[0] === 'savePromes');
  t('Promes: simpan mengirim mapel, fase, kelas XI, semester GANJIL, 5 baris masing-masing 30 kolom', sp && sp[1] === H.MAPEL && sp[2] === 'Fase F' && sp[3] === 'XI' && sp[4] === 'GANJIL' && sp[5].length === 5 && sp[5].every(r => r.minggu.length === 30));
  t('Promes: centang baris 1 = minggu 1-3; baris 2 = minggu 6-8 (indeks 0-2 dan 5-7)', sp[5][0].minggu.map((v, i) => v ? i : -1).filter(i => i >= 0).join() === '0,1,2' && sp[5][1].minggu.map((v, i) => v ? i : -1).filter(i => i >= 0).join() === '5,6,7');
  t('Promes: setelah simpan dirty=false dan toast; hanya 2 baris bercentang tersimpan di sheet', E('cpState.dirty') === false && w.TOASTS.some(x => /Program Semester tersimpan/.test(x)) && SH.ProgramSemester.rows.length === 2);

  // ganti semester / kelas
  calls.length = 0;
  ubah($('#pmSemester'), 'GENAP', 'change'); await sleep();
  t('Promes: ganti ke GENAP memuat data baru; bulan Januari-Juni; 2 butir; sel centang berwarna Genap setelah dicentang', calls.some(c => c[0] === 'getPromesData' && c[4] === 'GENAP') && $$('.pm-bulan').map(x => x.textContent).join() === 'JANUARI,FEBRUARI,MARET,APRIL,MEI,JUNI' && pr().length === 2 && (klik(cb(0, 0), true), cb(0, 0).parentElement.className.indexOf('on-genap') !== -1));
  klik(cb(0, 0), false); E('cpState.dirty = false');
  ubah($('#pmTingkat'), 'XII', 'change'); await sleep();
  t('Promes: ganti ke kelas XII (Genap): 5 butir XII; ringkasan memakai alokasi XII (genap 12)', pr().length === 5 && /tersedia[^:]*: 12/.test($('#pmRingkas').textContent));
  t('Promes XII: tanda tangan berubah mengikuti status tingkat XII ("Guru Mata Pelajaran" + mapel)', ttdTeks($('.pg-doc'))[1] === 'Guru Mata Pelajaran' && ttdTeks($('.pg-doc'))[2] === H.MAPEL);
  ubah($('#pmSemester'), 'GANJIL', 'change'); await sleep(); ubah($('#pmTingkat'), 'XI', 'change'); await sleep();
  t('Promes: kembali ke XI Ganjil, centang yang tadi disimpan muncul lagi (butir 1: 3 centang; butir 2: 3 centang)', pr().length === 5 && pr()[0].querySelectorAll('input:checked').length === 3 && pr()[1].querySelectorAll('input:checked').length === 3 && ketTeks(0) === 'Sesuai');

  // data centang lama yang rusak (bilangan hasil konversi Sheets) dilaporkan, tidak ditampilkan di tempat yang salah
  const tpRusak = api.getPromesData(H.MAPEL, 'Fase F', 'XI', 'GANJIL').rows[4].tp;
  SH.ProgramSemester.rows.push(['PSM-lama', H.MAPEL, 'Fase F', 'XI', 'GANJIL', tpRusak, 1.11e24, 'x']);
  E('pmMuat_()'); await sleep();
  t('Promes: baris centang lama yang rusak -> peringatan "1 baris centang ... dikosongkan", butirnya tampil tanpa centang', /1 baris centang yang tersimpan sebelum perbaikan penyimpanan tidak dapat dibaca/.test($('#cpKerja').textContent) && pr()[4].querySelectorAll('input:checked').length === 0);
  klik(cb(4, 9), true);
  E('pmSimpan()'); await sleep();
  t('Promes: setelah disimpan ulang peringatan hilang dan centang baru tersimpan di minggu 10', !/sebelum perbaikan penyimpanan/.test($('#cpKerja').textContent) && cb(4, 9).checked === true && pr()[4].querySelectorAll('input:checked').length === 1);

  // guard saat dirty
  klik(cb(2, 0), true);
  E('KONFIRMASI = false'); calls.length = 0;
  ubah($('#pmSemester'), 'GENAP', 'change'); await sleep();
  t('Promes: ada centang belum disimpan + batal ganti semester -> tetap GANJIL, tidak memuat ulang', $('#pmSemester').value === 'GANJIL' && !calls.some(c => c[0] === 'getPromesData'));
  E('KONFIRMASI = true'); klik(cb(2, 0), false); E('cpState.dirty = false');

  // Prota melebihi minggu tersedia
  api.saveProta(H.MAPEL, 'Fase F', p0.doc.atpList.filter(x => x.tingkat === 'XI').map((x, i) => ({ tingkat: 'XI', tp: x.tp, semester: 'GANJIL', jumlahMinggu: 5 })));
  ubah($('#pmTingkat'), 'XI', 'change'); await sleep(); E('pmMuat_()'); await sleep();
  t('Promes: Prota XI Ganjil 7 x 5 = 35 > 20 -> peringatan "Prota melebihi minggu tersedia"', /Prota melebihi minggu tersedia/.test($('#pmRingkas').textContent) && pr().length === 7);
  // butir belum diberi semester
  api.saveProta(H.MAPEL, 'Fase F', p0.doc.atpList.filter(x => x.tingkat === 'XI').map((x, i) => ({ tingkat: 'XI', tp: x.tp, semester: i === 0 ? '' : 'GANJIL', jumlahMinggu: 1 })));
  E('pmMuat_()'); await sleep();
  t('Promes: 1 butir XI tanpa semester -> keterangan dengan tautan ke Program Tahunan; 6 butir tampil', /1 butir ATP kelas XI belum diberi semester/.test($('#cpKerja').textContent) && pr().length === 6);
  // Prota kosong total
  SH.ProgramTahunan.rows.length = 0;
  E('pmMuat_()'); await sleep();
  t('Promes: belum ada semester di Prota sama sekali -> pesan kosong dengan tombol ke Program Tahunan; Simpan/Cetak tersembunyi', /Tidak ada butir ATP kelas XI yang diberi semester GANJIL/.test($('#cpKerja').textContent) && $('#pmBtnSimpan').style.display === 'none' && $('#pmBtnCetak').style.display === 'none');
  t('Promes: tombol "Buka Program Tahunan" mengarah ke menu prota', (() => { const b = $$('#cpKerja button').find(x => /Program Tahunan/.test(x.textContent)); b.click(); return E('MENU').indexOf('prota') !== -1; })());
  // mapel tanpa ATP
  w.eval("renderPromes()"); await sleep(); await pilih('IPA|Fase D');
  t('Promes: mapel tanpa ATP berkelas -> pesan arahan ke Analisis (tidak error)', /Belum ada ATP berkelas/.test($('#cpKerja').textContent));

  /* ================= CETAK ================= */
  const cetak = menu => { w.eval(`state.currentMenu = '${menu}'`); w.dispatchEvent(new w.Event('beforeprint')); return (w.document.getElementById('pgPageStyle') || {}).textContent || ''; };
  t('cetak Prota dan Promes: A4 landscape', /A4 landscape/.test(cetak('prota')) && /A4 landscape/.test(cetak('promes')));
  w.dispatchEvent(new w.Event('afterprint'));
  t('selesai cetak: gaya dibersihkan; menu lain tidak terpengaruh', !w.document.getElementById('pgPageStyle') && (cetak('rapor-nilai'), !w.document.getElementById('pgPageStyle')));

  console.log(gagal === 0 ? `SEMUA LULUS (${ok} pemeriksaan)` : `${gagal} GAGAL, ${ok} lulus`);
  process.exit(gagal ? 1 : 0);
})().catch(e => { console.log('ERROR UJI:', e); process.exit(2); });
