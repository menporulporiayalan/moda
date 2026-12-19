import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createClient} from '../packages/api-client/index.ts'
import {addDress,assign} from '../packages/domain/index.ts'
const fixture=JSON.parse(readFileSync(new URL('./fixtures/three-event-day.json',import.meta.url)))
const events='moda-events-v3', photos='drape-photos-v1',looks='moda-looks-v2'
const original={
 [events]:JSON.stringify(fixture.events),[photos]:'[]',[looks]:JSON.stringify(fixture.saved),
 'moda-favourites-v1':JSON.stringify(fixture.favourites),
 ['moda-packed-v3-'+fixture.day]:JSON.stringify(fixture.packed)
}
const jpeg='data:image/jpeg;base64,/9j/2Q=='
test('three clients share one wardrobe and cannot overwrite stale revisions',async t=>{
 let snapshot={data:original,version:0}
 let interrupt=true
 const fail=status=>Response.json({error:'rejected'},{status})
 t.mock.method(globalThis,'fetch',async(url,init)=>{
   assert.equal(init.credentials,'include')
   const user={email:'test@example.test'}
   if(url.endsWith('/session')||url.endsWith('/signup'))return Response.json(user)
   assert.equal(init.headers['X-Moda-Account'],encodeURIComponent(user.email))
   if(init.method==='GET')return Response.json(snapshot)
   const incoming=JSON.parse(init.body)
   if(incoming.version!==snapshot.version)return fail(409)
   if(interrupt){interrupt=false;throw Error('disconnected')}
   snapshot={data:incoming.data,version:incoming.version+1}
   return Response.json({version:snapshot.version})
 })
 const phone=createClient('https://example.test'),web=createClient(''),other=createClient('https://example.test')
 await phone.load();await web.load()
 await assert.rejects(phone.addDress('Lavender',jpeg),/disconnected/)
 assert.equal(snapshot.version,0)
 await phone.addDress('Lavender',jpeg)
 await assert.rejects(web.addDress('Stale',jpeg),e=>e.status===409)
 const wardrobe=await web.load()
 assert.equal(wardrobe.garments.length,1)
 await web.assign(fixture.day,'20:30','Dinner','Silk',wardrobe.garments[0].id)
 const fresh=await other.load()
 assert.deepEqual(fresh.events,[...fixture.events.slice(0,2),{...fixture.events[2],pieces:[18]}])
 assert.deepEqual(JSON.parse(snapshot.data[looks])[1],fixture.saved[0])
 for(const k of Object.keys(original).filter(k=>![events,looks,photos].includes(k)))assert.equal(snapshot.data[k],original[k])
})
test('stable slots, repeat assignment, wear protection and invalid inputs',()=>{
 const added=addDress({...original,[photos]:'[null]'},'Dress',jpeg)
 const plan=data=>assign(data,fixture.day,'20:30','Dinner','Silk',19)
 assert.deepEqual(plan(plan(added)),plan(added))
 assert.throws(()=>assign(added,fixture.day,'09:00','Office','Silk',19))
 assert.throws(()=>assign(added,'2030-02-31','12:00','Lunch','Silk',19))
 assert.throws(()=>assign(added,fixture.day,'20:30','Dinner','Silk',18))
 assert.throws(()=>addDress(original,'Dress','data:text/html,abc'))
})

import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
test('existing WSGI and SQLite accept the new clients and preserve the three-event day',async t=>{
 const server=spawn('python3',['-m','tests.migration_bridge'],{stdio:['pipe','pipe','inherit']})
 t.after(()=>server.kill())
 const lines=createInterface({input:server.stdout})[Symbol.asyncIterator]()
 const inviteCode=(await lines.next()).value
 const email='qa@example.test',password='synthetic migration passphrase'
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
   const {hostname,pathname}=new URL(url)
   server.stdin.write(JSON.stringify([hostname,pathname,opts])+'\n')
   const [status,body]=JSON.parse((await lines.next()).value)
   return Response.json(body,{status})
 })
 const [a,b,c]=['ios','web','android'].map(d=>createClient('https://'+d+'.test'))
 await a.signup({email,password,age:30,sex:'Prefer not to say',firstName:'QA',inviteCode})
 const seeded=await fetch('https://ios.test/api/wardrobe',{method:'PUT',headers:{'X-Moda-Account':email},body:JSON.stringify({data:original,version:0})})
 assert.equal(seeded.status,200)
 await a.load()
 await c.login(email,password)
 await a.addDress('Lavender',jpeg)
 const {garments}=await b.login(email,password)
 assert.equal(garments[0].src,jpeg)
 await b.assign(fixture.day,'20:30','Dinner','Silk',garments[0].id)
 await assert.rejects(c.addDress('Stale',jpeg),e=>e.status===409)
 const current=await c.load()
 assert.deepEqual(current.events,[...fixture.events.slice(0,2),{...fixture.events[2],pieces:[18]}])
 await c.logout()
 await assert.rejects(c.load(),e=>e.status===401)
})
