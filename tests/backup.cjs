const test=require('node:test')
const assert=require('node:assert/strict')
const restore=require('../web/backup.js')
const valid={version:1,day:'2026-12-19',catalog:{1:null},photos:[null,{name:'Boots',src:'data:image/jpeg;base64,YQ==',category:'Footwear'}],favourites:[19],events:[{name:'Office',date:'2026-12-19',time:'09:00',worn:false,pieces:[0,19]}],saved:[{name:'Boots',ids:[19]}],packed:[19]}
function mock(){
 const map=new Map([['moda-catalog-v1','{}']])
 return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
}
test('restore preserves stable IDs and references',()=>{
 const storage=mock()
 restore(valid,storage)
 assert.deepEqual(JSON.parse(storage.getItem('moda-events-v3')),valid.events)
 assert.deepEqual(JSON.parse(storage.getItem('moda-looks-v2')),valid.saved)
})
test('reject missing IDs, invalid markup and non-image data before writing',()=>{
 for(const patch of [{favourites:[1]},{packed:[18]},{catalog:{0:['<img>','x','Bags']}},{photos:[null,{...valid.photos[1],src:'data:text/html,Hi'}]}]){
  const s=mock()
  assert.throws(()=>restore({...valid,...patch},s))
  assert.equal(s.map.size,1)
 }
})
test('quota failure rolls back previous writes',()=>{
 const s=mock(),set=s.setItem
 s.setItem=(k,v)=>{if(k==='moda-events-v3')throw Error();set(k,v)}
 assert.throws(()=>restore(valid,s))
 assert.deepEqual(s.map,mock().map)
})
