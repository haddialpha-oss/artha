// Uji ATP (3.3): penyusun dokumen (backend) dan halaman Info Tabel / Info Grafis (browser tiruan).
const { JSDOM } = require('jsdom');
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..', 'src') + '/';
const read = f => fs.readFileSync(R + f, 'utf8');
let ok = 0, gagal = 0;
const t = (n, c) => { c ? ok++ : (gagal++, console.log('GAGAL:', n)); };

/* ---------- harness backend ---------- */
const HE = ['ID','NamaMapel','Fase','NoElemen','Elemen','CP','UpdatedAt'];
const HA = ['ID','NamaMapel','Fase','NoElemen','Elemen','CP','TP','LingkupMateri','NoUrutTP','Tingkat','UpdatedAt'];
const { mk } = require('./helpers/sheet-mock.js');
const SH = { ElemenCP: mk(HE), AnalisisCPATP: mk(HA) };
const ctx = `
const SHEET_NAMES = { ELEMEN_CP: 'ElemenCP', ANALISIS_CP: 'AnalisisCPATP' };
const LockService = { getUserLock: () => ({ waitLock() {}, releaseLock() {} }) };
function ensureSheetsInitialized_() {} function getSpreadsheet_() { return {}; }
function getOrCreateSheet_(ss, name) { return SH[name]; }
function readSheetObjects_(ss, name) { const s = SH[name]; return s.rows.map(r => { const o = {}; s.h.forEach((k, i) => o[k] = r[i]); return o; }); }
function getKurikulerItemsMapped_() { return []; }
`;
const dbSrc = read('core/Database.js').match(/function replaceRowsByKey_[\s\S]*$/)[0];
const api = new Function('SH', ctx + read('core/Util.js') + read('modul/PerencanaanCP.js') + dbSrc +
  ';return { atpSusun_, getATPDokumen, saveElemenCP, saveAnalisisCP };')(SH);

const tp = (tpTxt, urut, tingkat = '', lm = '') => ({ tp: tpTxt, lingkupMateri: lm, noUrutTP: urut, tingkat });
const el = (nama, tps, cp = 'CP ' + nama) => ({ elemen: nama, cp, tpList: tps });

/* ===== penyusun ATP ===== */
let d = api.atpSusun_([el('Geometri', [tp('G-a', 3), tp('G-b', 4)]), el('Bilangan', [tp('B-a', 1), tp('B-b', 2)]), el('Kosong', [])]);
t('elemen MENGIKUTI urutan input (Data Elemen & CP), bukan No Urut; elemen tanpa TP dibuang lalu dinomori 1..n', d.elemenList.map(e => e.noEl + e.elemen).join() === '1Geometri,2Bilangan');
t('elemen tanpa TP tidak dimuat', d.totalElemen === 2 && d.totalTP === 4);
t('kode TP = noElemen.noTP dalam elemen (Geometri 1.x, Bilangan 2.x)', d.tpList.map(x => x.kode + x.tp).join() === '1.1G-a,1.2G-b,2.1B-a,2.2B-b');
t('ATP diurutkan menurut No Urut walau elemennya di belakang (B-a, B-b, G-a, G-b)', d.atpList.map(x => x.tp).join() === 'B-a,B-b,G-a,G-b');
t('kolom TP dan kolom ATP berbeda urutan', d.tpList.map(x => x.tp).join() !== d.atpList.map(x => x.tp).join());

d = api.atpSusun_([el('E1', [tp('a', 1), tp('d', 4)]), el('E2', [tp('b', 2), tp('c', 3)])]);
t('alur bersilang antar elemen: ATP mengikuti No Urut global (a,b,c,d)', d.atpList.map(x => x.tp).join() === 'a,b,c,d');
t('alur bersilang: kode tetap per elemen (1.1, 2.1, 2.2, 1.2)', d.atpList.map(x => x.kode).join() === '1.1,2.1,2.2,1.2');
t('daftar TP tetap dikelompokkan per elemen (1.1,1.2,2.1,2.2)', d.tpList.map(x => x.kode).join() === '1.1,1.2,2.1,2.2');

d = api.atpSusun_([el('E', [tp('lima', 5), tp('dua', 2)])]);
t('TP dalam elemen mengikuti urutan analisis (lima = 1.1, dua = 1.2); hanya ATP yang mengurutkan (dua lebih dulu)', d.tpList[0].tp === 'lima' && d.tpList[0].kode === '1.1' && d.tpList[1].tp === 'dua' && d.atpList[0].tp === 'dua' && d.atpList[0].kode === '1.2');

d = api.atpSusun_([el('Tanpa nomor', [tp('x', 0), tp('y', '')]), el('Bernomor', [tp('z', 1)])]);
t('TP tanpa No Urut dilaporkan (belumUrut=2) dan TIDAK masuk alur', d.belumUrut.length === 2 && d.atpList.length === 1 && d.atpList[0].tp === 'z');
t('elemen tetap menurut urutan input walau TP-nya belum bernomor', d.elemenList.map(e => e.elemen).join() === 'Tanpa nomor,Bernomor');
t('TP tanpa nomor tetap tampil di daftar TP (3 TP)', d.totalTP === 3);

d = api.atpSusun_([el('E', [tp('  ', 1), tp('', 2, '', 'hanya materi'), tp('sah', 3)])]);
t('TP tanpa teks dibuang (walau punya nomor/materi)', d.totalTP === 1 && d.tpList[0].tp === 'sah');

d = api.atpSusun_([el('E', [tp('a', 1, 'IX'), tp('b', 2, 'VII'), tp('c', 3, 'X'), tp('d', 4, 'VIII'), tp('e', 5, '')])]);
t('daftar tingkat diurut menurut jenjang (VII, VIII, IX, X), bukan abjad', d.tingkatList.join() === 'VII,VIII,IX,X');
t('data kosong/aneh tidak error', api.atpSusun_(null).totalTP === 0 && api.atpSusun_([{ elemen: 'x' }]).totalElemen === 0);

/* ===== pengkodean TP: kode elemen + "." + nomor TP dalam elemen (bukan nomor urut global) ===== */
const duaPuluh = Array.from({ length: 12 }, (_, i) => tp('T' + (i + 1), 100 + i));
d = api.atpSusun_([el('Satu', [tp('x', 1), tp('y', 2)]), el('Dua', duaPuluh)]);
t('kode dua digit: TP ke-10 pada elemen 2 berkode "2.10" (elemen=2, TP=10)', d.tpList.find(x => x.tp === 'T10').kode === '2.10' && d.tpList.find(x => x.tp === 'T10').kode.split('.').join('|') === '2|10');
t('kode dua digit: TP ke-12 = "2.12"; TP ke-1 elemen 2 = "2.1" (tidak tertukar dengan 2.10)', d.tpList.find(x => x.tp === 'T12').kode === '2.12' && d.tpList.find(x => x.tp === 'T1').kode === '2.1' && d.tpList.map(x => x.kode).filter(k => k === '2.1').length === 1);
t('kode TP tidak bergantung No Urut: TP ke-1 elemen 2 berkode 2.1 walau No Urutnya 100', d.tpList.find(x => x.tp === 'T1').noUrutTP === 100);
t('nomor TP dalam elemen dan nomor elemen disimpan terpisah (noEl, noTpDalamElemen)', (x => x.noEl === 2 && x.noTpDalamElemen === 10)(d.tpList.find(x => x.tp === 'T10')));

/* ===== nomor elemen mengikuti Data Elemen & CP (konsisten dengan kode TP di halaman Analisis) ===== */
d = api.atpSusun_([{ noEl: 1, elemen: 'Belum ada TP', cp: 'c', tpList: [] }, { noEl: 2, elemen: 'Dua', cp: 'c', tpList: [tp('d1', 1), tp('d2', 2)] }, { noEl: 4, elemen: 'Empat', cp: 'c', tpList: [tp('e1', 3)] }]);
t('nomor elemen dari Data Elemen & CP dipertahankan (2 dan 4, bukan dinomori ulang 1 dan 2)', d.elemenList.map(e => e.noEl).join() === '2,4');
t('kode TP memakai nomor elemen asli (2.1, 2.2, 4.1)', d.tpList.map(x => x.kode).join() === '2.1,2.2,4.1');
d = api.atpSusun_([el('Tanpa nomor 1', [tp('a', 1)]), el('Tanpa nomor 2', [tp('b', 2)])]);
t('tanpa noEl: dinomori 1..n menurut urutan (kompatibel dengan perilaku sebelumnya)', d.elemenList.map(e => e.noEl).join() === '1,2');

/* ===== getATPDokumen lewat sheet ===== */
api.saveElemenCP('Matematika', 'Fase D', [{ elemen: 'Bilangan', cp: 'CP bilangan' }, { elemen: 'Geometri', cp: 'CP geometri' }, { elemen: 'Data', cp: 'CP data' }]);
let doc = api.getATPDokumen('Matematika', 'D');
t('dokumen: fase "D" dinormalkan jadi "Fase D", elemen ada tetapi belum ada TP', doc.fase === 'Fase D' && doc.adaElemen && doc.totalTP === 0);
const g = api.getATPDokumen('Matematika', 'Fase D');
api.saveAnalisisCP('Matematika', 'Fase D', [
  { noEl: 1, elemen: 'Bilangan', cp: 'CP bilangan', tpList: [tp('Menghitung', '2', 'VII'), tp('Membandingkan', '1', 'VII')] },
  { noEl: 2, elemen: 'Geometri', cp: 'CP geometri', tpList: [tp('Mengenal bangun', '3', 'VIII')] }]);
doc = api.getATPDokumen('Matematika', 'Fase D');
t('dokumen dari sheet: 2 elemen, 3 TP, tingkat VII dan VIII', doc.totalElemen === 2 && doc.totalTP === 3 && doc.tingkatList.join() === 'VII,VIII');
t('dokumen dari sheet: alur Membandingkan, Menghitung, Mengenal bangun', doc.atpList.map(x => x.tp).join() === 'Membandingkan,Menghitung,Mengenal bangun');
api.saveElemenCP('Matematika', 'Fase D', [{ elemen: 'Bilangan', cp: 'CP bilangan' }]);   // Geometri dihapus -> TP jadi yatim
doc = api.getATPDokumen('Matematika', 'Fase D');
t('elemen dihapus: TP-nya tidak dimuat di dokumen, dilaporkan lewat yatimTP', doc.totalElemen === 1 && doc.totalTP === 2 && doc.yatimTP === 1);
t('mapel tanpa data: adaElemen false', api.getATPDokumen('IPA', 'Fase D').adaElemen === false);

/* ---------- harness browser ---------- */
const J = path.join(__dirname, '..', 'src', 'html', 'js') + '/';
const strip = f => fs.readFileSync(J + f, 'utf8').replace('<script>', '').replace('</script>', '');
const dom = new JSDOM('<!DOCTYPE html><body><div id="main"></div></body>', { runScripts: 'dangerously', pretendToBeVisual: true });
const w = dom.window;
const server = { daftar: [{ mapel: 'Matematika', fase: 'Fase D', tingkat: ['VII', 'VIII'], guru: '' }], doc: null, dipanggil: [] };
w.google = { script: { get run() { const h = {}; const o = new Proxy({}, { get: (_, n) => {
  if (n === 'withSuccessHandler') return f => { h.ok = f; return o; };
  if (n === 'withFailureHandler') return f => { h.err = f; return o; };
  return (...a) => { server.dipanggil.push([n, ...a]); setTimeout(() => { try { h.ok && h.ok(n === 'getDaftarMapelPerencanaan' ? server.daftar : server.doc); } catch (e) { h.err && h.err(e); } }, 0); };
} }); return o; } } };
const pasang = kode => { const s = w.document.createElement('script'); s.textContent = kode; w.document.body.appendChild(s); };
pasang(`
  var state = { currentMenu: 'atp-tabel', dashboard: { settings: { NamaSekolah: 'SMPN 1 Contoh', NamaGuru: 'Budi Santoso', NIP: '1987', NamaKepsek: 'Dra. Siti', NIPKepsek: '1970',
    TahunAjaranAktif: '2026/2027', TempatTTD: 'Bukittinggi', TanggalTTD: '2026-12-07' } } };
  var TINGKAT_BY_FASE = { 'Fase D': ['VII', 'VIII', 'IX'] };
  function esc(v) { return v == null ? '' : String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function svg(n) { return '<i>' + n + '</i>'; } function toast() {} var MENU_DIPILIH = []; function selectMenu(id) { MENU_DIPILIH.push(id); }
  function angulaConfirm() { return Promise.resolve(true); } function angulaAlert() { return Promise.resolve(true); }
`);
pasang(strip('elemen-cp.html')); pasang(strip('peran-rombel.html')); pasang(strip('ttd-dokumen.html')); pasang(strip('atp.html'));
const $ = s => w.document.querySelector(s), $$ = s => Array.from(w.document.querySelectorAll(s));
const sleep = () => new Promise(r => setTimeout(r, 20));
const pilih = async () => { const s = $('#cpPilih'); s.value = 'Matematika|Fase D'; s.dispatchEvent(new w.Event('change')); await sleep(); };
const buatDoc = (els, extra = {}) => Object.assign(api.atpSusun_(els), { mapel: 'Matematika', fase: 'Fase D', adaElemen: true, yatimTP: 0 }, extra);

(async () => {
  /* ===== INFO TABEL ===== */
  server.doc = buatDoc([el('Bilangan', [tp('Menghitung', 2, 'VII', 'Pecahan'), tp('Membandingkan', 1, 'VII')]), el('Geometri', [tp('Mengenal bangun', 3, 'VIII')])]);
  w.eval("state.currentMenu = 'atp-tabel'; renderATPTabel()"); await sleep(); await pilih();
  t('tabel: judul dan tombol Cetak tampil setelah data dimuat', /ANALISIS CAPAIAN PEMBELAJARAN/.test($('.atp-head h2').textContent) && $('#atpBtnCetak').style.display === '');
  const meta = $('.atp-meta').textContent;
  t('tabel: identitas dari Profil (sekolah, guru, NIP, tahun ajaran, mapel-fase)', /SMPN 1 Contoh/.test(meta) && /Budi Santoso/.test(meta) && /1987/.test(meta) && /2026\/2027/.test(meta) && /Matematika - FASE D/.test(meta));
  t('tabel: statistik 2 elemen, 3 TP, tingkat VII, VIII', $$('.atp-stat b').map(x => x.textContent).join('|') === '2|3|VII, VIII');
  const rows = $$('.atp-tbl tbody tr');
  t('tabel: satu baris per TP (3)', rows.length === 3);
  t('tabel: sel elemen pertama rowspan=2 (Bilangan punya 2 TP); baris ke-2 hanya 3 sel', rows[0].querySelector('.atp-no').getAttribute('rowspan') === '2' && rows[0].querySelector('.atp-elemen').getAttribute('rowspan') === '2' && rows[0].querySelector('.atp-cp').getAttribute('rowspan') === '2' && rows[0].children.length === 6 && rows[1].children.length === 3);
  t('tabel: elemen kedua (Geometri) rowspan=1 dan nomor 2', rows[2].querySelector('.atp-no').textContent === '2' && rows[2].querySelector('.atp-no').getAttribute('rowspan') === '1');
  t('tabel: kolom TP mengikuti urutan analisis (1.1 Menghitung, 1.2 Membandingkan)', rows[0].children[3].textContent === '1.1 Menghitung' && rows[1].children[0].textContent === '1.2 Membandingkan');
  const atpCell = tr => (tr.children.length === 6 ? tr.children[4] : tr.children[1]);
  t('tabel: kolom ATP bernomor menurut No Urut (1, 2, 3) dengan TP-nya (Membandingkan, Menghitung, Mengenal bangun)', rows.map(tr => atpCell(tr).querySelector('b').textContent).join() === '1),2),3)' && /Membandingkan/.test(atpCell(rows[0]).textContent) && /Menghitung/.test(atpCell(rows[1]).textContent) && /Mengenal bangun/.test(atpCell(rows[2]).textContent));
  t('tabel: sel ATP = "No Urut) kode-TP teks" (1) 1.2 Membandingkan, 2) 1.1 Menghitung, 3) 2.1 Mengenal bangun)', rows.map(tr => atpCell(tr).textContent).join('|') === '1) 1.2 Membandingkan|2) 1.1 Menghitung|3) 2.1 Mengenal bangun');
  t('tabel: sel ATP tidak lagi memuat baris "Elemen: ..." (kode TP sudah menunjuk elemennya)', !/Elemen:/.test($('.atp-tbl').textContent));
  t('tabel: kolom KET berisi kelas (Kelas VII, Kelas VII, Kelas VIII)', [rows[0].querySelector('.atp-ket').textContent, rows[1].querySelector('.atp-ket').textContent, rows[2].querySelector('.atp-ket').textContent].join('|') === 'Kelas VII|Kelas VII|Kelas VIII');
  const ttd = $('.atp-ttd').textContent;
  t('tabel: tanda tangan: kepala sekolah, guru, "Bukittinggi, 7 Desember 2026"', /Dra\. Siti/.test(ttd) && /NIP\. 1970/.test(ttd) && /Bukittinggi, 7 Desember 2026/.test(ttd) && /Budi Santoso/.test(ttd));
  t('tabel: tanpa peringatan bila data lengkap', !/belum diberi No Urut/.test($('#cpKerja').textContent) && !/sudah tidak ada di Data Elemen/.test($('#cpKerja').textContent));
  // status penugasan di tanda tangan ATP
  const ttdGuru = () => Array.from($$('.atp-ttd-box')[1].children).map(c => c.innerHTML.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').trim()).join('\n').split('\n').filter(x => x.trim());
  t('ATP tanpa info status mapel -> mengikuti Penugasan Bawaan (Guru Kelas) tanpa nama rombel', ttdGuru()[1] === 'Guru Kelas');
  server.daftar = [{ mapel: 'Matematika', fase: 'Fase D', tingkat: ['VII', 'VIII'], peran: { VII: 'Guru Kelas', VIII: 'Guru Kelas' }, kelas: { VII: ['7A'], VIII: ['8A'] } }];
  w.eval("renderATPTabel()"); await sleep(); await pilih();
  t('ATP Guru Kelas pada dua tingkat -> "Guru Kelas 7A, 8A"', ttdGuru()[1] === 'Guru Kelas 7A, 8A');
  server.daftar = [{ mapel: 'Matematika', fase: 'Fase D', tingkat: ['VII', 'VIII'], peran: { VII: 'Guru Kelas', VIII: 'Guru Mapel' }, kelas: { VII: ['7A'], VIII: ['8A'] } }];
  w.eval("renderATPTabel()"); await sleep(); await pilih();
  t('ATP dengan status berbeda antar tingkat -> netral: "Guru Mata Pelajaran" + nama mapel', ttdGuru()[1] === 'Guru Mata Pelajaran' && ttdGuru()[2] === 'Matematika');
  server.daftar = [{ mapel: 'Matematika', fase: 'Fase D', tingkat: ['VII', 'VIII'] }];
  w.eval("renderATPTabel()"); await sleep(); await pilih();
  t('tabel: elemen kontrol (selector, tombol) bertanda no-print agar tidak ikut tercetak', !!$('.page-header.no-print') && !!$('#cpIsi > .no-print'));

  // peringatan
  server.doc = buatDoc([el('E', [tp('a', 1), tp('b', 0), tp('c', '')])], { yatimTP: 2 });
  await w.eval('atpMuat_()'); await sleep();
  t('tabel: peringatan "2 TP belum diberi No Urut" dan "2 TP milik elemen yang sudah tidak ada"', /2 TP belum diberi No Urut/.test($('#cpKerja').textContent) && /2 TP milik elemen yang sudah tidak ada/.test($('#cpKerja').textContent) && $$('#cpKerja .card.no-print').length === 2);
  const rb = $$('.atp-tbl tbody tr');
  t('tabel: TP tanpa No Urut tetap tampil di kolom TP (1.2 b, 1.3 c) tetapi kolom ATP-nya KOSONG', rb.length === 3 && rb[1].children[0].textContent === '1.2 b' && rb[2].children[0].textContent === '1.3 c' && rb[1].children[1].textContent === '' && rb[2].children[1].textContent === '' && /^1\) 1\.1 a/.test(rb[0].children[4].textContent));
  t('tabel: tautan peringatan menuju Analisis', (() => { const a = $$('a').find(x => /Analisis/.test(x.textContent)); a.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); return w.eval('MENU_DIPILIH').indexOf('analisis-cp') !== -1; })());

  // keadaan kosong
  server.doc = { mapel: 'Matematika', fase: 'Fase D', adaElemen: false, totalTP: 0, elemenList: [], tpList: [], atpList: [], belumUrut: [], tingkatList: [], yatimTP: 0, totalElemen: 0 };
  await w.eval('atpMuat_()'); await sleep();
  t('tanpa Elemen & CP: arahan ke halaman Elemen & CP, tombol Cetak tersembunyi', /Belum ada Elemen/.test($('#cpKerja').textContent) && $('#atpBtnCetak').style.display === 'none');
  server.doc = buatDoc([el('E', [])]); server.doc.adaElemen = true;
  await w.eval('atpMuat_()'); await sleep();
  t('ada elemen tetapi belum ada TP: arahan ke Analisis, tombol Cetak tersembunyi', /Belum ada Tujuan Pembelajaran/.test($('#cpKerja').textContent) && $('#atpBtnCetak').style.display === 'none');

  // keamanan & placeholder
  server.doc = buatDoc([el('<img src=x onerror=alert(1)>', [tp('<script>bad()</script>', 1)], 'CP <b>tebal</b>')]);
  w.eval("state.dashboard.settings.TanggalTTD = ''; state.dashboard.settings.NamaKepsek = ''; state.dashboard.settings.TempatTTD = ''");
  await w.eval('atpMuat_()'); await sleep();
  t('teks elemen/TP/CP di-escape (tidak menjadi elemen HTML); satu-satunya <b> adalah nomor ATP', $$('.atp-tbl img, .atp-tbl script').length === 0 && $$('.atp-tbl b').length === 1 && $$('.atp-tbl b')[0].textContent === '1)' && /<script>bad\(\)<\/script>/.test($('.atp-tbl').textContent) && /CP <b>tebal<\/b>/.test($('.atp-tbl').textContent));
  t('data penandatanganan kosong: garis isian untuk ditulis tangan', /_______________, ___________ 20____/.test($('.atp-ttd').textContent) && /______________________/.test($('.atp-ttd').textContent));

  /* ===== tanda tangan guru (gambar dari Profil) & garis tabel ===== */
  server.doc = buatDoc([el('E', [tp('a', 1, 'VII')])]);
  w.eval("state.dashboard.settings.TtdGuruUrl = 'https://contoh.test/ttd.png'");
  await w.eval('atpMuat_()'); await sleep();
  const boxes = $$('.atp-ttd-box');
  t('tanda tangan guru: gambar dari Profil tampil di ruang tanda tangan guru', !!boxes[1].querySelector('.sp img') && boxes[1].querySelector('.sp img').getAttribute('src') === 'https://contoh.test/ttd.png');
  t('tanda tangan kepala sekolah: ruang kosong untuk dibubuhi manual (belum ada isian gambar di Profil)', !boxes[0].querySelector('.sp img'));
  w.eval("state.dashboard.settings.TtdGuruUrl = '\"><script>x()</script>'");
  await w.eval('atpMuat_()'); await sleep();
  t('URL tanda tangan di-escape', $$('.atp-ttd script').length === 0 && $$('.atp-ttd img').length === 1);
  w.eval("state.dashboard.settings.TtdGuruUrl = ''");
  await w.eval('atpMuat_()'); await sleep();
  t('tanpa gambar tanda tangan: tidak ada <img> (hanya ruang kosong)', $$('.atp-ttd img').length === 0);
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'html', 'css', 'style.html'), 'utf8');
  // Akar masalah garis bawah yang hilang: aturan global menghapus border-bottom sel baris terakhir di SEMUA tabel.
  t('(dokumentasi) aturan global yang menghapus garis bawah baris terakhir memang ada', /\n\s*tr:last-child td \{ border-bottom: none; \}/.test(css));
  t('tabel ATP menimpanya dengan spesifisitas lebih tinggi (.atp-tbl tbody tr:last-child td)', /\.atp-tbl tbody tr:last-child td \{ border-bottom: 1px solid #0f172a; \}/.test(css));
  t('aturan penimpa diletakkan SETELAH aturan global', css.indexOf('.atp-tbl tbody tr:last-child td') > css.indexOf('tr:last-child td { border-bottom: none; }'));

  /* ===== kasus nyata: data PAI Fase F milik pengguna (14 TP, urutan input = urutan baris di sheet) ===== */
  const R14 = (nama, ...tps) => el(nama, tps.map(([x, u, k, lm]) => tp(x, u, k, lm)));
  const pai = [
    R14('Al-Qur`an Hadis', ["Memahami nilai-nilai kandungan Al-Qur'an tentang etos kerja.", 5, 'XI', "Nilai-nilai kandungan Al-Qur'an tentang etos kerja"], ['Memahami nilai-nilai kandungan hadits tentang etos kerja.', 6, 'XI', "Nilai-nilai kandungan hadits tentang etos kerja"],
        ["Memahami nilai-nilai kandungan Al-Qur'an tentang hidup mandiri.", 3, 'XI', "Nilai-nilai kandungan Al-Qur'an tentang hidup mandiri"], ['Memahami nilai-nilai kandungan hadits tentang hidup mandiri.', 4, 'XI', "Nilai-nilai kandungan hadits tentang hidup mandiri"]),
    R14('Akidah', ['Memahami perilaku menjaga keselamatan diri sebagai rasa syukur kepada Allah Swt.', 1, 'XI', "Perilaku menjaga keselamatan diri sebagai wujud syukur"], ['Memahami perilaku menjaga keselamatan lingkungan sebagai rasa syukur kepada Allah Swt.', 2, 'XII', "Perilaku menjaga keselamatan lingkungan sebagai wujud syukur"]),
    R14('Akhlak', ['Memahami perilaku menjaga diri dari penyakit sosial sesuai dengan ketentuan agama.', 9, 'XII', "Perilaku menjaga diri dari penyakit sosial sesuai ketentuan agama"], ['Memahami etika bermasyarakat sesuai dengan ketentuan agama.', 7, 'XI', "Etika bermasyarakat sesuai ketentuan agama"],
        ['Memahami perilaku berkomunikasi secara digital sesuai dengan ketentuan agama.', 8, 'XI', "Perilaku berkomunikasi secara digital sesuai ketentuan agama"]),
    R14('Fikih', ['Memahami ketentuan pernikahan sesuai dengan ajaran agama.', 13, 'XII', "Ketentuan pernikahan sesuai ajaran agama"], ['Memahami ketentuan penyembelihan hewan kurban sesuai dengan ajaran agama.', 12, 'XII', "Ketentuan penyembelihan hewan kurban sesuai ajaran agama"],
        ['Memahami ketentuan salat idain sesuai dengan ajaran agama.', 11, 'XII', "Ketentuan salat idain sesuai ajaran agama"], ['Memahami ketentuan salat jamak qasar sesuai dengan ajaran agama.', 10, 'XII', "Ketentuan salat jamak qasar sesuai ajaran agama"]),
    R14('Sejarah Peradaban Islam', ['Memahami keteladanan peran tokoh ulama dalam penyebaran agama Islam di Indonesia.', 14, 'XII', "Keteladanan peran tokoh ulama penyebar Islam di Indonesia"])];
  // Daftar yang ditulis pengguna: NoUrutTP | TP | Elemen | Tingkat (urutan guru mengajar)
  const harapan = [
    [1, 'Memahami perilaku menjaga keselamatan diri sebagai rasa syukur kepada Allah Swt.', 'Akidah', 'XI'],
    [2, 'Memahami perilaku menjaga keselamatan lingkungan sebagai rasa syukur kepada Allah Swt.', 'Akidah', 'XII'],
    [3, "Memahami nilai-nilai kandungan Al-Qur'an tentang hidup mandiri.", 'Al-Qur`an Hadis', 'XI'],
    [4, 'Memahami nilai-nilai kandungan hadits tentang hidup mandiri.', 'Al-Qur`an Hadis', 'XI'],
    [5, "Memahami nilai-nilai kandungan Al-Qur'an tentang etos kerja.", 'Al-Qur`an Hadis', 'XI'],
    [6, 'Memahami nilai-nilai kandungan hadits tentang etos kerja.', 'Al-Qur`an Hadis', 'XI'],
    [7, 'Memahami etika bermasyarakat sesuai dengan ketentuan agama.', 'Akhlak', 'XI'],
    [8, 'Memahami perilaku berkomunikasi secara digital sesuai dengan ketentuan agama.', 'Akhlak', 'XI'],
    [9, 'Memahami perilaku menjaga diri dari penyakit sosial sesuai dengan ketentuan agama.', 'Akhlak', 'XII'],
    [10, 'Memahami ketentuan salat jamak qasar sesuai dengan ajaran agama.', 'Fikih', 'XII'],
    [11, 'Memahami ketentuan salat idain sesuai dengan ajaran agama.', 'Fikih', 'XII'],
    [12, 'Memahami ketentuan penyembelihan hewan kurban sesuai dengan ajaran agama.', 'Fikih', 'XII'],
    [13, 'Memahami ketentuan pernikahan sesuai dengan ajaran agama.', 'Fikih', 'XII'],
    [14, 'Memahami keteladanan peran tokoh ulama dalam penyebaran agama Islam di Indonesia.', 'Sejarah Peradaban Islam', 'XII']];
  // Tabel yang ditulis pengguna: kolom TP | kolom ATP (baris demi baris)
  const tabelUser = [
    ["1.1 Memahami nilai-nilai kandungan Al-Qur'an tentang etos kerja.", '1) 2.1 Memahami perilaku menjaga keselamatan diri sebagai rasa syukur kepada Allah Swt.'],
    ['1.2 Memahami nilai-nilai kandungan hadits tentang etos kerja.', '2) 2.2 Memahami perilaku menjaga keselamatan lingkungan sebagai rasa syukur kepada Allah Swt.'],
    ["1.3 Memahami nilai-nilai kandungan Al-Qur'an tentang hidup mandiri.", "3) 1.3 Memahami nilai-nilai kandungan Al-Qur'an tentang hidup mandiri."],
    ['1.4 Memahami nilai-nilai kandungan hadits tentang hidup mandiri.', '4) 1.4 Memahami nilai-nilai kandungan hadits tentang hidup mandiri.'],
    ['2.1 Memahami perilaku menjaga keselamatan diri sebagai rasa syukur kepada Allah Swt.', "5) 1.1 Memahami nilai-nilai kandungan Al-Qur'an tentang etos kerja."],
    ['2.2 Memahami perilaku menjaga keselamatan lingkungan sebagai rasa syukur kepada Allah Swt.', '6) 1.2 Memahami nilai-nilai kandungan hadits tentang etos kerja.'],
    ['3.1 Memahami perilaku menjaga diri dari penyakit sosial sesuai dengan ketentuan agama.', '7) 3.2 Memahami etika bermasyarakat sesuai dengan ketentuan agama.'],
    ['3.2 Memahami etika bermasyarakat sesuai dengan ketentuan agama.', '8) 3.3 Memahami perilaku berkomunikasi secara digital sesuai dengan ketentuan agama.'],
    ['3.3 Memahami perilaku berkomunikasi secara digital sesuai dengan ketentuan agama.', '9) 3.1 Memahami perilaku menjaga diri dari penyakit sosial sesuai dengan ketentuan agama.'],
    ['4.1 Memahami ketentuan pernikahan sesuai dengan ajaran agama.', '10) 4.4 Memahami ketentuan salat jamak qasar sesuai dengan ajaran agama.'],
    ['4.2 Memahami ketentuan penyembelihan hewan kurban sesuai dengan ajaran agama.', '11) 4.3 Memahami ketentuan salat idain sesuai dengan ajaran agama.'],
    ['4.3 Memahami ketentuan salat idain sesuai dengan ajaran agama.', '12) 4.2 Memahami ketentuan penyembelihan hewan kurban sesuai dengan ajaran agama.'],
    ['4.4 Memahami ketentuan salat jamak qasar sesuai dengan ajaran agama.', '13) 4.1 Memahami ketentuan pernikahan sesuai dengan ajaran agama.'],
    ['5.1 Memahami keteladanan peran tokoh ulama dalam penyebaran agama Islam di Indonesia.', '14) 5.1 Memahami keteladanan peran tokoh ulama dalam penyebaran agama Islam di Indonesia.']];
  const dPai = api.atpSusun_(pai);
  t('data asli (backend): ATP = daftar yang ditulis pengguna (No Urut, TP, Elemen, Tingkat), 14 butir', JSON.stringify(dPai.atpList.map(x => [x.noUrutTP, x.tp, x.elemen, x.tingkat])) === JSON.stringify(harapan));
  t('data asli (backend): kolom TP tetap per elemen menurut Data Elemen & CP (Al-Qur`an Hadis dulu), BERBEDA dari urutan ATP', dPai.elemenList.map(e => e.elemen).join() === 'Al-Qur`an Hadis,Akidah,Akhlak,Fikih,Sejarah Peradaban Islam' && dPai.tpList.map(x => x.noUrutTP).join() === '5,6,3,4,1,2,9,7,8,13,12,11,10,14');
  server.doc = buatDoc(pai);
  w.eval("state.currentMenu = 'atp-tabel'; renderATPTabel()"); await sleep(); await pilih();
  const bp = $$('.atp-tbl tbody tr');
  const sel6 = tr => tr.children.length === 6;
  const cellTP = tr => (sel6(tr) ? tr.children[3] : tr.children[0]);
  const cellATP = tr => (sel6(tr) ? tr.children[4] : tr.children[1]);
  t('TABEL PENGGUNA: kolom TP persis sama dengan tabel yang ditulis pengguna (kode "1.1 teks")', bp.length === 14 && bp.every((tr, i) => cellTP(tr).textContent === tabelUser[i][0]));
  t('TABEL PENGGUNA: kolom ATP persis sama dengan tabel yang ditulis pengguna ("1) 2.1 teks" ... "14) 5.1 teks")', bp.every((tr, i) => cellATP(tr).textContent === tabelUser[i][1]));
  t('data asli (tabel): kelas tiap butir ATP di kolom KET sesuai daftar pengguna', bp.every((tr, i) => tr.querySelector('.atp-ket').textContent === 'Kelas ' + harapan[i][3]));
  t('data asli (tabel): sel Elemen berkelompok rowspan 4,2,3,4,1', Array.from(bp).filter(sel6).map(tr => tr.querySelector('.atp-elemen').getAttribute('rowspan')).join() === '4,2,3,4,1');
  w.eval("state.currentMenu = 'atp-grafis'; renderATPGrafis()"); await sleep(); await pilih();
  const gi = $$('.atp-tl-item');
  t('data asli (grafis): 14 butir berurutan No Urut 1..14', gi.length === 14 && gi.map(i => i.querySelector('.atp-tl-mark span').textContent).join() === harapan.map(h => h[0]).join());
  t('data asli (grafis): tiap butir = TP, Elemen, Kelas sesuai daftar pengguna', gi.every((i, k) => i.querySelector('.atp-tl-tp').textContent === harapan[k][1] && i.querySelector('.atp-tl-el').textContent === harapan[k][2] && i.querySelector('.atp-tl-kelas').textContent === 'Kelas ' + harapan[k][3]));
  const kodeGrafis = ['2.1', '2.2', '1.3', '1.4', '1.1', '1.2', '3.2', '3.3', '3.1', '4.4', '4.3', '4.2', '4.1', '5.1'];
  t('data asli (grafis): lencana kode TP tiap butir sesuai tabel pengguna (2.1, 2.2, 1.3, ... 5.1)', gi.map(i => i.querySelector('.atp-tl-kode').textContent).join() === kodeGrafis.join());
  t('data asli (grafis): baris materi tampil untuk tiap butir (14)', gi.every(i => /^Materi: \S/.test(i.querySelector('.atp-tl-materi').textContent)) && /Materi: Perilaku menjaga keselamatan diri sebagai wujud syukur/.test(gi[0].textContent));

  /* ===== INFO GRAFIS ===== */
  w.eval("state.dashboard.settings.TanggalTTD = '2026-12-07'; state.currentMenu = 'atp-grafis'");
  server.doc = buatDoc([el('Geometri', [tp('G1', 3, 'VIII', 'Bangun datar'), tp('G2', 4, 'VIII')]), el('Bilangan', [tp('B1', 1, 'VII'), tp('B2', 2, 'VII')])]);
  w.eval('renderATPGrafis()'); await sleep(); await pilih();
  t('grafis: judul INFO GRAFIS, legenda 2 elemen', /INFO GRAFIS ALUR/.test($('.atp-head h2').textContent) && $$('.atp-leg').length === 2);
  const item = $$('.atp-tl-item');
  t('grafis: garis waktu 4 butir, bernomor menurut No Urut 1..4', item.length === 4 && item.map(i => i.querySelector('.atp-tl-mark span').textContent).join() === '1,2,3,4');
  t('grafis: urutan isi = Bilangan dulu (B1, B2) lalu Geometri (G1, G2)', item.map(i => i.querySelector('.atp-tl-tp').textContent).join() === 'B1,B2,G1,G2');
  const warna = i => item[i].querySelector('.atp-tl-mark span').style.background;
  t('grafis: butir satu elemen berwarna sama; beda elemen beda warna', warna(0) === warna(1) && warna(2) === warna(3) && warna(0) !== warna(2));
  t('grafis: legenda memakai warna yang sama dengan butirnya (Geometri = butir 3-4, Bilangan = butir 1-2)', $$('.atp-leg i')[0].style.background === warna(2) && $$('.atp-leg i')[1].style.background === warna(0));
  t('grafis: tiap butir = No Urut, kode TP, TP, materi, Elemen, Kelas; butir terakhir tanpa garis penghubung', item[2].querySelector('.atp-tl-kode').textContent === '1.1' && item[2].querySelector('.atp-tl-tp').textContent === 'G1' && item[2].querySelector('.atp-tl-materi').textContent === 'Materi: Bangun datar' && /Geometri/.test(item[2].querySelector('.atp-tl-el').textContent) && /Kelas VIII/.test(item[2].querySelector('.atp-tl-kelas').textContent) && !item[3].querySelector('.atp-tl-mark em') && !!item[0].querySelector('.atp-tl-mark em'));
  t('grafis: baris materi hanya muncul bila TP punya lingkup materi (B1 tanpa materi)', !item[0].querySelector('.atp-tl-materi') && !!item[2].querySelector('.atp-tl-materi'));
  server.doc = buatDoc([el('E', [tp('belum', 0)])]);
  await w.eval('atpMuat_()'); await sleep();
  t('grafis: semua TP belum bernomor -> pesan jelas, bukan kosong', /Belum ada TP yang diberi No Urut/.test($('.atp-timeline').textContent));

  /* ===== cetak ===== */
  const cetak = menu => { w.eval(`state.currentMenu = '${menu}'`); w.dispatchEvent(new w.Event('beforeprint')); return (w.document.getElementById('atpPageStyle') || {}).textContent || ''; };
  t('cetak tabel: A4 landscape', /A4 landscape/.test(cetak('atp-tabel')));
  t('cetak grafis: A4 portrait', /A4 portrait/.test(cetak('atp-grafis')));
  w.dispatchEvent(new w.Event('afterprint'));
  t('selesai cetak: gaya halaman dibersihkan', !w.document.getElementById('atpPageStyle'));
  w.eval("state.currentMenu = 'rapor-nilai'"); w.dispatchEvent(new w.Event('beforeprint'));
  t('menu lain tidak terpengaruh', !w.document.getElementById('atpPageStyle'));

  console.log(gagal === 0 ? `SEMUA LULUS (${ok} pemeriksaan)` : `${gagal} GAGAL, ${ok} lulus`);
  process.exit(gagal ? 1 : 0);
})().catch(e => { console.log('ERROR UJI:', e); process.exit(2); });
