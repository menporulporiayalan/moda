import assert from 'node:assert/strict'
import test from 'node:test'
import {stripTypeScriptTypes} from 'node:module'
import {readFileSync} from 'node:fs'
import {addDress,assign,view} from '../packages/domain/index.ts'

// Exercise the client with a fake transport, without touching a live wardrobe.
const source=readFileSync('apps/web/utils/supabase/wardrobe.ts','utf8')
const factory=new Function('createClient','addDress','assign','view','fetch',
 stripTypeScriptTypes(source.replace(/^import .*$/gm,'').replace('export function','function'))+';return createWardrobe()')
test('private photo path, optimistic saves and stale upload cleanup',async()=>{
 let row=null,removed=[],session=false
 const storage={
  upload:async path=>{assert.match(path,/^alice\//);return {}},
  remove:async paths=>removed.push(...paths),
  createSignedUrls:async paths=>({data:paths.map(path=>({path,signedUrl:'signed/'+path}))})
 }
 const db={rpc:async()=>({data:true}),storage:{from:()=>storage},from:()=>{
  let write,version
  return {select(){return this},eq(k,v){if(k==='version')version=v;return this},
    insert(v){write=v;return this},update(v){write=v;return this},
    async maybeSingle(){
     if(write && row && version!==row.version)return {data:null}
     if(write)row=write
     return {data:row}
    }}
 }}
 const client=factory(()=>db,addDress,assign,view,async url=>url==='/api/session'?
   Response.json({id:'alice'},{status:session?200:401}):fetch(url))
 await assert.rejects(client.load(),e=>e.status===401)
 session=true
 assert.deepEqual(await client.load(),{garments:[],events:[]})
 const jpeg='data:image/jpeg;base64,/9j/2Q=='
 const first=await client.addDress('Lilac',jpeg)
 assert.match(first.garments[0].src,/^signed\/alice\//)
 assert(!JSON.stringify(row).includes('signed/'))
 assert(!JSON.stringify(row).includes('base64'))
 await client.assign('2030-06-18','20:30','Dinner','Silk',18)
 assert.equal((await client.load()).events[0].name,'Dinner')
 row.version++
 await assert.rejects(client.addDress('Other',jpeg),e=>e.status===409)
 assert.equal(removed.length,1)
})
