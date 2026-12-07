// ARTHA — core/Config

/**
 * ANGULA - Backend Google Apps Script (Code.gs)
 * Selaras dengan frontend Index.txt + Index p2.txt
 */

const APP_VERSION = 'Tahap 5.2';

const SHEET_NAMES = {
  SETTINGS: 'Settings',
  TAHUN_AJARAN: 'TahunAjaran',
  ROMBEL: 'Rombel',
  MURID: 'Murid',
  RIWAYAT_MURID: 'RiwayatMurid',
  KURIKULER: 'Kurikuler',
  MASTER_MAPEL: 'MasterMapel',
  PENGORGANISASIAN: 'Pengorganisasian',
  PENJADWALAN: 'Penjadwalan',
  PRESENSI: 'Presensi',
  KAIH: 'KAIH7',
  JURNAL: 'JurnalKelas',
  TP_INTRA: 'TPIntrakurikuler',
  DPL_KOKU: 'DPLKokurikuler',
  KOMP_EKSKUL: 'KompetensiEkskul',
  NILAI_INTRA: 'NilaiIntrakurikuler',
  NILAI_KOKU: 'NilaiKokurikuler',
  NILAI_EKSKUL: 'NilaiEkstrakurikuler',
  RAPOR_MURID: 'RaporMurid'
};

/* ================= WORKSPACE PER GURU (multi-tenant) =================
 * 💝_WISNU_untuk_GURU_INDONESIA
 *   |_ ANGULA
 *        |_ Angula_database   (Google Sheet)
 *        |_ Folder foto
 * Semua dibuat di Google Drive guru yang membuka aplikasi (deploy: Execute as User accessing).
 */
const ANGULA_FOLDER_NAME_ = 'ANGULA';
const DB_FILE_NAME_ = 'Angula_database';
const FOTO_FOLDER_NAME_ = 'Folder foto';
