// Only accept typed wardrobe data. Never import arbitrary storage keys.
function restoreWardrobe(data,storage) {
  const requireValue = ok => {if(!ok) throw Error('Invalid or incompatible móda backup.')}
  const text = x => typeof x==='string' && x.length<=8192
  const category = x => ['Dresses','Tops','Bottoms','Outerwear','Bags','Footwear','Watches','Sunglasses','Accessories','Other'].includes(x)
  const date = x => text(x)&&/^\d{4}-\d\d-\d\d$/.test(x)&&!isNaN(Date.parse(x))
  requireValue(data?.version===1 && date(data.day))
  const {catalog,photos,events,saved,favourites,packed} = data
  requireValue(catalog && typeof catalog==='object' && !Array.isArray(catalog))
  for(const [id,row] of Object.entries(catalog)){
    requireValue(/^([0-9]|1[0-7])$/.test(id))
    requireValue(row===null || Array.isArray(row)&&row.length===3&&category(row[2])&&row.every(x=>text(x)&&!/[<"]/.test(x)))
  }
  requireValue(Array.isArray(photos))
  for(const p of photos){
    if(p===null)continue
    requireValue(text(p.name)&&category(p.category)&&typeof p.src==='string')
    requireValue(Object.entries(p).every(([k,v])=>k==='src'||text(v)))
    requireValue(!p.url || /^https:\/\//i.test(p.url))
    requireValue(p.src===''?!!p.url:/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.src))
  }
  const ids = list => Array.isArray(list)&&list.every(i=>Number.isInteger(i)&&i>=0&&(i<18?catalog[i]!==null:!!photos[i-18]))
  requireValue(ids(favourites)&&ids(packed))
  requireValue(Array.isArray(events)&&events.every(e=>text(e?.name)&&date(e.date)&&text(e.time)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)&&ids(e.pieces)&&typeof e.worn==='boolean'))
  requireValue(Array.isArray(saved)&&saved.every(s=>text(s?.name)&&ids(s.ids)))
  const next={'drape-photos-v1':photos,'moda-catalog-v1':catalog,'moda-events-v3':events,'moda-looks-v2':saved,'moda-favourites-v1':favourites,['moda-packed-v3-'+data.day]:packed}
  for(const key of (storage.flush?Array.from({length:storage.length},(_,i)=>storage.key(i)):Object.keys(storage))){
    if(/^moda-packed-v3-\d{4}-\d\d-\d\d$/.test(key)&&!(key in next))next[key]=[]
  }
  const old=[]
  try{
    for(const [key,value] of Object.entries(next)){
      const previous=storage.getItem(key)
      storage.setItem(key,JSON.stringify(value))
      old.push([key,previous])
    }
  }catch(error){
    for(const [key,value] of old.reverse()){
      if(value===null)storage.removeItem(key)
      else storage.setItem(key,value)
    }
    throw Error('Could not restore. Check available device storage.')
  }
}

if(typeof document==='undefined')module.exports=restoreWardrobe
else document.addEventListener('click',e=>{
  const opener=e.target.closest('[data-backup]')
  if(!opener)return
  const data={}
  opener.closest('.closet').dispatchEvent(new CustomEvent('moda-export',{detail:data}))
  if(data.version!==1)return
  const dialog=document.createElement('dialog')
  dialog.setAttribute('aria-label','Wardrobe backup')
  dialog.style.cssText='width:min(92%,440px);border:none;border-radius:20px;padding:24px;color:#341e4c;font:15px/1.5 system-ui'
  dialog.innerHTML=`<form method="dialog"><button style="float:right">Close</button></form>
    <h2>Wardrobe backup</h2>
    <p>Includes photos, links, saved looks, favourites, events and today’s packing list. Keep this unencrypted copy private.</p>
    <p><a download="moda-wardrobe.json">Download backup</a></p>
    <label>Copy this backup or paste one from another device
    <textarea spellcheck="false" style="display:block;width:100%;height:95px;word-break:break-all"></textarea></label>
    <p><button id="selectData">Select all</button> <button id="restoreData">Restore backup</button></p>
    <input aria-label="Load backup file" type="file" accept=".json,application/json" style="max-width:100%">
    <p role="status"></p>`
  const field=dialog.querySelector('textarea'),status=dialog.querySelector('[role=status]')
  field.value=JSON.stringify(data)
  const url=URL.createObjectURL(new Blob([field.value],{type:'application/json'}))
  dialog.querySelector('a').href=url
  dialog.querySelector('#selectData').onclick=()=>{field.focus();field.select()}
  dialog.querySelector('input').onchange=async e=>{
    const file=e.target.files[0]
    if(!file)return
    if(file.size>16000000){status.textContent='File too large.';return}
    field.value=await file.text()
    status.textContent='File loaded. Select Restore backup to continue.'
  }
  dialog.querySelector('#restoreData').onclick=async()=>{
    try{
      const incoming=JSON.parse(field.value)
      if(!confirm('Replace this device’s wardrobe, saved looks, favourites, events and packing lists? Save the current backup first.'))return
      restoreWardrobe(incoming,localStorage)
      await localStorage.flush?.()
      location.reload()
    }catch(err){status.textContent=err instanceof SyntaxError?'Choose a valid JSON backup.':err.message}
  }
  dialog.onclose=()=>{URL.revokeObjectURL(url);dialog.remove()}
  document.body.append(dialog)
  dialog.showModal()
})
