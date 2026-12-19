// Keep the original numeric slots until the owner-scoped ID migration.
export type Snapshot = Record<string,string>
export type Garment = {id:number,name:string,src:string}
export type EventPlan = {date:string,time:string,name:string,pieces:number[],worn?:boolean}
export type Wardrobe = {garments:Garment[],events:EventPlan[]}
const photos='drape-photos-v1', calendar='moda-events-v3', looks='moda-looks-v2'
const read = (data:Snapshot,key:string) => {
  const rows:unknown=JSON.parse(data[key]??'[]')
  if(!Array.isArray(rows))throw Error('Invalid wardrobe data')
  return rows
}
export function view(data:Snapshot):Wardrobe {
  return {
    garments:read(data,photos).flatMap((item,index)=>item?[{id:18+index,name:item.name,src:item.src}]:[]),
    events:read(data,calendar).slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))
  }
}
function label(s:string) {
  if(!s.trim()||s.trim().length>80)throw Error('Use a name between 1 and 80 characters.')
  return s.trim()
}
export function addDress(data:Snapshot,name:string,src:string):Snapshot {
  if(src.length>6_000_000||!/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(src))throw Error('Choose a smaller JPEG photo.')
  const rows=read(data,photos)
  rows.push({name:label(name),src,category:'Dresses'})
  return {...data,[photos]:JSON.stringify(rows)}
}
export function assign(data:Snapshot,date:string,time:string,eventName:string,lookName:string,id:number):Snapshot {
  if(!/^\d{4}-\d\d-\d\d$/.test(date)||isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Choose a valid date and time.')
  if(!view(data).garments.some(g=>g.id===id))throw Error('Select a garment.')
  const name=label(eventName),events=read(data,calendar),saved=read(data,looks)
  const matches=events.filter(e=>e.date===date&&e.time===time&&e.name===name)
  if(matches.length>1||matches[0]?.worn)throw Error('Choose a unique event that has not been worn.')
  if(matches.length) matches[0].pieces=[id]
  else events.push({date,time,name,pieces:[id],worn:false})
  const look=label(lookName)
  if(!saved.some(s=>s.name===look&&s.ids.length===1&&s.ids[0]===id))saved.unshift({name:look,ids:[id]})
  return {...data,[calendar]:JSON.stringify(events),[looks]:JSON.stringify(saved)}
}
