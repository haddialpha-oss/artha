// ARTHA — core/Media

function getOrCreateDriveFolder_(ss) {
  const props = PropertiesService.getUserProperties();
  const tersimpan = wisnuFolderAktif(props.getProperty('ANGULA_MEDIA_FOLDER_ID'));
  if (tersimpan) return tersimpan;
  const folder = wisnuEnsureSubFolder(wisnuEnsureAppFolder(ANGULA_FOLDER_NAME_), FOTO_FOLDER_NAME_);
  props.setProperty('ANGULA_MEDIA_FOLDER_ID', folder.getId());
  return folder;
}

/* Cache gambar Drive.
 * Satu entri CacheService maksimal 100.000 karakter, sedangkan data URL gambar hampir selalu
 * lebih besar dari itu. Karena itu data URL dipecah menjadi potongan < 90.000 karakter, lalu
 * disatukan lagi saat dibaca, supaya gambar tidak perlu diunduh & di-encode ulang setiap request.
 */
const IMG_CACHE_PART_ = 90000;
const IMG_CACHE_MAX_ = 1200000; // data URL lebih besar dari ini tidak di-cache

function imgCacheGet_(key) {
  const cache = CacheService.getUserCache();
  const meta = cache.get(key + '__n');
  if (meta === null || meta === undefined) return null;
  if (meta === '!') return '';
  const n = Number(meta);
  if (!n || isNaN(n) || n < 1) return null;
  const keys = [];
  for (let i = 0; i < n; i++) keys.push(key + '__' + i);
  const parts = cache.getAll(keys);
  let out = '';
  for (let i = 0; i < n; i++) {
    const v = parts[key + '__' + i];
    if (v === undefined || v === null) return null;
    out += v;
  }
  return out;
}

function imgCachePut_(key, value) {
  if (!value || value.length > IMG_CACHE_MAX_) return false;
  const cache = CacheService.getUserCache();
  const n = Math.ceil(value.length / IMG_CACHE_PART_);
  for (let i = 0; i < n; i++) {
    cache.put(key + '__' + i, value.substr(i * IMG_CACHE_PART_, IMG_CACHE_PART_), 21600);
  }
  cache.put(key + '__n', String(n), 21600);
  return true;
}

function imgCacheClear_(key) {
  const cache = CacheService.getUserCache();
  let n = 0;
  try { n = Number(cache.get(key + '__n')) || 0; } catch (e) {}
  const keys = [key + '__n'];
  for (let i = 0; i < n; i++) keys.push(key + '__' + i);
  try { cache.removeAll(keys); } catch (e) {}
}

function driveFileToDataUrl_(fileId, fallbackMime) {
  if (!fileId) return '';
  const ck = 'imgcache_' + fileId;
  try {
    const hit = imgCacheGet_(ck);
    if (hit !== null) return hit;
  } catch (e) {}
  try {
    const file = DriveApp.getFileById(fileId);
    const blob = file.getBlob();
    const mime = blob.getContentType() || fallbackMime || 'image/png';
    const url = 'data:' + mime + ';base64,' + Utilities.base64Encode(blob.getBytes());
    try { imgCachePut_(ck, url); } catch (e) {}
    return url;
  } catch (e) {
    // Tandai gagal agar file yang tidak bisa dibaca tidak dicoba ulang terus-menerus.
    try { CacheService.getUserCache().put(ck + '__n', '!', 21600); } catch (e2) {}
    return '';
  }
}

/** Target unggahan media di Profil: kunci Settings untuk ID file Drive dan URL (data URL) pratinjau. */
const MEDIA_TARGETS_ = {
  logo:        { id: 'LogoFileId',        url: 'LogoUrl',        mime: 'image/png' },
  logoDinas:   { id: 'LogoDinasFileId',   url: 'LogoDinasUrl',   mime: 'image/png' },
  logoTutWuri: { id: 'LogoTutWuriFileId', url: 'LogoTutWuriUrl', mime: 'image/png' },
  fotoGuru:    { id: 'FotoGuruFileId',    url: 'FotoGuruUrl',    mime: 'image/jpeg' },
  ttdGuru:     { id: 'TtdGuruFileId',     url: 'TtdGuruUrl',     mime: 'image/png' }
};

function hydrateSettingsMedia_(settings) {
  Object.keys(MEDIA_TARGETS_).forEach(t => {
    const m = MEDIA_TARGETS_[t];
    if (settings[m.id]) {
      const u = driveFileToDataUrl_(settings[m.id], m.mime);
      if (u) settings[m.url] = u;
    }
  });
  return settings;
}

function deleteDriveFileSafe_(fileId) {
  if (!fileId) return;
  try { imgCacheClear_('imgcache_' + fileId); } catch (e) {}
  try {
    DriveApp.getFileById(fileId).setTrashed(true);
  } catch (e) {}
}

function saveBase64Media_(ss, prefix, fileName, mimeType, dataBase64, oldFileId) {
  const bytes = Utilities.base64Decode(dataBase64);
  const ext = (mimeType && mimeType.indexOf('png') !== -1) ? '.png'
    : (mimeType && mimeType.indexOf('webp') !== -1) ? '.webp' : '.jpg';
  const cleanName = prefix + '_' + Date.now() + ext;
  const blob = Utilities.newBlob(bytes, mimeType || 'image/png', cleanName);
  const folder = getOrCreateDriveFolder_(ss);
  const file = folder.createFile(blob);
  if (oldFileId) deleteDriveFileSafe_(oldFileId);
  const fileId = file.getId();
  const dataUrl = 'data:' + (mimeType || 'image/png') + ';base64,' + Utilities.base64Encode(bytes);
  return { fileId: fileId, url: dataUrl };
}

function uploadFile(payload) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const current = getSettingsMap_(ss);
    const target = payload && payload.target;
    const m = MEDIA_TARGETS_[target];
    if (!m) throw new Error('Target unggahan tidak valid.');
    if (!payload.dataBase64) throw new Error('File kosong.');
    const saved = saveBase64Media_(ss, target, payload.fileName, payload.mimeType, payload.dataBase64, current[m.id]);
    current[m.id] = saved.fileId;
    current[m.url] = '';
    saveSettingsMap_(ss, current);
    return { url: saved.url, fileId: saved.fileId };
  });
}

function hapusFile(target) {
  return withLock_(() => {
    ensureSheetsInitialized_();
    const ss = getSpreadsheet_();
    const current = getSettingsMap_(ss);
    const m = MEDIA_TARGETS_[target];
    if (m) {
      deleteDriveFileSafe_(current[m.id]);
      current[m.id] = '';
      current[m.url] = '';
    }
    saveSettingsMap_(ss, current);
    return hydrateSettingsMedia_(current);
  });
}

/* ================= DASHBOARD ================= */

/**
 * PEMULIHAN: jalankan sekali dari editor Apps Script (pilih fungsi ini, klik Run).
 * Mengaitkan kembali file logo / foto guru / TTD terbaru di folder Drive ke Settings.
 */
function pulihkanMedia() {
  const ss = getSpreadsheet_();
  const folder = getOrCreateDriveFolder_(ss);
  const latest = {};
  const it = folder.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    const n = f.getName();
    Object.keys(MEDIA_TARGETS_).forEach(pre => {
      if (n.indexOf(pre + '_') === 0 && (!latest[pre] || f.getDateCreated() > latest[pre].getDateCreated())) latest[pre] = f;
    });
  }
  const s = getSettingsMap_(ss);
  Object.keys(MEDIA_TARGETS_).forEach(pre => {
    if (latest[pre]) s[MEDIA_TARGETS_[pre].id] = latest[pre].getId();
  });
  saveSettingsMap_(ss, s);
  Logger.log('Dipulihkan: ' + JSON.stringify(Object.keys(latest)));
}
