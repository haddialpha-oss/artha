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
  <form id="formAddMapel"></form><datalist id="masterMapelDatalist"></datalist></body>`,
  { runScripts: 'dangerously', pretendToBeVisual: true });
const w = dom.window;
let balasan = { items: [], masterMapel: [], dibuat: 1, dilewati: [] };
w.google = { script: { get run() { const h = {}; const o = new Proxy({}, { get: (_, n) => {
  if (n === 'withSuccessHandler') return f => { h.ok = f; return o; };
  if (n === 'withFailureHandler') return f => { h.err = f; return o; };
  return (...a) => { dipanggil.push([n, ...a]); setTimeout(() => h.ok && h.ok(balasan), 0); };
} }); return o; } } };
const pasang = kode => { const s = w.document.createElement('script'); s.textContent = kode; w.document.body.appendChild(s); };
pasang(`
  var state = { dashboard: { settings: { NamaGuru: 'Pak Budi' }, counts: {} }, kurikulerItems: [], krkActiveTab: 'Intrakurikuler',
    listRombel: [{ namaKelas: '7A', fase: 'Fase D', tingkat: 'VII', tahunAjaran: '2026/2027' }, { namaKelas: '8A', fase: 'Fase D', tingkat: 'VIII', tahunAjaran: '2026/2027' }, { namaKelas: '5A', fase: 'Fase C', tingkat: 'V', tahunAjaran: '2026/2027' }] };
  var TOASTS = []; function toast(m) { TOASTS.push(m); }
  function esc(v) { return v == null ? '' : String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function renderMenu() {} function renderKurikulerWorkspace() {} function angulaConfirm() { return Promise.resolve(true); }
`);
pasang(tingkatSrc);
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

  console.log(gagal === 0 ? `SEMUA LULUS (${ok} pemeriksaan)` : `${gagal} GAGAL, ${ok} lulus`);
  process.exit(gagal ? 1 : 0);
})().catch(e => { console.log('ERROR UJI:', e); process.exit(2); });
