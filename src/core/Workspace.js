// ARTHA — core/Workspace

/** Dipanggil frontend saat start: { ready, email }. */
function getSetupStatus() {
  let email = '';
  try { email = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail() || ''; } catch (e) {}
  try {
    getSpreadsheet_();
    return { ready: true, email: email };
  } catch (e) {
    if (String(e && e.message) === 'WORKSPACE_BELUM_SIAP') return { ready: false, email: email };
    throw e;
  }
}

/** Tombol "Aktifkan ARTHA": cek / buat folder + database. Aman dijalankan berulang. */
function setupWorkspace() {
  return withLock_(() => {
    const props = PropertiesService.getUserProperties();
    const root = wisnuEnsureParentFolder();
    const appFolder = wisnuEnsureSubFolder(root, ARTHA_FOLDER_NAME_);
    const fotoFolder = wisnuEnsureSubFolder(appFolder, FOTO_FOLDER_NAME_);
    props.setProperty('ARTHA_MEDIA_FOLDER_ID', fotoFolder.getId());

    // Database: pakai yang sudah ada di folder ARTHA, kalau belum ada buat baru.
    let ss = null;
    let baru = false;
    const files = appFolder.getFilesByName(DB_FILE_NAME_);
    while (files.hasNext()) {
      const f = files.next();
      if (f.getMimeType() === MimeType.GOOGLE_SHEETS && !f.isTrashed()) { ss = SpreadsheetApp.openById(f.getId()); break; }
    }
    if (!ss) {
      ss = SpreadsheetApp.create(DB_FILE_NAME_);
      DriveApp.getFileById(ss.getId()).moveTo(appFolder);
      try { ss.setSpreadsheetTimeZone('Asia/Jakarta'); } catch (e) {}
      baru = true;
    }
    props.setProperty('SPREADSHEET_ID', ss.getId());

    SS_CACHE_ = null;
    TZ_CACHE_ = null;
    ensureSheetsInitialized_();

    if (baru) {
      // Buang sheet bawaan kosong ("Sheet1"/"Sheet1") dari spreadsheet baru.
      const perlu = {};
      requiredSheetNames_().forEach(n => { perlu[n] = true; });
      const ss2 = getSpreadsheet_();
      ss2.getSheets().forEach(sh => {
        if (!perlu[sh.getName()] && sh.getLastRow() === 0 && ss2.getSheets().length > 1) {
          try { ss2.deleteSheet(sh); } catch (e) {}
        }
      });
    }
    return {
      ok: true,
      baru: baru,
      folderUrl: appFolder.getUrl(),
      databaseUrl: ss.getUrl()
    };
  });
}

const WISNU_PARENT_NAME = '💝_WISNU_untuk_GURU_INDONESIA';
const WISNU_PARENT_PROP = 'WISNU_PARENT_FOLDER_ID';

function wisnuFolderAktif(id) {
  if (!id) return null;
  try {
    const f = DriveApp.getFolderById(id);
    return f.isTrashed() ? null : f;
  } catch (e) {
    return null;
  }
}

/** Folder induk: cek ID tersimpan -> cari di My Drive -> cari milik sendiri di seluruh Drive -> buat baru. */
function wisnuEnsureParentFolder() {
  const props = PropertiesService.getUserProperties();
  const tersimpan = wisnuFolderAktif(props.getProperty(WISNU_PARENT_PROP));
  if (tersimpan) return tersimpan;

  let folder = null;
  const diRoot = DriveApp.getRootFolder().getFoldersByName(WISNU_PARENT_NAME);
  if (diRoot.hasNext()) folder = diRoot.next();

  if (!folder) {
    // Mungkin sudah dipindah guru ke folder lain: cari yang dimiliki guru itu sendiri
    // (abaikan folder bernama sama yang hanya dibagikan orang lain).
    const saya = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
    const semua = DriveApp.getFoldersByName(WISNU_PARENT_NAME);
    while (semua.hasNext()) {
      const f = semua.next();
      let pemilik = '';
      try { pemilik = String(f.getOwner().getEmail() || '').toLowerCase(); } catch (e) {}
      if (!f.isTrashed() && pemilik && pemilik === saya) { folder = f; break; }
    }
  }
  if (!folder) folder = DriveApp.createFolder(WISNU_PARENT_NAME);
  props.setProperty(WISNU_PARENT_PROP, folder.getId());
  return folder;
}

/** Subfolder langsung di dalam `parent`; dibuat jika belum ada. */
function wisnuEnsureSubFolder(parent, nama) {
  const it = parent.getFoldersByName(nama);
  return it.hasNext() ? it.next() : parent.createFolder(nama);
}

/** Folder aplikasi di bawah folder induk, mis. wisnuEnsureAppFolder('ARTHA'). */
function wisnuEnsureAppFolder(namaApp) {
  return wisnuEnsureSubFolder(wisnuEnsureParentFolder(), namaApp);
}
