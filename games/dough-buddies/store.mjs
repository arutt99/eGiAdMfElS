// Saved art lives in IndexedDB: small pictures for the gallery, and the full dough behind each one.
// The dough in progress is kept next to them under the id "draft", which has no picture.
let db;
function open(){
 return db??=new Promise((ok,no)=>{
  const r=indexedDB.open('dough-buddies-gallery-v1',1);
  r.onupgradeneeded=()=>{for(let s of ['pictures','models'])r.result.createObjectStore(s,{keyPath:'id'})};
  r.onsuccess=()=>{const d=r.result;d.onclose=()=>{db=null};d.onversionchange=()=>{d.close();db=null};ok(d)};
  r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('Blocked'))
 })
}
async function run(mode,work){
 // iOS can drop the connection while the page sleeps, so one failure earns a fresh connection.
 for(let tries=0;;tries++)try{
  const base=await open();
  return await new Promise((ok,no)=>{
   const tx=base.transaction(['pictures','models'],mode),r=work(tx.objectStore('pictures'),tx.objectStore('models'));
   tx.oncomplete=()=>ok(r?.result);tx.onerror=tx.onabort=()=>no(tx.error)
  })
 }catch(e){db=null;if(tries||e?.name==='QuotaExceededError')throw e}
}
export const list=()=>run('readonly',pictures=>pictures.getAll());
export const read=id=>run('readonly',(_,models)=>models.get(id));
export const save=(model,card)=>run('readwrite',(pictures,models)=>{pictures.put(card);models.put(model)});
export const remove=id=>run('readwrite',(pictures,models)=>{pictures.delete(id);models.delete(id)});
export const saveDraft=draft=>run('readwrite',(_,models)=>{models.put({...draft,id:'draft'})});
export const readDraft=()=>read('draft');
