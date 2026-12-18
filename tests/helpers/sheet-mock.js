// Sheet tiruan di memori yang meniru Google Sheets saat setValues pada sel berformat OTOMATIS:
//   teks berisi angka saja  -> bilangan   ("000123" -> 123, "1E5" -> 100000: nol di depan hilang)
//   teks berformat tanggal  -> Date       ("1/2", "2026-12-09")
//   teks berawalan "="      -> rumus      (bukan teks asli lagi)
// Kolom yang formatnya diset teks lewat setNumberFormat('@') SEBELUM diisi disimpan apa adanya.
// Uji sebelumnya memakai sheet yang menyimpan semuanya apa adanya, sehingga bug konversi ini lolos.
function koersi(v) {
  if (typeof v !== 'string') return v;
  const s = v.trim();
  if (s === '') return v;
  if (s.charAt(0) === '=') return { rumus: s };
  if (/^[+-]?\d+([.,]\d+)?([eE][+-]?\d+)?$/.test(s)) return Number(s.replace(',', '.'));
  if (/^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(s) || /^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date('2000-01-01T00:00:00Z');
  return v;
}

function mk(h) {
  return {
    h, rows: [], fmt: {},
    getLastRow() { return this.rows.length + 1; },
    appendRow(x) { this.rows.push(x.map((c, j) => (this.fmt[j + 1] === '@' ? c : koersi(c)))); },
    deleteRow(r) { this.rows.splice(r - 2, 1); },
    getRange(r, c, n, m) {
      const s = this; const lebar = m || 1;
      return {
        getValues: () => s.rows.slice(r - 2, r - 2 + n).map(x => x.slice(c - 1, c - 1 + lebar)),
        setValues: v => v.forEach((x, i) => {
          const baris = (s.rows[r - 2 + i] || []).slice();
          x.forEach((cell, j) => { baris[c - 1 + j] = s.fmt[c + j] === '@' ? cell : koersi(cell); });
          s.rows[r - 2 + i] = baris;
        }),
        clearContent: () => { s.rows.splice(r - 2, n); },
        setNumberFormat(f) { for (let j = 0; j < lebar; j++) s.fmt[c + j] = f; return this; }
      };
    }
  };
}
module.exports = { mk, koersi };
