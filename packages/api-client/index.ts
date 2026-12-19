import {addDress,assign,view,type Snapshot} from '../domain/index.ts'
export type {Wardrobe,Garment,EventPlan} from '../domain/index.ts'
export type Signup = {email:string,password:string,firstName:string,age:number,sex:string,inviteCode:string}
export function createClient(origin:string) {
  const base=origin.replace(/\/$/,'')
  let email='',version=-1,data:Snapshot={},busy=false
  async function request(path:string,method='GET',body?:unknown){
    if(base&&!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(base))throw Error('Configure an HTTPS API origin.')
    const headers:Record<string,string>={'X-Moda-Client':'migration'}
    if(email)headers['X-Moda-Account']=encodeURIComponent(email)
    if(body)headers['Content-Type']='application/json'
    const response=await fetch(base+'/api/'+path,{method,headers,credentials:'include',body:JSON.stringify(body)})
    const result=await response.json()
    if(!response.ok){
      if(response.status===409)version=-1
      throw Object.assign(new Error(result.error||'Request failed'),{status:response.status})
    }
    return result
  }
  async function serial<T>(fn:()=>Promise<T>) {
    if(busy)throw Error('Wait for the previous change to finish.')
    busy=true
    try{return await fn()}finally{busy=false}
  }
  async function open(path:string,body?:unknown){
    version=-1
    const user=await request(path,body?'POST':'GET',body)
    if(path==='session'&&email&&email!==user.email)throw Error('Account changed. Sign in again.')
    email=user.email
    const snapshot=await request('wardrobe')
    data=snapshot.data
    version=snapshot.version
    return view(data)
  }
  async function write(next:Snapshot){
    if(version<0)throw Error('Reload your wardrobe before saving.')
    const result=await request('wardrobe','PUT',{version,data:next})
    data=next
    version=result.version
    return view(data)
  }
  return {
    load:()=>serial(()=>open('session')),
    signup:(fields:Signup)=>serial(()=>open('signup',fields)),
    login:(email:string,password:string)=>serial(()=>open('login',{email,password})),
    logout:()=>serial(async()=>{await request('logout','POST',{});email='';version=-1;data={}}),
    addDress:(name:string,src:string)=>serial(()=>write(addDress(data,name,src))),
    assign:(date:string,time:string,eventName:string,lookName:string,id:number)=>serial(()=>write(assign(data,date,time,eventName,lookName,id)))
  }
}
