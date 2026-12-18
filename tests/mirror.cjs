const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const script=fs.readFileSync('ios/Moda.swift','utf8').split('let script = """').at(-1).split('"""')[0]
function boot(initial){
  class Storage {
    setItem(k,v){this[k]=v}
    getItem(k){return this[k]??null}
    removeItem(k){delete this[k]}
    clear(){for(const k of Object.keys(this))delete this[k]}
  }
  const store=new Storage(),messages=[]
  const source=script.replace(/const backup = .*;/,'const backup = '+JSON.stringify(initial)+';')
  vm.runInNewContext(source,{Storage,queueMicrotask,window:{localStorage:store,webkit:{messageHandlers:{wardrobe:{postMessage:m=>messages.push({...m})}}}}})
  return {store,messages}
}
test('iOS mirror only sends final state after a transaction and rollback',async()=>{
 const {store,messages}=boot({'moda-events-v3':'[]','moda-favourites-v1':'[1]'})
 await Promise.resolve()
 store.removeItem('moda-favourites-v1')
 store.setItem('moda-events-v3','partial')
 store.setItem('moda-events-v3','[]')
 store.setItem('unrelated','skip')
 await Promise.resolve()
 assert.equal(messages.length,2)
 assert.deepEqual(messages[1],{'moda-events-v3':'[]'})
 const restarted=boot(messages[1])
 assert.equal(restarted.store.getItem('moda-favourites-v1'),null)
})
