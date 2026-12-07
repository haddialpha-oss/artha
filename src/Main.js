// ARTHA — Main

function doGet() {
  const out = HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('ANGULA — Administrasi Guru & Wali Kelas')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  try {
    out.setFaviconUrl(FAVICON_URL_);
  } catch (e) {
    Logger.log('Favicon gagal dipasang: ' + e.message);
  }
  return out;
}

const FAVICON_URL_ = 'https://raw.githubusercontent.com/haddialpha-oss/angula-assets/main/logo.png';

/** Dipakai Index.html: <?!= include('html/js/murid'); ?> menyisipkan isi file partial. */
function include(file) {
  return HtmlService.createHtmlOutputFromFile(file).getContent();
}
