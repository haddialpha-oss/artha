// ARTHA — modul/Jurnal

function jurnalCleanEntries_(arr) {
  const src = Array.isArray(arr) ? arr : [];
  const out = [];
  src.forEach((e, i) => {
    if (!e || out.length >= 15) return;
    const x = {
      id: String(e.id || ('e' + Date.now() + '_' + i)).slice(0, 40),
      jam: String(e.jam || '').trim().slice(0, 20),
      mapel: String(e.mapel || '').trim().slice(0, 100),
      materi: String(e.materi || '').trim().slice(0, 400),
      kegiatan: String(e.kegiatan || '').trim().slice(0, 1000),
      catatan: String(e.catatan || '').trim().slice(0, 400)
    };
    if (x.jam || x.mapel || x.materi || x.kegiatan || x.catatan) out.push(x);
  });
  return out;
}

function getJurnalRowsMapped_(ss, kelasId) {
  const rows = readSheetObjects_(ss, SHEET_NAMES.JURNAL, JURNAL_HEADERS_);
  const out = [];
  rows.forEach(r => {
    if (kelasId && String(r.KelasID || '') !== String(kelasId)) return;
    out.push({
      id: String(r.ID || ''),
      kelasId: String(r.KelasID || ''),
      tahunAjaran: String(r.TahunAjaran || ''),
      semester: String(r.Semester || 'Ganjil'),
      tanggal: formatDateYMD_(r.Tanggal),
      entries: jurnalCleanEntries_(parseJsonSafe_(r.EntriesJson, [])),
      catatanUmum: String(r.CatatanUmum || ''),
      tindakLanjut: String(r.TindakLanjut || '')
    });
  });
  return out;
}

function getJurnalData(kelasId) {
  ensureSheetsInitialized_();
  const ss = getSpreadsheet_();
  const rombelList = getRombelList();
  let kid = String(kelasId || '').trim();
  if (!rombelList.some(r => r.id === kid)) kid = rombelList.length ? rombelList[0].id : '';

  // Presensi dipadatkan: hanya tanggal, murid, status (untuk ringkasan kehadiran di jurnal).
  const presensi = [];
  if (kid) {
    getPresensiListMapped_(ss).forEach(p => {
      if (p.kelasId === kid && p.muridId && p.status) {
        presensi.push({ tanggal: p.tanggal, muridId: p.muridId, status: p.status });
      }
    });
  }

  return {
    rombelList: rombelList,
    muridList: getMuridListMapped_(ss, true, rombelList),
    kelasId: kid,
    jurnalList: kid ? getJurnalRowsMapped_(ss, kid) : [],
    presensi: presensi,
    jadwalList: kid ? getPenjadwalanListMapped_(ss).filter(j => j.kelasId === kid) : []
  };
}

/**
 * Simpan (upsert) jurnal satu rombel + satu tanggal.
 * Jika entri, catatan umum, dan tindak lanjut semuanya kosong, jurnal tanggal itu dihapus.
 */
function saveJurnalKelas(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const sh = getOrCreateSheet_(ss, SHEET_NAMES.JURNAL, JURNAL_HEADERS_);
    const nCol = JURNAL_HEADERS_.length;

    const kelasId = String(payload.kelasId || '').trim();
    const tanggal = formatDateYMD_(payload.tanggal);
    if (!kelasId) throw new Error('Rombel belum dipilih.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) throw new Error('Tanggal tidak valid.');

    const entries = jurnalCleanEntries_(payload.entries);
    const catatanUmum = String(payload.catatanUmum || '').trim().slice(0, 2000);
    const tindakLanjut = String(payload.tindakLanjut || '').trim().slice(0, 2000);
    const id = 'JRN-' + kelasId + '-' + tanggal;
    const row = findRowById_(sh, id);
    const kosong = entries.length === 0 && !catatanUmum && !tindakLanjut;

    if (kosong) {
      if (row > 0) sh.deleteRow(row);
    } else {
      const values = [
        id, kelasId, String(payload.tahunAjaran || '').trim(),
        String(payload.semester || 'Ganjil').trim(), tanggal,
        JSON.stringify(entries), catatanUmum, tindakLanjut, new Date().toISOString()
      ];
      const target = row > 0 ? row : sh.getLastRow() + 1;
      const rng = sh.getRange(target, 1, 1, nCol);
      rng.setNumberFormat('@'); // semua teks: tanggal tidak bergeser, isian berawalan "=" tidak jadi rumus
      rng.setValues([values]);
    }

    return {
      kelasId: kelasId,
      tanggal: tanggal,
      tersimpan: !kosong,
      jurnalList: getJurnalRowsMapped_(ss, kelasId)
    };
  });
}

/* ================= KELENGKAPAN KURIKULER ================= */
