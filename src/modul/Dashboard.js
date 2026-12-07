// ARTHA — modul/Dashboard

function getDashboardData() {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  const settings = getSettingsMap_(ss);
  hydrateSettingsMedia_(settings);

  const taList = readSheetObjects_(ss, SHEET_NAMES.TAHUN_AJARAN);
  const rombelList = readSheetObjects_(ss, SHEET_NAMES.ROMBEL);
  const muridList = readSheetObjects_(ss, SHEET_NAMES.MURID);
  const kurikulerList = readSheetObjects_(ss, SHEET_NAMES.KURIKULER);

  const aktifMuridCount = muridList.filter(m => (m.StatusMurid || 'Aktif') === 'Aktif').length;

  return {
    appVersion: APP_VERSION,
    settings: settings,
    counts: {
      tahunAjaran: taList.length,
      rombel: rombelList.length,
      murid: aktifMuridCount,
      kurikuler: kurikulerList.length
    }
  };
}

/* ================= TAHUN AJARAN ================= */

function dashHariKeAngka_(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
  return m ? Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000) : NaN;
}

function dashStatusKode_(st) {
  const c = String(st || '').trim().toUpperCase().charAt(0);
  return (c === 'H' || c === 'S' || c === 'I' || c === 'A') ? c : '';
}

function dashBackupTerakhir_(ss) {
  try {
    const cache = CacheService.getUserCache();
    const key = 'angula_dash_bk_' + ss.getId();
    const hit = cache.get(key);
    if (hit !== null) return hit === '' ? null : Number(hit);
    const list = backupDaftar_().filter(b => !b.otomatis);
    const ms = list.length ? list[0].created : null;
    cache.put(key, ms === null ? '' : String(ms), 1800);
    return ms;
  } catch (e) { return undefined; }
}

function getDashboardRingkasan() {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  const tz = getTz_();
  const settings = getSettingsMap_(ss);
  const taAktif = String(settings.TahunAjaranAktif || '').trim();
  const smt = String(settings.SemesterAktif || 'Ganjil').trim();

  const now = new Date();
  const hariIni = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
  const bulanIni = hariIni.slice(0, 7);
  const dow = Number(Utilities.formatDate(now, tz, 'u')) || 1;
  const namaHari = DASH_HARI_[dow];
  const todayNum = dashHariKeAngka_(hariIni);
  const mondayNum = todayNum - (dow - 1);

  const semuaRombel = getRombelList();
  let rombel = semuaRombel.filter(r => !taAktif || r.tahunAjaran === taAktif);
  if (!rombel.length) rombel = semuaRombel;

  const peta = {};
  rombel.forEach(r => {
    peta[r.id] = {
      id: r.id, nama: r.namaKelas, tingkat: r.tingkat, fase: r.fase,
      murid: 0, fotoKurang: 0,
      hariIni: {
        namaHari: namaHari, hariAktif: dow <= 5, jadwalAda: false, jadwal: [], config: null,
        presensi: { terisi: false, H: 0, S: 0, I: 0, A: 0 }, jurnal: false
      },
      bulan: { H: 0, S: 0, I: 0, A: 0, total: 0, pct: null, jurnalHari: 0 },
      tren: [], nilai: { mapel: 0, target: 0, terisi: 0, pct: null }, alpaBerulang: [], perhatianMurid: [], kalender: {}, hariKerja: [1, 2, 3, 4, 5],
      rapor: { kokuAda: false, koku: 0, ekskul: 0, catatan: 0, keputusan: 0, serah: 0 }
    };
  });

  const namaMurid = {};
  const aktifIds = {};
  const ulangTahun = [];
  readSheetObjects_(ss, SHEET_NAMES.MURID).forEach(r => {
    const k = peta[String(r.KelasID || '')];
    if (!k) return;
    if (String(r.StatusMurid || 'Aktif') !== 'Aktif') return;
    k.murid++;
    const kidM = String(r.KelasID || '');
    (aktifIds[kidM] = aktifIds[kidM] || []).push(String(r.ID || ''));
    const nama = String(r.NamaPesertaDidik || '');
    namaMurid[String(r.ID || '')] = nama;
    if (!String(r.FotoUrl || '').trim() && !String(r.FotoFileId || '').trim()) k.fotoKurang++;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(formatDateYMD_(r.TanggalLahir));
    if (m) {
      const tahun = Number(Utilities.formatDate(now, tz, 'yyyy'));
      let num = Math.floor(Date.UTC(tahun, Number(m[2]) - 1, Number(m[3])) / 86400000);
      if (num < todayNum) num = Math.floor(Date.UTC(tahun + 1, Number(m[2]) - 1, Number(m[3])) / 86400000);
      const selisih = num - todayNum;
      if (selisih >= 0 && selisih <= 7) {
        let hp = '', ortu = 'Bapak/Ibu';
        [['Ibu', r.NoHPIbu, r.NamaIbu], ['Ayah', r.NoHPAyah, r.NamaAyah], ['Wali', r.NoHPWali, r.NamaWali]].some(x => {
          const n = dashNormHP_(x[1]);
          if (!n) return false;
          hp = n; ortu = x[0] + (String(x[2] || '').trim() ? ' ' + String(x[2]).trim() : '');
          return true;
        });
        ulangTahun.push({ nama: nama, kelas: k.nama, tgl: m[3] + '/' + m[2], selisih: selisih, hp: hp, ortu: ortu });
      }
    }
  });
  ulangTahun.sort((a, b) => a.selisih - b.selisih);

  const jadwalAll = getPenjadwalanListMapped_(ss);
  Object.keys(peta).forEach(kid => {
    const rec = jadwalAll
      .filter(j => j.kelasId === kid && j.semester === smt && (!j.tahunAjaran || !taAktif || j.tahunAjaran === taAktif))
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
    if (!rec) return;
    const h = peta[kid].hariIni;
    const grid = rec.grid || {};
    h.config = rec.config || null;
    h.jadwalAda = Object.keys(grid).length > 0;
    const hariKerja = (rec.config && Array.isArray(rec.config.days) && rec.config.days.length)
      ? rec.config.days : ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
    h.hariAktif = hariKerja.indexOf(namaHari) !== -1;
    const angkaKerja = hariKerja.map(n => DASH_HARI_.indexOf(n)).filter(i => i > 0);
    if (angkaKerja.length) peta[kid].hariKerja = angkaKerja;
    Object.keys(grid).forEach(key => {
      const p = key.split('_');
      const c = grid[key];
      if (p[0] === namaHari && c) h.jadwal.push({ jp: Number(p[1]), tipe: String(c.tipe || ''), nama: String(c.nama || ''), kode: String(c.kode || '') });
    });
    h.jadwal.sort((a, b) => a.jp - b.jp);
  });

  const trenBucket = {};
  const alpaMurid = {};
  const riwayat = {}, tglKelas = {}, hadirBulan = {}, totalBulan = {}, kal = {};
  readSheetObjects_(ss, SHEET_NAMES.PRESENSI).forEach(r => {
    const kid = String(r.KelasID || '');
    const k = peta[kid];
    const mid = String(r.MuridID || '');
    const kode = dashStatusKode_(r.Status);
    if (!k || !mid || !kode) return;
    const tgl = formatDateYMD_(r.Tanggal);
    if (!tgl) return;
    tglKelas[kid] = tglKelas[kid] || {}; tglKelas[kid][tgl] = true;
    riwayat[kid] = riwayat[kid] || {}; riwayat[kid][mid] = riwayat[kid][mid] || {};
    if (riwayat[kid][mid][tgl] === undefined || riwayat[kid][mid][tgl] === 'H') riwayat[kid][mid][tgl] = kode;
    if (tgl === hariIni) { k.hariIni.presensi.terisi = true; k.hariIni.presensi[kode]++; }
    if (tgl.slice(0, 7) === bulanIni) {
      k.bulan[kode]++; k.bulan.total++;
      hadirBulan[kid] = hadirBulan[kid] || {}; totalBulan[kid] = totalBulan[kid] || {};
      totalBulan[kid][mid] = (totalBulan[kid][mid] || 0) + 1;
      if (kode === 'H') hadirBulan[kid][mid] = (hadirBulan[kid][mid] || 0) + 1;
      kal[kid] = kal[kid] || {}; kal[kid][tgl] = (kal[kid][tgl] || 0) | 1;
      if (kode === 'A') { alpaMurid[kid] = alpaMurid[kid] || {}; alpaMurid[kid][mid] = (alpaMurid[kid][mid] || 0) + 1; }
    }
    const num = dashHariKeAngka_(tgl);
    if (!isNaN(num)) {
      const idx = 5 + Math.floor((num - mondayNum) / 7);
      if (idx >= 0 && idx <= 5) {
        trenBucket[kid] = trenBucket[kid] || [];
        const b = trenBucket[kid][idx] = trenBucket[kid][idx] || { h: 0, t: 0 };
        b.t++; if (kode === 'H') b.h++;
      }
    }
  });
  Object.keys(peta).forEach(kid => {
    const k = peta[kid];
    k.bulan.pct = k.bulan.total ? Math.round(k.bulan.H / k.bulan.total * 100) : null;
    for (let i = 0; i < 6; i++) {
      const b = (trenBucket[kid] || [])[i];
      const label = Utilities.formatDate(new Date((mondayNum + (i - 5) * 7) * 86400000), 'UTC', 'dd/MM');
      k.tren.push({ label: label, pct: b && b.t ? Math.round(b.h / b.t * 100) : null });
    }
    k.alpaBerulang = Object.keys(alpaMurid[kid] || {})
      .map(mid => ({ nama: namaMurid[mid] || '(murid)', n: alpaMurid[kid][mid] }))
      .filter(x => x.n >= 3).sort((a, b) => b.n - a.n).slice(0, 5);
  });

  const hariJurnal = {};
  readSheetObjects_(ss, SHEET_NAMES.JURNAL, JURNAL_HEADERS_).forEach(r => {
    const kid = String(r.KelasID || '');
    const k = peta[kid];
    if (!k) return;
    const isi = jurnalCleanEntries_(parseJsonSafe_(r.EntriesJson, [])).length > 0 || String(r.CatatanUmum || '').trim() !== '';
    if (!isi) return;
    const tgl = formatDateYMD_(r.Tanggal);
    if (tgl === hariIni) k.hariIni.jurnal = true;
    if (tgl && tgl.slice(0, 7) === bulanIni) {
      hariJurnal[kid] = hariJurnal[kid] || {}; hariJurnal[kid][tgl] = true;
      kal[kid] = kal[kid] || {}; kal[kid][tgl] = (kal[kid][tgl] || 0) | 2;
    }
  });
  Object.keys(peta).forEach(kid => {
    peta[kid].bulan.jurnalHari = Object.keys(hariJurnal[kid] || {}).length;
    peta[kid].kalender = kal[kid] || {};
  });

  const itemsSemua = getKurikulerItemsMapped_(ss, rombel);
  const items = itemsSemua.filter(it => /intra/i.test(it.jenis));
  const itemNama = {};
  items.forEach(it => { itemNama[it.id] = it.namaKurikuler || it.kode || 'mapel'; });
  const terisiSet = {};
  const bawahKktp = {};
  readSheetObjects_(ss, SHEET_NAMES.NILAI_INTRA, NILAI_HEADERS_.intra).forEach(r => {
    const kid = String(r.KelasID || '');
    if (!peta[kid]) return;
    if (String(r.Semester || 'Ganjil') !== smt) return;
    if (r.TahunAjaran && taAktif && String(r.TahunAjaran) !== taAktif) return;
    if (nilaiAngka_(r.NilaiMapel) === '') return;
    terisiSet[kid + '|' + r.MuridID + '|' + r.KurikulerID] = true;
    const kktpR = nilaiAngka_(r.KKTP), nilaiR = nilaiAngka_(r.NilaiMapel);
    if (kktpR !== '' && nilaiR !== '' && nilaiR < kktpR) {
      const midR = String(r.MuridID || '');
      bawahKktp[kid] = bawahKktp[kid] || {};
      (bawahKktp[kid][midR] = bawahKktp[kid][midR] || []).push(itemNama[String(r.KurikulerID || '')] || 'mapel');
    }
  });
  Object.keys(peta).forEach(kid => {
    const k = peta[kid];
    const nk = normStr_(k.nama), ik = normStr_(kid);
    const itemKelas = items.filter(it => {
      const rt = normStr_(it.rombelTerkait || '');
      return !it.rombelTerkait || (nk && rt.indexOf(nk) !== -1) || rt.indexOf(ik) !== -1;
    });
    const ids = {}; itemKelas.forEach(it => { ids[it.id] = true; });
    let terisi = 0;
    Object.keys(terisiSet).forEach(key => {
      const p = key.split('|');
      if (p[0] === kid && ids[p[2]]) terisi++;
    });
    const target = k.murid * itemKelas.length;
    k.nilai = { mapel: itemKelas.length, target: target, terisi: Math.min(terisi, target), pct: target ? Math.min(100, Math.round(terisi / target * 100)) : null };
  });

  // ---- Murid yang perlu perhatian ----
  Object.keys(peta).forEach(kid => {
    const tglUrut = Object.keys(tglKelas[kid] || {}).sort().reverse().slice(0, 14);
    const hasil = [];
    (aktifIds[kid] || []).forEach(mid => {
      const alasan = [];
      let skor = 0;
      const nAlpa = (alpaMurid[kid] || {})[mid] || 0;
      if (nAlpa >= 3) { alasan.push('Alpa ' + nAlpa + 'x bulan ini'); skor += nAlpa * 2; }
      let beruntun = 0;
      for (let i = 0; i < tglUrut.length; i++) {
        const st = ((riwayat[kid] || {})[mid] || {})[tglUrut[i]];
        if (st && st !== 'H') beruntun++; else break;
      }
      if (beruntun >= 3) { alasan.push('Tidak hadir ' + beruntun + ' hari berturut-turut'); skor += beruntun * 3; }
      const tot = (totalBulan[kid] || {})[mid] || 0;
      const pctM = tot ? Math.round(((hadirBulan[kid] || {})[mid] || 0) / tot * 100) : null;
      if (tot >= 4 && pctM < 75) { alasan.push('Kehadiran ' + pctM + '% bulan ini'); skor += 5; }
      const bawah = (bawahKktp[kid] || {})[mid] || [];
      if (bawah.length) { alasan.push(bawah.length + ' mapel di bawah KKTP: ' + bawah.slice(0, 2).join(', ') + (bawah.length > 2 ? ' dll.' : '')); skor += bawah.length * 2; }
      if (alasan.length) hasil.push({ id: mid, nama: namaMurid[mid] || '(murid)', alasan: alasan, skor: skor });
    });
    peta[kid].perhatianMurid = hasil.sort((a, b) => b.skor - a.skor).slice(0, 8);
  });

  // ---- Kesiapan rapor (semester aktif) ----
  const adaIsi = o => !!o && typeof o === 'object' && Object.keys(o).some(x => {
    const v = o[x];
    return v !== '' && v !== null && v !== undefined && !(typeof v === 'object' && !Object.keys(v).length);
  });
  const aktifSet = {};
  Object.keys(aktifIds).forEach(kid => aktifIds[kid].forEach(mid => { aktifSet[kid + '|' + mid] = true; }));
  const rp = {};
  const tandai = (kid, jenis, mid) => { rp[kid] = rp[kid] || {}; rp[kid][jenis] = rp[kid][jenis] || {}; rp[kid][jenis][mid] = true; };
  const periodeSama = r => String(r.Semester || 'Ganjil') === smt && !(r.TahunAjaran && taAktif && String(r.TahunAjaran) !== taAktif);
  [['koku', SHEET_NAMES.NILAI_KOKU, 'CapaianJson'], ['ekskul', SHEET_NAMES.NILAI_EKSKUL, 'NilaiJson']].forEach(def => {
    readSheetObjects_(ss, def[1], NILAI_HEADERS_[def[0]]).forEach(r => {
      const kid = String(r.KelasID || ''), mid = String(r.MuridID || '');
      if (!peta[kid] || !aktifSet[kid + '|' + mid] || !periodeSama(r)) return;
      if (adaIsi(parseJsonSafe_(r[def[2]], {}))) tandai(kid, def[0], mid);
    });
  });
  readSheetObjects_(ss, SHEET_NAMES.RAPOR_MURID, RAPOR_HEADERS_).forEach(r => {
    const kid = String(r.KelasID || ''), mid = String(r.MuridID || '');
    if (!peta[kid] || !aktifSet[kid + '|' + mid] || !periodeSama(r)) return;
    if (String(r.CatatanWali || '').trim()) tandai(kid, 'catatan', mid);
    if (String(r.Keputusan || '').trim()) tandai(kid, 'keputusan', mid);
    if (formatDateYMD_(r.TglSerah)) tandai(kid, 'serah', mid);
  });
  Object.keys(peta).forEach(kid => {
    const k = peta[kid];
    const cnt = j => Object.keys((rp[kid] || {})[j] || {}).length;
    const nk = normStr_(k.nama), ik = normStr_(kid);
    const adaItemKoku = itemsSemua.some(it => {
      if (!/koku/i.test(it.jenis)) return false;
      const rt = normStr_(it.rombelTerkait || '');
      return !it.rombelTerkait || (nk && rt.indexOf(nk) !== -1) || rt.indexOf(ik) !== -1;
    });
    k.rapor = { kokuAda: adaItemKoku || cnt('koku') > 0, koku: cnt('koku'), ekskul: cnt('ekskul'), catatan: cnt('catatan'), keputusan: cnt('keputusan'), serah: cnt('serah') };
  });

  // ---- Periode semester aktif (untuk kemajuan semester) ----
  const barisPeriode = readSheetObjects_(ss, SHEET_NAMES.TAHUN_AJARAN)
    .filter(r => String(r.Tahun || '').trim() === taAktif && String(r.Semester || 'Ganjil').trim() === smt)
    .sort((a, b) => (String(b.Status) === 'Aktif' ? 1 : 0) - (String(a.Status) === 'Aktif' ? 1 : 0))[0];
  const periode = barisPeriode ? { tglMulai: formatDateYMD_(barisPeriode.TglMulai), tglSelesai: formatDateYMD_(barisPeriode.TglSelesai) } : null;

  const totalMurid = Object.keys(peta).reduce((a, kid) => a + peta[kid].murid, 0);
  const backupTerakhir = totalMurid > 0 ? dashBackupTerakhir_(ss) : undefined;

  const perhatian = [];
  const add = (k, level, teks, menu) => perhatian.push({ kelasId: k ? k.id : '', kelas: k ? k.nama : '', level: level, teks: teks, menu: menu });
  rombel.forEach(r => {
    const k = peta[r.id];
    if (k.murid === 0) add(k, 'merah', 'Belum ada murid aktif di kelas ini', 'data-murid');
    else {
      if (k.fotoKurang > 0) add(k, 'kuning', k.fotoKurang + ' murid belum punya foto', 'data-murid');
    }
    if (!k.hariIni.jadwalAda) add(k, 'kuning', 'Jadwal semester ' + smt + ' belum disusun', 'penjadwalan');
    if (k.murid > 0 && k.nilai.mapel === 0) add(k, 'kuning', 'Belum ada mata pelajaran intrakurikuler untuk kelas ini', 'data-kurikuler');
    else if (k.nilai.pct !== null && k.nilai.pct < 100) add(k, 'info', 'Nilai intrakurikuler baru ' + k.nilai.pct + '% terisi', 'nilai-intra');
  });
  const rank = { merah: 0, kuning: 1, info: 2 };
  perhatian.sort((a, b) => rank[a.level] - rank[b.level]);

  const libur = String(settings.LiburKalender || '').split(',').map(x => x.trim())
    .filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x) && x.slice(0, 7) === bulanIni);

  return {
    hariIni: hariIni, namaHari: namaHari, bulan: bulanIni,
    taAktif: taAktif, semester: smt,
    totalMurid: totalMurid,
    kelas: rombel.map(r => peta[r.id]),
    perhatian: perhatian.slice(0, 15),
    ulangTahun: ulangTahun.slice(0, 6),
    libur: libur,
    periode: periode,
    backupTerakhir: (backupTerakhir === undefined ? -1 : backupTerakhir) // -1 = tidak diketahui
  };
}


/** Nomor HP -> format internasional tanpa tanda (628xxxx) untuk tautan WhatsApp; '' bila tidak valid. */
function dashNormHP_(v) {
  let d = String(v === null || v === undefined ? '' : v).replace(/\D/g, '');
  if (!d) return '';
  if (d.indexOf('62') !== 0) {
    if (d.charAt(0) === '0') d = '62' + d.slice(1);
    else if (d.charAt(0) === '8') d = '62' + d;
  }
  return (d.indexOf('62') === 0 && d.length >= 10 && d.length <= 15) ? d : '';
}

function simpanLiburKalender(bulan, daftar) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const map = getSettingsMap_(ss);
    const b = String(bulan || '').trim();
    if (!/^\d{4}-\d{2}$/.test(b)) throw new Error('Bulan tidak valid.');
    const lama = String(map.LiburKalender || '').split(',').map(x => x.trim()).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x) && x.slice(0, 7) !== b);
    const baru = (Array.isArray(daftar) ? daftar : []).map(x => String(x || '').trim()).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x) && x.slice(0, 7) === b);
    const semua = {};
    lama.concat(baru).forEach(x => { semua[x] = true; });
    map.LiburKalender = Object.keys(semua).sort().slice(-400).join(',');
    saveSettingsMap_(ss, map);
    return { ok: true, libur: baru };
  });
}
