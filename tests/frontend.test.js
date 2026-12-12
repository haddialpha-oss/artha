const {JSDOM}=require('jsdom');const fs=require('fs');
const R=require('path').join(__dirname,'..','src','html','js')+'/';
const strip=f=>fs.readFileSync(R+f,'utf8').replace('<script>','').replace('</script>','');
const calls=[];
// ---- server tiruan
let elemenDB=[{elemen:'Bilangan',cp:'CP bilangan'},{elemen:'Geometri',cp:'CP geometri'}];
let analisisResp={elemen:[{noEl:1,elemen:'Bilangan',cp:'CP bilangan',tpList:[{tp:'Menghitung',lingkupMateri:'Pecahan',noUrutTP:'1',tingkat:'V'}]},
  {noEl:2,elemen:'Geometri',cp:'CP geometri',tpList:[]}],
  yatim:[{noEl:3,elemen:'Statistika',cp:'CP lama',tpList:[{tp:'Membaca diagram',lingkupMateri:'Diagram',noUrutTP:'5',tingkat:'VI'}]}]};
const server={
 getDaftarMapelPerencanaan:()=>[{mapel:'Matematika',fase:'Fase C',tingkat:['V','VI'],guru:'Budi'}],
 getElemenCP:()=>elemenDB,
 saveElemenCP:(m,f,l)=>{calls.push(['saveElemenCP',m,f,JSON.stringify(l)]);elemenDB=l.map(x=>({...x}));return {items:elemenDB}},
 getAnalisisCP:()=>analisisResp,
 saveAnalisisCP:(m,f,g)=>{calls.push(['saveAnalisisCP',m,f,g]);return {count:g.reduce((a,e)=>a+e.tpList.length,0),data:{elemen:g.slice(0,2),yatim:[]}}}
};
const dom=new JSDOM('<!DOCTYPE html><body><div id="main"></div><div id="toast"></div></body>',{runScripts:'dangerously',pretendToBeVisual:true});
const w=dom.window;
w.google={script:{get run(){const h={};const o=new Proxy({},{get:(_,name)=>{
  if(name==='withSuccessHandler')return f=>{h.ok=f;return o};
  if(name==='withFailureHandler')return f=>{h.err=f;return o};
  return (...a)=>{setTimeout(()=>{try{h.ok&&h.ok(server[name](...a))}catch(e){h.err&&h.err(e)}},0)}}});return o}}};
w.eval(`
 var state={dashboard:{settings:{NamaSekolah:'SDN 01',JenisSekolah:'SD'}}};
 var TINGKAT_BY_FASE={'Fase C':['V','VI']};
 function esc(v){return v==null?'':String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
 function svg(n){return '<i>'+n+'</i>'} var TOASTS=[]; function toast(m){TOASTS.push(m)}
 var ALERTS=[]; function angulaAlert(m,t,ti){ALERTS.push([m,t,ti]);return Promise.resolve(true)}
 var CONFIRM_ANSWER=true; function angulaConfirm(){return Promise.resolve(CONFIRM_ANSWER)}
 var LAST_MENU=null; function selectMenu(id){LAST_MENU=id}
`);
for(const f of ['elemen-cp.html','analisis-cp.html']){const s=w.document.createElement('script');s.textContent=strip(f);w.document.body.appendChild(s);}
const S=()=>w.eval('cpState');
const sleep=()=>new Promise(r=>setTimeout(r,20));
let ok=0,gagal=0;const t=(n,c)=>{c?ok++:(gagal++,console.log('GAGAL:',n))};
const $=s=>w.document.querySelector(s),$$=s=>Array.from(w.document.querySelectorAll(s));
const type=(el,v)=>{el.value=v;el.dispatchEvent(new w.Event('input',{bubbles:true}))};
(async()=>{
 // ===== ELEMEN & CP =====
 w.renderElemenCP();await sleep();
 t('pemilih mapel tampil dengan 1 opsi + placeholder',$('#cpPilih').options.length===2);
 $('#cpPilih').value='Matematika|Fase C';$('#cpPilih').dispatchEvent(new w.Event('change'));await sleep();
 t('info fase & kelas tampil',/Fase C.*V, VI/.test($('#cpInfo').textContent));
 t('2 elemen dimuat ke tabel',$$('.cp-table tbody tr').length===2);
 t('prompt AI otomatis dibuat memuat nama sekolah & elemen',/SDN 01/.test($('#cpPromptBox').textContent)&&/Elemen 2: Geometri/.test($('#cpPromptBox').textContent));
 w.cpElTambah();await sleep();t('tambah elemen -> 3 baris',$$('.cp-table tbody tr').length===3);
 type($$('.cp-el-input')[2],'Data');type($$('.cp-cp-input')[2],'CP data');
 t('mengetik menandai dirty',S().dirty===true);
 w.cpElSimpan();await sleep();
 const sv=calls.find(c=>c[0]==='saveElemenCP');
 t('simpan mengirim 3 elemen dengan isi ketikan',sv&&JSON.parse(sv[3]).length===3&&JSON.parse(sv[3])[2].elemen==='Data');
 t('setelah simpan: dirty false & toast',S().dirty===false&&w.TOASTS.includes('Elemen & CP tersimpan.'));
 await w.cpElHapus(0);t('hapus (konfirmasi ya) -> 2 baris & dirty',$$('.cp-table tbody tr').length===2&&S().dirty);
 // guard pindah halaman
 w.CONFIRM_ANSWER=false;t('dirty + batal -> tidak boleh pindah',(await w.cpBolehTinggalkan_())===false&&S().dirty===true);
 w.CONFIRM_ANSWER=true;t('dirty + ya -> boleh pindah',(await w.cpBolehTinggalkan_())===true&&S().dirty===false);
 // batas 10
 S().elemen=Array.from({length:10},(_,i)=>({elemen:'E'+i,cp:'c'}));w.cpGambarElemen_();
 t('10 elemen: tombol tambah nonaktif',$$('.cp-actions button')[0].disabled===true);

 // ===== ANALISIS =====
 w.renderAnalisisCP();await sleep();
 $('#cpPilih').value='Matematika|Fase C';$('#cpPilih').dispatchEvent(new w.Event('change'));await sleep();
 t('statistik: 2 elemen, 2 TP, urutan 2/2',/2 elemen/.test($('#cpKerja').textContent)&&/2 TP/.test($('#cpKerja').textContent)&&/Urutan ATP 2\/2/.test($('#cpKerja').textContent));
 t('tingkat dropdown berisi V dan VI',$$('.cp-an-table select')[0].options.length===3);
 t('yatim ditampilkan',/Statistika/.test($('#cpKerja').textContent));
 // urut ganda
 const urut=$$('input.cp-urut');type(urut[1],'1');
 t('No urut ganda -> ditandai merah',$$('input.cp-urut.is-invalid').length>=2);
 w.cpAnSimpan();await sleep();
 t('simpan diblok bila urut tidak valid + peringatan',!calls.find(c=>c[0]==='saveAnalisisCP')&&w.ALERTS.length===1&&w.ALERTS[0][1]==='warning');
 type($$('input.cp-urut')[1],'1.5');t('desimal -> merah',$$('input.cp-urut.is-invalid').length===1);
 type($$('input.cp-urut')[1],'2');t('nomor unik -> bersih',$$('input.cp-urut.is-invalid').length===0);
 // pindahkan yatim ke elemen Geometri (indeks 1)
 const sel=$('#cpYatimTujuan0');sel.value='1';w.cpAnPindahYatim(0);await sleep();
 t('pindah yatim: kartu yatim hilang, TP masuk ke Geometri',!/Statistika/.test($('#cpKerja').textContent)&&S().analisis[1].tpList.length===1&&S().analisis[1].tpList[0].tp==='Membaca diagram');
 // tambah & hapus TP
 w.cpAnTambahTP('e',0);await sleep();t('tambah TP -> elemen 1 punya 2 TP',S().analisis[0].tpList.length===2);
 await w.cpAnHapusTP('e',0,1);t('hapus TP -> kembali 1',S().analisis[0].tpList.length===1);
 await w.cpAnHapusTP('e',0,0);t('hapus TP terakhir -> dikosongkan, baris tetap ada',S().analisis[0].tpList.length===1&&S().analisis[0].tpList[0].tp==='');
 // isi lagi lalu simpan
 type($$('textarea')[0],'Menghitung pecahan');type($$('input.cp-urut')[0],'7');
 w.cpAnSimpan();await sleep();
 const sa=calls.find(c=>c[0]==='saveAnalisisCP');
 t('simpan analisis mengirim elemen + TP ketikan',sa&&sa[3][0].tpList[0].tp==='Menghitung pecahan'&&String(sa[3][0].tpList[0].noUrutTP)==='7');
 t('setelah simpan: dirty false',S().dirty===false);
 // ===== KODE TP di halaman Analisis =====
 server.getAnalisisCP=()=>({elemen:[{noEl:1,elemen:'Bilangan',cp:'c',tpList:[{tp:'Menghitung',lingkupMateri:'',noUrutTP:'1',tingkat:'V'},{tp:'Membandingkan',lingkupMateri:'',noUrutTP:'2',tingkat:'V'}]},
   {noEl:2,elemen:'Geometri',cp:'c',tpList:[]}],yatim:[{noEl:3,elemen:'Lama',cp:'c',tpList:[{tp:'Sisa',lingkupMateri:'',noUrutTP:'9',tingkat:'VI'}]}]});
 w.cpMuatAnalisis_();await sleep();
 const kodeUI=()=>$$('#cpKerja .cp-kode').map(x=>x.textContent);
 t('kode TP: elemen 1 punya 1.1 dan 1.2; baris kosong elemen 2 belum berkode; baris yatim tanpa kode',kodeUI().join('|')==='1.1|1.2||');
 t('kode TP: lencana kode kosong tidak tampil (CSS :empty), baris tetap ada',$$('#cpKerja .cp-kode').length===4);
 const blank=$$('#cpKerja textarea[placeholder^="Tujuan"]')[2];
 type(blank,'TP pertama Geometri');
 t('kode TP: mengetik TP pada baris kosong elemen 2 langsung memberi kode 2.1',kodeUI().join('|')==='1.1|1.2|2.1|');
 type(blank,'   ');
 t('kode TP: mengosongkan kembali teks menghapus kodenya',kodeUI().join('|')==='1.1|1.2||');
 // baris kosong di antara TP tidak dinomori; nomor TP berlanjut (sama dengan dokumen ATP)
 w.eval("cpState.analisis[0].tpList.splice(1, 0, { tp: '', lingkupMateri: '', noUrutTP: '', tingkat: '' }); cpGambarAnalisis_()");
 t('kode TP: baris kosong di tengah dilewati (1.1, kosong, 1.2)',kodeUI().slice(0,3).join('|')==='1.1||1.2');
 // kode dua digit
 w.eval("cpState.analisis[1].tpList = Array.from({ length: 12 }, (_, i) => ({ tp: 'T' + (i + 1), lingkupMateri: '', noUrutTP: '', tingkat: '' })); cpGambarAnalisis_()");
 const k2=kodeUI();
 t('kode TP dua digit: TP ke-10 pada elemen 2 berkode "2.10" dan ke-12 "2.12"',k2.indexOf('2.10')!==-1&&k2.indexOf('2.12')!==-1&&k2.filter(x=>x==='2.1').length===1);
 t('kode TP: nomor elemen mengikuti Data Elemen & CP (noEl), bukan urutan tampil',(()=>{w.eval("cpState.analisis[0].noEl = 5; cpGambarAnalisis_()");return kodeUI()[0]==='5.1';})());

 // elemen kosong
 server.getAnalisisCP=()=>({elemen:[],yatim:[]});w.cpMuatAnalisis_();await sleep();
 t('tanpa Elemen&CP: ada tombol menuju Elemen & CP',/Isi Elemen/.test($('#cpKerja').textContent));
 // daftar mapel kosong
 server.getDaftarMapelPerencanaan=()=>[];w.renderAnalisisCP();await sleep();
 t('tanpa mapel Intrakurikuler: ada arahan ke Data Kurikuler',/Data Kurikuler/.test($('#cpIsi').textContent));
 // urutan & pengelompokan pemilih mapel
 server.getDaftarMapelPerencanaan=()=>[{mapel:'Bahasa Indonesia',fase:'Fase C',tingkat:['V']},{mapel:'Agama',fase:'Fase C',tingkat:['V']},{mapel:'Matematika',fase:'Fase D',tingkat:['VII']}];
 w.renderElemenCP();await sleep();
 const grup=$$('#cpPilih optgroup');
 t('pemilih mapel: dikelompokkan per fase (2 grup)',grup.length===2&&grup[0].label==='Fase C'&&grup[1].label==='Fase D');
 t('pemilih mapel: urutan = urutan input, bukan abjad',Array.from(grup[0].querySelectorAll('option')).map(o=>o.textContent).join()==='Bahasa Indonesia,Agama');
 // XSS
 S().daftar=[{mapel:'Mat<script>',fase:'Fase C',tingkat:[]}];
 t('nama mapel di-escape',!/<script>/.test(w.cpSelectorHtml_('x')));
 console.log(gagal===0?`SEMUA LULUS (${ok} pemeriksaan)`:`${gagal} GAGAL, ${ok} lulus`);
 process.exit(gagal?1:0);
})().catch(e=>{console.log('ERROR UJI:',e);process.exit(2)});
