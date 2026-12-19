import type { Signup } from '@moda/api-client'
import { addDress, assign, view, type Snapshot } from '@moda/domain'
import { createClient } from './client'

const bucket = 'moda-photos'
const table = 'moda_wardrobes'
const fail = (message:string, status:number) => Object.assign(Error(message), {status})

export function createWardrobe() {
  let owner = '', version = -1, snapshot:Snapshot = {}
  async function read() {
    const response = await fetch('/api/session',{cache:'no-store'})
    if (!response.ok) throw fail('Please sign in again.',response.status)
    const user = await response.json()
    if (owner && owner !== user.id) throw fail('Account changed. Reload.',401)
    const db = createClient()
    const invitation = await db.rpc('moda_invited')
    if (invitation.error) throw fail('The wardrobe database needs setup. Contact the owner.',503)
    if (!invitation.data) {
      await db.auth.signOut({scope:'local'})
      throw fail('Use a verified, invited email address to access this wardrobe.',403)
    }
    const {data,error} = await db.from(table).select('version,data').eq('owner_id',user.id).maybeSingle()
    if (error) throw fail('Could not load your wardrobe.',503)
    owner = user.id
    version = data?.version ?? 0
    snapshot = data?.data ?? {}
    return display()
  }

  async function display() {
    const result = view(snapshot)
    if (!result.garments.length) return result
    const paths = result.garments.map(item=>item.src)
    if (paths.some(path=>!path.startsWith(owner+'/'))) throw Error('Invalid photo path.')
    const {data,error} = await createClient().storage.from(bucket).createSignedUrls(paths,3600)
    if (error || !data) throw Error('Unable to load photos. Refresh to retry.')
    const urls = new Map(data.map(item=>[item.path,item.signedUrl]))
    for (const garment of result.garments) garment.src = urls.get(garment.src) || ''
    return result
  }

  async function save(next:Snapshot) {
    if (!owner || version<0) throw fail('Refresh to continue.',409)
    const db = createClient()
    const row = {data:next,version:version+1}
    const query = version===0
      ? db.from(table).insert({...row,owner_id:owner})
      : db.from(table).update(row).eq('owner_id',owner).eq('version',version)
    const {data,error} = await query.select('version').maybeSingle()
    if (error && error.code!=='23505') throw Error('Save failed. Refresh and try again.')
    if (!data) throw fail('Your wardrobe changed. Refresh before saving.',409)
    version=data.version
    snapshot=next
  }

  return {
    load:read,
    async signup(fields:Signup) {
      const {email,password,firstName,age,sex} = fields
      const {data,error}=await createClient().auth.signUp({email,password,options:{
        emailRedirectTo:location.origin+'/auth/callback',data:{first_name:firstName,age,sex}
      }})
      if (error) throw Error(error.message)
      if (!data.session) throw fail('Check your email to confirm your account, then log in.',202)
      return read()
    },
    async login(email:string,password:string) {
      const {error}=await createClient().auth.signInWithPassword({email,password})
      if(error) throw Error(error.message)
      owner=''
      return read()
    },
    async logout() {
      const {error}=await createClient().auth.signOut({scope:'local'})
      if(error) throw Error('Sign out failed. Please retry.')
      owner='';version=-1;snapshot={}
    },
    async addDress(name:string,src:string) {
      const next=addDress(snapshot,name,src)
      const path=owner+'/'+crypto.randomUUID()+'.jpg'
      const rows=JSON.parse(next['drape-photos-v1'])
      rows.at(-1).src=path
      next['drape-photos-v1']=JSON.stringify(rows)
      const storage=createClient().storage.from(bucket)
      const file=await (await fetch(src)).blob()
      const {error}=await storage.upload(path,file,{contentType:'image/jpeg'})
      if(error) throw Error('Could not upload the photo. Please retry.')
      try { await save(next) }
      catch(e) {
        // A lost response could mean the write committed. Only clean up known conflicts.
        if ((e as {status?:number}).status===409) await storage.remove([path])
        throw e
      }
      return display()
    },
    async assign(date:string,time:string,eventName:string,lookName:string,id:number) {
      await save(assign(snapshot,date,time,eventName,lookName,id))
      return display()
    }
  }
}
