// Uji blok tanda tangan dokumen perencanaan (status penugasan guru) dan pengaturannya di Profil / Data Kurikuler.
const { JSDOM } = require('jsdom');
const fs = require('fs'), path = require('path');
const J = path.join(__dirname, '..', 'src', 'html', 'js') + '/';
const strip = f => fs.readFileSync(J + f, 'utf8').replace('<script>', '').replace('</script>', '');
let ok = 0, gagal = 0;
const t = (n, c) => { c ? ok++ : (gagal++, console.log('GAGAL:', n)); };

const dom = new JSDOM('<!DOCTYPE html><body></body>', { runScripts: 'dangerously' });
const w = dom.window;
const pasang = kode => { const s = w.document.createElement('script'); s.textContent = kode; w.document.body.appendChild(s); };
pasang(`
  var state = { dashboard: { settings: { NamaGuru: 'WISNU HADI SANTOSO', NIP: '1988121520219031006', NamaKepsek: 'Siti Nurani, S.Pd', NIPKepsek: '196701132000032003',
    TempatTTD: 'Lubuk Basung', TanggalTTD: '2026-12-19', TtdGuruUrl: '', Penugasan: 'Guru Kelas' } } };
  function esc(v) { return v == null ? '' : String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
`);
pasang(strip('peran-rombel.html')); pasang(strip('ttd-dokumen.html'));
const E = k => w.eval(k);
const PAI = 'Pendidikan Agama Islam dan Budi Pekerti';
/** Pecah kotak guru (kanan) menjadi baris-baris teks, seperti yang tampak di kertas. */
const barisGuru = (m, tk, settings) => {
  if (settings) E(`Object.assign(state.dashboard.settings, ${JSON.stringify(settings)})`);
  const d = w.document.createElement('div');
  d.innerHTML = w.ttdBlokHtml_(m, tk);
  const kotak = d.querySelectorAll('.atp-ttd-box')[1];
  return Array.from(kotak.children).map(c => c.innerHTML.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').trim()).join('\n').split('\n').map(x => x.trim()).filter(x => x !== '');
};
const kiri = (m, tk) => { const d = w.document.createElement('div'); d.innerHTML = w.ttdBlokHtml_(m, tk); return Array.from(d.querySelectorAll('.atp-ttd-box')[0].children).map(c => c.textContent.trim()).filter(Boolean); };

/* ===== Penugasan Bawaan di Profil ===== */
t('Penugasan Bawaan: Wali Kelas / Guru Mapel / Guru Kelas / kosong / asing', ['Wali Kelas', 'Guru Mapel', 'Guru Kelas', '', 'ngawur', ' wali kelas '].map(p => E(`peranBawaan_({ Penugasan: ${JSON.stringify(p)} })`)).join() === 'Wali Kelas,Guru Mapel,Guru Kelas,Guru Kelas,Guru Kelas,Wali Kelas');
t('peran rombel: pilihan Guru Mapel di Profil kini dihormati sebagai nilai awal rombel tanpa peran', E(`peranRombel_({ peranGuru: '' }, { Penugasan: 'Guru Mapel' })`) === 'Guru Mapel' && E(`peranRombel_({ peranGuru: 'Wali Kelas' }, { Penugasan: 'Guru Mapel' })`) === 'Wali Kelas');

/* ===== tiga contoh dari pengguna ===== */
const mapel = { mapel: PAI, fase: 'Fase F', peran: { XII: 'Guru Mapel' }, kelas: { XII: ['XII.C'] } };
t('CONTOH 1 Guru Mapel: "Lubuk Basung, 19 Desember 2026" / "Guru Mata Pelajaran" / nama mapel / nama / NIP',
  JSON.stringify(barisGuru(mapel, ['XII'])) === JSON.stringify(['Lubuk Basung, 19 Desember 2026', 'Guru Mata Pelajaran', PAI, 'WISNU HADI SANTOSO', 'NIP. 1988121520219031006']));
t('CONTOH 1: nama rombel TIDAK ditampilkan untuk Guru Mata Pelajaran, dan tidak ada akhiran "- FASE F"', !/XII\.C|FASE/.test(barisGuru(mapel, ['XII']).join(' ')));
const kelasM = { mapel: PAI, fase: 'Fase F', peran: { XII: 'Guru Kelas' }, kelas: { XII: ['XII.C'] } };
t('CONTOH 2 Guru Kelas: "Lubuk Basung, 19 Desember 2026" / "Guru Kelas XII.C" (satu baris) / nama / NIP',
  JSON.stringify(barisGuru(kelasM, ['XII'])) === JSON.stringify(['Lubuk Basung, 19 Desember 2026', 'Guru Kelas XII.C', 'WISNU HADI SANTOSO', 'NIP. 1988121520219031006']));
const waliM = { mapel: PAI, fase: 'Fase F', peran: { XII: 'Wali Kelas' }, kelas: { XII: ['XII.C'] } };
t('CONTOH 3 Wali Kelas: "Lubuk Basung, 19 Desember 2026" / "Wali Kelas XII.C" / nama / NIP',
  JSON.stringify(barisGuru(waliM, ['XII'])) === JSON.stringify(['Lubuk Basung, 19 Desember 2026', 'Wali Kelas XII.C', 'WISNU HADI SANTOSO', 'NIP. 1988121520219031006']));
t('Guru Kelas / Wali Kelas tidak mencantumkan nama mapel', !/Pendidikan Agama/.test(barisGuru(kelasM, ['XII']).join(' ')) && !/Pendidikan Agama/.test(barisGuru(waliM, ['XII']).join(' ')));
t('kotak Kepala Sekolah tidak berubah: "Mengetahui, Kepala Sekolah", nama, NIP', JSON.stringify(kiri(kelasM, ['XII'])) === JSON.stringify(['Mengetahui,Kepala Sekolah', 'Siti Nurani, S.Pd', 'NIP. 196701132000032003']));

/* ===== asal status: isian mapel, lalu Penugasan Bawaan ===== */
const tanpaIsian = { mapel: 'Matematika', fase: 'Fase D', peran: { VII: '' }, kelas: { VII: ['7A'] } };
t('mapel tanpa isian status + Penugasan Bawaan "Guru Kelas" -> "Guru Kelas 7A"', barisGuru(tanpaIsian, ['VII'], { Penugasan: 'Guru Kelas' })[1] === 'Guru Kelas 7A');
t('mapel tanpa isian status + Penugasan Bawaan "Wali Kelas" -> "Wali Kelas 7A"', barisGuru(tanpaIsian, ['VII'], { Penugasan: 'Wali Kelas' })[1] === 'Wali Kelas 7A');
t('mapel tanpa isian status + Penugasan Bawaan "Guru Mapel" -> "Guru Mata Pelajaran" + mapel', JSON.stringify(barisGuru(tanpaIsian, ['VII'], { Penugasan: 'Guru Mapel' }).slice(1, 3)) === JSON.stringify(['Guru Mata Pelajaran', 'Matematika']));
t('isian mapel MENGALAHKAN Penugasan Bawaan (Profil Wali Kelas, mapel Guru Mapel -> Guru Mata Pelajaran)', barisGuru({ mapel: 'IPA', fase: 'Fase D', peran: { VII: 'Guru Mapel' }, kelas: { VII: ['7A'] } }, ['VII'], { Penugasan: 'Wali Kelas' })[1] === 'Guru Mata Pelajaran');
E("state.dashboard.settings.Penugasan = 'Guru Kelas'");

/* ===== rombel ===== */
t('Guru Kelas tanpa rombel dikenal -> hanya "Guru Kelas" (tidak ada kata aneh)', barisGuru({ mapel: 'IPA', fase: 'Fase B', peran: { IV: 'Guru Kelas' }, kelas: { IV: [] } }, ['IV'])[1] === 'Guru Kelas');
t('beberapa rombel pada tingkat itu -> semuanya disebut ("Guru Kelas IV-A, IV-B")', barisGuru({ mapel: 'IPA', fase: 'Fase B', peran: { IV: 'Guru Kelas' }, kelas: { IV: ['IV-A', 'IV-B'] } }, ['IV'])[1] === 'Guru Kelas IV-A, IV-B');
t('dokumen dua tingkat (ATP Fase F) berstatus sama -> rombel kedua tingkat digabung tanpa duplikat', barisGuru({ mapel: PAI, fase: 'Fase F', peran: { XI: 'Wali Kelas', XII: 'Wali Kelas' }, kelas: { XI: ['XI.A'], XII: ['XII.C', 'XI.A'] } }, ['XI', 'XII'])[1] === 'Wali Kelas XI.A, XII.C');
t('dokumen dua tingkat berstatus BERBEDA -> netral: Guru Mata Pelajaran (tanpa rombel)', JSON.stringify(barisGuru({ mapel: PAI, fase: 'Fase F', peran: { XI: 'Guru Kelas', XII: 'Guru Mapel' }, kelas: { XI: ['XI.A'], XII: ['XII.C'] } }, ['XI', 'XII']).slice(1, 3)) === JSON.stringify(['Guru Mata Pelajaran', PAI]));
t('daftar tingkat dokumen kosong -> memakai semua tingkat milik mapel', barisGuru({ mapel: 'IPA', fase: 'Fase B', peran: { III: 'Guru Kelas', IV: 'Guru Kelas' }, kelas: { III: ['III-A'], IV: ['IV-A'] } }, [])[1] === 'Guru Kelas III-A, IV-A');
t('mapel tanpa info peran/kelas sama sekali (daftar versi lama) -> tidak error, memakai Penugasan Bawaan', barisGuru({ mapel: 'IPA', fase: 'Fase B' }, ['IV'])[1] === 'Guru Kelas');

/* ===== data kosong, gambar, keamanan ===== */
const kosong = barisGuru(kelasM, ['XII'], { NamaGuru: '', NIP: '', TempatTTD: '', TanggalTTD: '', NamaKepsek: '', NIPKepsek: '' });
t('data penandatangan kosong -> garis isian untuk ditulis tangan', /^_{5,}, _{5,} 20____$/.test(kosong[0]) && kosong.some(x => /^_{10,}$/.test(x)) && kosong.some(x => /^NIP\. _{10,}$/.test(x)));
E("Object.assign(state.dashboard.settings, { NamaGuru: 'WISNU HADI SANTOSO', NIP: '1988121520219031006', TempatTTD: 'Lubuk Basung', TanggalTTD: '2026-12-19', NamaKepsek: 'Siti Nurani, S.Pd', NIPKepsek: '196701132000032003' })");
E("state.dashboard.settings.TtdGuruUrl = 'https://contoh.test/ttd.png'");
let d = w.document.createElement('div'); d.innerHTML = w.ttdBlokHtml_(kelasM, ['XII']);
t('gambar tanda tangan guru tampil di kotak guru, bukan di kotak kepala sekolah', !!d.querySelectorAll('.atp-ttd-box')[1].querySelector('.sp img') && !d.querySelectorAll('.atp-ttd-box')[0].querySelector('img'));
E("state.dashboard.settings.TtdGuruUrl = '\"><script>x()</script>'");
d = w.document.createElement('div'); d.innerHTML = w.ttdBlokHtml_(kelasM, ['XII']);
t('URL tanda tangan di-escape', d.querySelectorAll('script').length === 0);
E("state.dashboard.settings.TtdGuruUrl = ''");
d = w.document.createElement('div'); d.innerHTML = w.ttdBlokHtml_({ mapel: '<img src=x onerror=alert(1)>', fase: 'Fase D', peran: { VII: 'Guru Mapel' }, kelas: {} }, ['VII']);
t('nama mapel berisi HTML di-escape (Guru Mata Pelajaran)', d.querySelectorAll('img').length === 0 && /<img src=x/.test(d.textContent));
d = w.document.createElement('div'); d.innerHTML = w.ttdBlokHtml_({ mapel: 'X', fase: 'Fase D', peran: { VII: 'Wali Kelas' }, kelas: { VII: ['<b>7A</b>'] } }, ['VII']);
t('nama rombel berisi HTML di-escape (Wali Kelas)', d.querySelectorAll('b').length === 0);
t('tanggal Indonesia: 2026-12-19 -> "19 Desember 2026"; 2026-01-05 -> "5 Januari 2026"; kosong -> ""', E("atpTanggal_('2026-12-19')") === '19 Desember 2026' && E("atpTanggal_('2026-01-05')") === '5 Januari 2026' && E("atpTanggal_('')") === '');

/* ===== berkas lain: Profil, form Data Kurikuler, spasi dokumen ===== */
const profil = fs.readFileSync(J + 'profil.html', 'utf8');
t('Profil: pilihan Penugasan Bawaan memuat "Guru Mata Pelajaran" (nilai Guru Mapel) di samping Guru Kelas dan Wali Kelas', /value="Guru Mapel"[^>]*>Guru Mata Pelajaran</.test(profil) && /value="Wali Kelas"/.test(profil) && /value="Guru Kelas"/.test(profil));
const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'html', 'css', 'style.html'), 'utf8');
t('spasi: kepala dokumen Prota/Promes diberi jarak bawah agar tidak menempel pada tabel', /\.pg-doc \.atp-head \{ margin-bottom: 1[0-9]px; \}/.test(css));
const idx = fs.readFileSync(path.join(__dirname, '..', 'src', 'Index.html'), 'utf8');
t('Index.html menyertakan ttd-dokumen', /include\('html\/js\/ttd-dokumen'\)/.test(idx));

console.log(gagal === 0 ? `SEMUA LULUS (${ok} pemeriksaan)` : `${gagal} GAGAL, ${ok} lulus`);
process.exit(gagal ? 1 : 0);
