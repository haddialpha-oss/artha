const fs=require('fs');const R=require('path').join(__dirname,'..','src')+'/';
// ---- GAS tiruan
const H_E=['ID','NamaMapel','Fase','NoElemen','Elemen','CP','UpdatedAt'];
const H_A=['ID','NamaMapel','Fase','NoElemen','Elemen','CP','TP','LingkupMateri','NoUrutTP','Tingkat','UpdatedAt'];
function mkSheet(h){return{h,rows:[],getLastRow(){return this.rows.length+1},getRange(r,c,n,m){const s=this;return{
 getValues:()=>s.rows.slice(r-2,r-2+n).map(x=>x.slice(c-1,c-1+m)),
 setValues:v=>{v.forEach((x,i)=>s.rows[r-2+i]=x.slice())},
 clearContent:()=>{s.rows.splice(r-2,n)}}}}}
const SH={ElemenCP:mkSheet(H_E),AnalisisCPATP:mkSheet(H_A)};
const src=['core/Util.js','modul/PerencanaanCP.js'].map(f=>fs.readFileSync(R+f,'utf8')).join('\n')
 + fs.readFileSync(R+'core/Database.js','utf8').match(/function replaceRowsByKey_[\s\S]*$/)[0];
const ctx=`
const SHEET_NAMES={ELEMEN_CP:'ElemenCP',ANALISIS_CP:'AnalisisCPATP'};
const LockService={getUserLock:()=>({waitLock(){},releaseLock(){}})};
function ensureSheetsInitialized_(){} function getSpreadsheet_(){return {}}
function getOrCreateSheet_(ss,name){return SH[name]}
function readSheetObjects_(ss,name,h){const s=SH[name];return s.rows.map(r=>{const o={};s.h.forEach((k,i)=>o[k]=r[i]);return o})}
function getKurikulerItemsMapped_(){return KUR}
`;
const KUR=[{jenis:'Intrakurikuler',namaKurikuler:'Matematika',fase:'Fase C',tingkat:'V',guruMapel:'Budi'},
 {jenis:'Intrakurikuler',namaKurikuler:'Matematika',fase:'Fase C',tingkat:'VI'},
 {jenis:'Intrakurikuler',namaKurikuler:'Bahasa Indonesia',fase:'Fase A',tingkat:'I'},
 {jenis:'Kokurikuler',namaKurikuler:'P5',fase:'Fase C'},{jenis:'Intrakurikuler',namaKurikuler:'Kosong',fase:''}];
const api=new Function('SH','KUR',ctx+src+';return {getDaftarMapelPerencanaan,getElemenCP,saveElemenCP,getAnalisisCP,saveAnalisisCP,cpGabungAnalisis_};')(SH,KUR);
let ok=0,gagal=0;const t=(n,c)=>{c?ok++:(gagal++,console.log('GAGAL:',n))};
const err=f=>{try{f();return null}catch(e){return e.message}};

const d=api.getDaftarMapelPerencanaan();
t('daftar mapel hanya Intrakurikuler berfase, digabung per fase',d.length===2&&d[0].mapel==='Bahasa Indonesia'&&d[1].tingkat.join()==='V,VI');
t('elemen kosong di awal',api.getElemenCP('Matematika','Fase C').length===0);
t('simpan elemen',api.saveElemenCP('Matematika','Fase C',[{elemen:'Bilangan',cp:'CP bilangan'},{elemen:'Geometri',cp:'CP geometri'},{elemen:'Data',cp:'CP data'}]).items.length===3);
t('fase "C" dan nama beda kapital cocok ke kunci yang sama',api.getElemenCP('matematika','C').length===3);
t('mapel lain tidak tercampur',(api.saveElemenCP('Bahasa Indonesia','Fase A',[{elemen:'Menyimak',cp:'x'}]),api.getElemenCP('Matematika','Fase C').length===3&&SH.ElemenCP.rows.length===4));
t('tolak > 10 elemen',/Maksimal 10/.test(err(()=>api.saveElemenCP('Matematika','Fase C',Array.from({length:11},(_,i)=>({elemen:'E'+i,cp:'c'}))))));
t('tolak CP kosong',/belum diisi/.test(err(()=>api.saveElemenCP('Matematika','Fase C',[{elemen:'A',cp:''}]))));
t('data lama utuh setelah simpan ditolak',api.getElemenCP('Matematika','Fase C').length===3);

// analisis
let a=api.getAnalisisCP('Matematika','Fase C');
t('analisis: elemen dari ElemenCP, TP kosong',a.elemen.length===3&&a.elemen[0].tpList.length===0&&a.yatim.length===0);
const grp=a.elemen.map(e=>({noEl:e.noEl,elemen:e.elemen,cp:e.cp,tpList:[]}));
grp[0].tpList=[{tp:'Menghitung',lingkupMateri:'Pecahan',noUrutTP:'2',tingkat:'V'},{tp:'Membandingkan',lingkupMateri:'Desimal',noUrutTP:'1',tingkat:'V'},{tp:'',lingkupMateri:'',noUrutTP:'',tingkat:''}];
grp[1].tpList=[{tp:'Mengenal bangun',lingkupMateri:'Bangun datar',noUrutTP:'3',tingkat:'VI'}];
let r=api.saveAnalisisCP('Matematika','Fase C',grp);
t('simpan analisis: baris kosong dibuang (3 TP)',r.count===3);
t('tolak No Urut ganda',/dipakai lebih dari sekali/.test(err(()=>{grp[1].tpList[0].noUrutTP='2';api.saveAnalisisCP('Matematika','Fase C',grp)})));
grp[1].tpList[0].noUrutTP='3';
t('tolak No Urut 0 / desimal',/bulat positif/.test(err(()=>{grp[1].tpList[0].noUrutTP='1.5';api.saveAnalisisCP('Matematika','Fase C',grp)})));
grp[1].tpList[0].noUrutTP='3';
t('tolak TP kosong tapi ada lingkup',/kosong/.test(err(()=>{grp[1].tpList.push({tp:'',lingkupMateri:'x',noUrutTP:'',tingkat:''});api.saveAnalisisCP('Matematika','Fase C',grp)})));
grp[1].tpList.pop();
t('data analisis tetap 3 baris setelah penolakan',SH.AnalisisCPATP.rows.length===3);

// ganti nama elemen -> TP TIDAK menempel otomatis; muncul sebagai yatim (guru yang memindahkan)
api.saveElemenCP('Matematika','Fase C',[{elemen:'Bilangan dan Operasi',cp:'CP bilangan baru'},{elemen:'Geometri',cp:'CP geometri'},{elemen:'Data',cp:'CP data'}]);
a=api.getAnalisisCP('Matematika','Fase C');
t('ganti nama: TP jadi yatim, tidak hilang',a.yatim.length===1&&a.yatim[0].elemen==='Bilangan'&&a.yatim[0].tpList.length===2);
t('ganti nama: elemen baru tidak mewarisi TP diam-diam',a.elemen[0].tpList.length===0);
t('Geometri tetap cocok (nama sama)',a.elemen[1].tpList.length===1);
// nama dikembalikan -> menempel lagi, CP mengikuti Data Elemen&CP
api.saveElemenCP('Matematika','Fase C',[{elemen:'bilangan',cp:'CP terbaru'},{elemen:'Geometri',cp:'CP geometri'},{elemen:'Data',cp:'CP data'}]);
a=api.getAnalisisCP('Matematika','Fase C');
t('nama sama (beda kapital): TP kembali menempel',a.elemen[0].tpList.length===2&&a.yatim.length===0);
t('CP terbaru dari Elemen&CP, bukan salinan lama',a.elemen[0].cp==='CP terbaru');
// hapus Geometri -> TP-nya yatim; Data (bergeser ke no 2) TIDAK mengambilnya
api.saveElemenCP('Matematika','Fase C',[{elemen:'bilangan',cp:'CP terbaru'},{elemen:'Data',cp:'CP data'}]);
a=api.getAnalisisCP('Matematika','Fase C');
t('hapus elemen: TP jadi yatim',a.yatim.length===1&&a.yatim[0].elemen==='Geometri'&&a.yatim[0].tpList.length===1);
t('elemen Data (nomor bergeser) tidak salah ambil TP Geometri',a.elemen[1].tpList.length===0);
// simpan tanpa yatim -> terhapus & tabel menyusut
r=api.saveAnalisisCP('Matematika','Fase C',a.elemen);
t('buang yatim: baris berkurang & tabel menyusut',r.count===2&&SH.AnalisisCPATP.rows.length===2&&r.data.yatim.length===0);
console.log(gagal===0?`SEMUA LULUS (${ok} pemeriksaan)`:`${gagal} GAGAL, ${ok} lulus`);
