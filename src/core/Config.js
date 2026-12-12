// ARTHA — core/Config

/**
 * ARTHA (All-Rounder Teacher Assistant) - Konfigurasi & konstanta
 * Selaras dengan frontend Index.txt + Index p2.txt
 */

const APP_VERSION = 'ARTHA 0.7.0';

const SHEET_NAMES = {
  SETTINGS: 'Settings',
  TAHUN_AJARAN: 'TahunAjaran',
  ROMBEL: 'Rombel',
  MURID: 'Murid',
  RIWAYAT_MURID: 'RiwayatMurid',
  KURIKULER: 'Kurikuler',
  PESERTA_MAPEL: 'PesertaMapel',
  PROGRAM_TAHUNAN: 'ProgramTahunan',
  PROGRAM_SEMESTER: 'ProgramSemester',
  ELEMEN_CP: 'ElemenCP',
  ANALISIS_CP: 'AnalisisCPATP',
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
 *   |_ ARTHA
 *        |_ ARTHA_database   (Google Sheet)
 *        |_ Folder foto
 * Semua dibuat di Google Drive guru yang membuka aplikasi (deploy: Execute as User accessing).
 */
const ARTHA_FOLDER_NAME_ = 'ARTHA';
const DB_FILE_NAME_ = 'ARTHA_database';
const FOTO_FOLDER_NAME_ = 'Folder foto';
