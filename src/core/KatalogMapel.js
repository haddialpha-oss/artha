// ARTHA — core/KatalogMapel
// Katalog mata pelajaran gabungan (asal: daftar bawaan ANGULA + ARUNDA).
// Dipakai gabungKatalogMapel_() untuk MENAMBAH nama yang belum ada di sheet MasterMapel.
// Tidak pernah menghapus atau mengubah baris yang sudah ada.

const KATALOG_MAPEL_ = [
  ['Pendidikan Agama Islam dan Budi Pekerti', 'Standar'],
  ['Pendidikan Agama Kristen dan Budi Pekerti', 'Standar'],
  ['Pendidikan Agama Katolik dan Budi Pekerti', 'Standar'],
  ['Pendidikan Agama Buddha dan Budi Pekerti', 'Standar'],
  ['Pendidikan Agama Hindu dan Budi Pekerti', 'Standar'],
  ['Pendidikan Agama Khonghucu dan Budi Pekerti', 'Standar'],
  ['Pendidikan Kepercayaan terhadap Tuhan Yang Maha Esa dan Budi Pekerti', 'Standar'],
  ['Pendidikan Pancasila', 'Standar'],
  ['Bahasa Indonesia', 'Standar'],
  ['Matematika', 'Standar'],
  ['Ilmu Pengetahuan Alam dan Sosial', 'Standar'],
  ['Ilmu Pengetahuan Alam', 'Standar'],
  ['Ilmu Pengetahuan Sosial', 'Standar'],
  ['Ilmu Pengetahuan Alam (Fisika, Kimia, Biologi)', 'Standar'],
  ['Ilmu Pengetahuan Sosial (Sosiologi, Ekonomi, Sejarah, Geografi)', 'Standar'],
  ['Bahasa Inggris', 'Standar'],
  ['Pendidikan Jasmani Olahraga dan Kesehatan', 'Standar'],
  ['Sejarah', 'Standar'],
  ['Seni Musik', 'Standar'],
  ['Seni Rupa', 'Standar'],
  ['Seni Teater', 'Standar'],
  ['Seni Tari', 'Standar'],
  ['Informatika', 'Standar'],
  ['Prakarya Budi Daya', 'Standar'],
  ['Prakarya Kerajinan', 'Standar'],
  ['Prakarya Rekayasa', 'Standar'],
  ['Prakarya Pengolahan', 'Standar'],
  ['Koding dan Kecerdasan Artifisial', 'Standar'],
  ['Matematika Tingkat Lanjut', 'Standar'],
  ['Fisika', 'Standar'],
  ['Kimia', 'Standar'],
  ['Biologi', 'Standar'],
  ['Geografi', 'Standar'],
  ['Sejarah Tingkat Lanjut', 'Standar'],
  ['Sosiologi', 'Standar'],
  ['Ekonomi', 'Standar'],
  ['Bahasa Indonesia Tingkat Lanjut', 'Standar'],
  ['Bahasa Inggris Tingkat Lanjut', 'Standar'],
  ['Bahasa Arab', 'Standar'],
  ['Bahasa Jepang', 'Standar'],
  ['Bahasa Jerman', 'Standar'],
  ['Bahasa Korea', 'Standar'],
  ['Bahasa Mandarin', 'Standar'],
  ['Bahasa Prancis', 'Standar'],
  ['Antropologi', 'Standar'],
  ['Prakarya dan Kewirausahaan', 'Standar'],
  ['Matematika (Wajib)', 'Standar'],
  ['Sejarah (Wajib)', 'Standar'],
  ['Prakarya', 'Standar'],
  ['Koding dan Kecerdasan Artifisial (pilihan)', 'Standar'],
  ['Muatan Lokal', 'Muatan Lokal'],
  ['Mata Pelajaran Peminatan / Pendalaman', 'Peminatan'],
  ['Kelompok MIPA', 'Peminatan'],
  ['Kelompok IPS', 'Peminatan'],
  ['Kelompok Bahasa & Budaya', 'Peminatan'],
  ['Konsentrasi Keahlian', 'Pilihan'],
  ['Kreativitas, Inovasi, dan Kewirausahaan', 'Pilihan'],
  ['Mata Pelajaran Pilihan', 'Pilihan'],
  ['Praktik Kerja Lapangan', 'Pilihan'],
  ['Program Kebutuhan Khusus', 'SLB'],
  ['Pengembangan orientasi, mobilitas, sosial, dan komunikasi (disabilitas netra)', 'SLB'],
  ['Pengembangan komunikasi, persepsi bunyi, dan irama (disabilitas rungu)', 'SLB'],
  ['Pengembangan diri (disabilitas intelektual)', 'SLB'],
  ['Pengembangan diri dan pengembangan gerak (disabilitas fisik)', 'SLB'],
  ['Pengembangan komunikasi, interaksi sosial, dan perilaku (disabilitas mental)', 'SLB'],
  ['Kelompok Keterampilan', 'Keterampilan'],
  ['Kelompok Keterampilan: Tata Busana', 'Keterampilan'],
  ['Kelompok Keterampilan: Tata Boga', 'Keterampilan'],
  ['Kelompok Keterampilan: Tata Kecantikan', 'Keterampilan'],
  ['Kelompok Keterampilan: Tata Gerha', 'Keterampilan'],
  ['Kelompok Keterampilan: Teknologi Informasi Komunikasi', 'Keterampilan'],
  ['Kelompok Keterampilan: Perbengkelan Sepeda Motor', 'Keterampilan'],
  ['Kelompok Keterampilan: Cetak Saring/Sablon', 'Keterampilan'],
  ['Kelompok Keterampilan: Seni Membatik', 'Keterampilan'],
  ['Kelompok Keterampilan: Suvenir', 'Keterampilan'],
  ['Kelompok Keterampilan: Budidaya Tanaman Hortikultura', 'Keterampilan'],
  ['Kelompok Keterampilan: Pijat/Akupresur', 'Keterampilan'],
  ['Kelompok Keterampilan: Teknik Penyiaran Radio', 'Keterampilan'],
  ['Kelompok Keterampilan: Seni Musik', 'Keterampilan'],
  ['Kelompok Keterampilan: Fotografi', 'Keterampilan'],
  ['Kelompok Keterampilan: Desain Grafis', 'Keterampilan'],
  ['Kelompok Keterampilan: Seni Tari', 'Keterampilan'],
  ['Kelompok Keterampilan: Seni Lukis', 'Keterampilan'],
  ['Kelompok Keterampilan: Elektronika Alat Rumah Tangga', 'Keterampilan'],
  ['Kelompok Keterampilan: Budidaya Perikanan', 'Keterampilan'],
  ['Kelompok Keterampilan: Budidaya Peternakan', 'Keterampilan'],
  ['Kelompok Keterampilan: Koding dan Kecerdasan Artifisial', 'Keterampilan'],
  ['Seni dan Budaya: Seni Musik', 'Standar'],
  ['Seni dan Budaya: Seni Rupa', 'Standar'],
  ['Seni dan Budaya: Seni Teater', 'Standar'],
  ['Seni dan Budaya: Seni Tari', 'Standar'],
  ['Muatan Lokal: Keminangkabauan', 'Muatan Lokal']
];

/** Kunci pembanding nama mapel: abaikan huruf besar, tanda baca, dan keterangan dalam kurung. */
function mapelKey_(nama) {
  return String(nama == null ? '' : nama)
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/&/g, ' dan ')
    .replace(/[,.;:\/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Tambahkan mapel katalog yang belum ada di sheet MasterMapel. Aman dipanggil berulang. */
function gabungKatalogMapel_(sh) {
  const last = sh.getLastRow();
  const ada = {};
  let maxNo = 0;
  if (last > 1) {
    sh.getRange(2, 1, last - 1, 2).getValues().forEach(r => {
      ada[mapelKey_(r[1])] = true;
      const m = String(r[0] || '').match(/^MP-(\d+)$/);
      if (m) maxNo = Math.max(maxNo, Number(m[1]));
    });
  }
  const baru = [];
  KATALOG_MAPEL_.forEach(item => {
    const key = mapelKey_(item[0]);
    if (!key || ada[key]) return;
    ada[key] = true;
    maxNo += 1;
    baru.push(['MP-' + (maxNo < 10 ? '0' + maxNo : maxNo), item[0], item[1], 'Sistem']);
  });
  if (baru.length > 0) sh.getRange(sh.getLastRow() + 1, 1, baru.length, 4).setValues(baru);
  return baru.length;
}
