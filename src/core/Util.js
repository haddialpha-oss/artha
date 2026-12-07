// ARTHA — core/Util

let SS_CACHE_ = null;
let TZ_CACHE_ = null;

function getTz_() {
  if (TZ_CACHE_) return TZ_CACHE_;
  try { TZ_CACHE_ = getSpreadsheet_().getSpreadsheetTimeZone(); } catch (e) {}
  TZ_CACHE_ = TZ_CACHE_ || Session.getScriptTimeZone() || 'Asia/Jakarta';
  return TZ_CACHE_;
}

function numOr_(v, d) {
  const n = Number(v);
  return (v === '' || v === null || v === undefined || isNaN(n)) ? d : n;
}

function normStr_(s) {
  if (s == null) return '';
  return String(s)
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

function eqNorm_(a, b) {
  return normStr_(a) === normStr_(b);
}

function withLock_(fn) {
  const lock = LockService.getUserLock();
  lock.waitLock(30000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function findRowById_(sh, id) {
  const last = sh.getLastRow();
  if (last < 2) return -1;
  const ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) return i + 2;
  }
  return -1;
}
