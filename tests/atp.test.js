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
function mk(h) { return { h, rows: [], getLastRow() { return this.rows.length + 1; },
  getRange(r, c, n, m) { const s = this; return { getValues: () => s.rows.slice(r - 2, r - 2 + n).map(x => x.slice(c - 1, c - 1 + m)),
    setValues: v => v.forEach((x, i) => { s.rows[r - 2 + i] = x.slice(); }), clearContent: () => { s.rows.splice(r - 2, n); } }; } }; }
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
t('elemen diurutkan menurut No Urut terkecil dan dinomori ulang (Bilangan jadi 1, Geometri jadi 2)', d.elemenList.map(e => e.noEl + e.elemen).join() === '1Bilangan,2Geometri');
t('elemen tanpa TP tidak dimuat', d.totalElemen === 2 && d.totalTP === 4);
t('kode TP = noElemen.noTP dalam elemen', d.tpList.map(x => x.kode).join() === '1.1,1.2,2.1,2.2');
t('ATP urut menurut No Urut', d.atpList.map(x => x.tp).join() === 'B-a,B-b,G-a,G-b');

d = api.atpSusun_([el('E1', [tp('a', 1), tp('d', 4)]), el('E2', [tp('b', 2), tp('c', 3)])]);
t('alur bersilang antar elemen: ATP mengikuti No Urut global (a,b,c,d)', d.atpList.map(x => x.tp).join() === 'a,b,c,d');
t('alur bersilang: kode tetap per elemen (1.1, 2.1, 2.2, 1.2)', d.atpList.map(x => x.kode).join() === '1.1,2.1,2.2,1.2');
t('daftar TP tetap dikelompokkan per elemen (1.1,1.2,2.1,2.2)', d.tpList.map(x => x.kode).join() === '1.1,1.2,2.1,2.2');

d = api.atpSusun_([el('E', [tp('lima', 5), tp('dua', 2)])]);
t('TP dalam elemen diurutkan menurut No Urut, bukan urutan input (dua = 1.1)', d.tpList[0].tp === 'dua' && d.tpList[0].kode === '1.1');

d = api.atpSusun_([el('Tanpa nomor', [tp('x', 0), tp('y', '')]), el('Bernomor', [tp('z', 1)])]);
t('TP tanpa No Urut dilaporkan (belumUrut=2) dan TIDAK masuk alur', d.belumUrut.length === 2 && d.atpList.length === 1 && d.atpList[0].tp === 'z');
t('elemen yang semua TP-nya belum bernomor ditaruh paling akhir', d.elemenList.map(e => e.elemen).join() === 'Bernomor,Tanpa nomor');
t('TP tanpa nomor tetap tampil di daftar TP (3 TP)', d.totalTP === 3);

d = api.atpSusun_([el('E', [tp('  ', 1), tp('', 2, '', 'hanya materi'), tp('sah', 3)])]);
t('TP tanpa teks dibuang (walau punya nomor/materi)', d.totalTP === 1 && d.tpList[0].tp === 'sah');

d = api.atpSusun_([el('E', [tp('a', 1, 'IX'), tp('b', 2, 'VII'), tp('c', 3, 'X'), tp('d', 4, 'VIII'), tp('e', 5, '')])]);
t('daftar tingkat diurut menurut jenjang (VII, VIII, IX, X), bukan abjad', d.tingkatList.join() === 'VII,VIII,IX,X');
t('data kosong/aneh tidak error', api.atpSusun_(null).totalTP === 0 && api.atpSusun_([{ elemen: 'x' }]).totalElemen === 0);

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
pasang(strip('elemen-cp.html')); pasang(strip('atp.html'));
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
  t('tabel: kolom TP berkode per elemen, urut No Urut (1.1 Membandingkan, 1.2 Menghitung)', rows[0].children[3].textContent === '1.1. Membandingkan' && rows[1].children[0].textContent === '1.2. Menghitung');
  t('tabel: kolom ATP mengikuti alur global sejajar baris (1.1, 1.2, 2.1)', [rows[0].children[4].textContent, rows[1].children[1].textContent, rows[2].children[4].textContent].join('|') === '1.1. Membandingkan|1.2. Menghitung|2.1. Mengenal bangun');
  t('tabel: kolom KET berisi kelas (Kelas VII, Kelas VII, Kelas VIII)', [rows[0].querySelector('.atp-ket').textContent, rows[1].querySelector('.atp-ket').textContent, rows[2].querySelector('.atp-ket').textContent].join('|') === 'Kelas VII|Kelas VII|Kelas VIII');
  const ttd = $('.atp-ttd').textContent;
  t('tabel: tanda tangan: kepala sekolah, guru, "Bukittinggi, 7 Desember 2026"', /Dra\. Siti/.test(ttd) && /NIP\. 1970/.test(ttd) && /Bukittinggi, 7 Desember 2026/.test(ttd) && /Budi Santoso/.test(ttd));
  t('tabel: tanpa peringatan bila data lengkap', !/belum diberi No Urut/.test($('#cpKerja').textContent) && !/sudah tidak ada di Data Elemen/.test($('#cpKerja').textContent));
  t('tabel: elemen kontrol (selector, tombol) bertanda no-print agar tidak ikut tercetak', !!$('.page-header.no-print') && !!$('#cpIsi > .no-print'));

  // peringatan
  server.doc = buatDoc([el('E', [tp('a', 1), tp('b', 0), tp('c', '')])], { yatimTP: 2 });
  await w.eval('atpMuat_()'); await sleep();
  t('tabel: peringatan "2 TP belum diberi No Urut" dan "2 TP milik elemen yang sudah tidak ada"', /2 TP belum diberi No Urut/.test($('#cpKerja').textContent) && /2 TP milik elemen yang sudah tidak ada/.test($('#cpKerja').textContent) && $$('#cpKerja .card.no-print').length === 2);
  const rb = $$('.atp-tbl tbody tr');
  t('tabel: TP tanpa No Urut tetap tampil di kolom TP (1.2 b, 1.3 c) tetapi kolom ATP-nya KOSONG', rb.length === 3 && rb[1].children[0].textContent === '1.2. b' && rb[2].children[0].textContent === '1.3. c' && rb[1].children[1].textContent === '' && rb[2].children[1].textContent === '' && rb[0].children[4].textContent === '1.1. a');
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
  t('teks elemen/TP/CP di-escape (tidak menjadi elemen HTML)', $$('.atp-tbl img, .atp-tbl script, .atp-tbl b').length === 0 && /<script>bad\(\)<\/script>/.test($('.atp-tbl').textContent));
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
  const aturanTbl = css.match(/\.atp-tbl \{[^}]*\}/)[0];
  t('CSS tabel ATP memakai border-collapse: separate (collapse memotong garis bawah di dalam pembungkus overflow)', /border-collapse:\s*separate/.test(aturanTbl) && /border-spacing:\s*0/.test(aturanTbl));
  t('sel tabel memberi garis kanan dan bawah sendiri', /\.atp-tbl td \{[^}]*border-right[^}]*border-bottom/.test(css) && /\.atp-tbl th \{[^}]*border-right[^}]*border-bottom/.test(css));

  /* ===== kasus nyata: PAI Fase F, urut disusun menurut KELAS (XI dulu, lalu XII) ===== */
  // Elemen dalam urutan input guru; No Urut mengikuti urutan mengajar, bukan urutan elemen.
  const pai = [
    el('Akidah', [tp('A1', 1, 'XI'), tp('A2', 8, 'XII')]),
    el('Al-Quran Hadis', [tp('Q1', 2, 'XI'), tp('Q2', 3, 'XI'), tp('Q3', 4, 'XI')]),
    el('Akhlak', [tp('K1', 5, 'XI'), tp('K2', 6, 'XI'), tp('K3', 9, 'XII')]),
    el('Fikih', [tp('F1', 10, 'XII'), tp('F2', 11, 'XII')]),
    el('Sejarah', [tp('S1', 7, 'XI'), tp('S2', 12, 'XII')])];
  server.doc = buatDoc(pai);
  w.eval("state.currentMenu = 'atp-tabel'; renderATPTabel()"); await sleep(); await pilih();
  const bp = $$('.atp-tbl tbody tr');
  const kolTP = bp.map((tr, i) => (tr.children.length === 6 ? tr.children[3] : tr.children[0]).textContent.replace(/^\d+\.\d+\. /, ''));
  const kolATP = bp.map((tr, i) => (tr.children.length === 6 ? tr.children[4] : tr.children[1]).textContent.replace(/^\d+\.\d+\. /, ''));
  const kolKET = bp.map(tr => tr.querySelector('.atp-ket').textContent);
  // Elemen diurutkan menurut No Urut terkecilnya: Akidah(1) Quran(2) Akhlak(5) Sejarah(7) Fikih(10) -> Sejarah mendahului Fikih.
  t('kasus PAI: kolom TP dikelompokkan per elemen, elemen menurut No Urut terkecil (A1,A2,Q1,Q2,Q3,K1,K2,K3,S1,S2,F1,F2)', kolTP.join() === 'A1,A2,Q1,Q2,Q3,K1,K2,K3,S1,S2,F1,F2');
  t('kasus PAI: kolom ATP diurutkan ulang menurut No Urut (A1,Q1,Q2,Q3,K1,K2,S1,A2,K3,F1,F2,S2) — BERBEDA dari kolom TP', kolATP.join() === 'A1,Q1,Q2,Q3,K1,K2,S1,A2,K3,F1,F2,S2' && kolATP.join() !== kolTP.join());
  t('kasus PAI: kelas di KET mengikuti alur: seluruh XI dulu, baru XII', kolKET.join() === Array(7).fill('Kelas XI').concat(Array(5).fill('Kelas XII')).join());
  w.eval("state.currentMenu = 'atp-grafis'; renderATPGrafis()"); await sleep(); await pilih();
  const urutGrafis = $$('.atp-tl-item').map(i => i.querySelector('.atp-tl-tp').textContent);
  t('kasus PAI grafis: garis waktu mengikuti No Urut (bukan urutan elemen)', urutGrafis.join() === 'A1,Q1,Q2,Q3,K1,K2,S1,A2,K3,F1,F2,S2');
  t('kasus PAI grafis: lingkaran bernomor 1..12 berurutan', $$('.atp-tl-mark span').map(s => s.textContent).join() === '1,2,3,4,5,6,7,8,9,10,11,12');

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
  t('grafis: legenda memakai warna yang sama dengan butirnya', $$('.atp-leg i')[0].style.background === warna(0) && $$('.atp-leg i')[1].style.background === warna(2));
  t('grafis: lencana kode, kelas, materi tampil; butir terakhir tanpa garis penghubung', item[2].querySelector('.atp-tl-kode').textContent === '2.1' && /Kelas VIII/.test(item[2].textContent) && /Materi: Bangun datar/.test(item[2].textContent) && !item[3].querySelector('.atp-tl-mark em') && !!item[0].querySelector('.atp-tl-mark em'));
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
