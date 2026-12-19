import React, { useRef, useState } from 'react'
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { colors as c } from '@moda/design'
import { createClient } from '@moda/api-client'
import { pickDress } from './photo'

const base = process.env.EXPO_PUBLIC_API_URL?.trim() ?? ''
type Client = ReturnType<typeof createClient>
type Data = Awaited<ReturnType<Client['load']>>
const serif = Platform.OS === 'ios' ? 'Georgia' : 'serif'

function today() {
  const d = new Date()
  return [d.getFullYear(), d.getMonth()+1, d.getDate()].map(v => String(v).padStart(2,'0')).join('-')
}

export default function App() {
  return <SafeAreaProvider><SafeAreaView style={s.screen}>
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      {/^https:\/\/[a-z0-9.-]+(:\d+)?\/?$/i.test(base)
        ? <Workspace />
        : <Text style={s.message}>Set EXPO_PUBLIC_API_URL to the HTTPS wardrobe service before starting móda.</Text>}
    </KeyboardAvoidingView>
  </SafeAreaView></SafeAreaProvider>
}

function Workspace() {
  const [api,setApi] = useState(() => createClient(base))
  const [data,setData] = useState<Data|null>(null)
  const [signup,setSignup] = useState(false)
  const [page,setPage] = useState('Wardrobe')
  const [busy,setBusy] = useState(false)
  const lock = useRef(false)
  const [message,setMessage] = useState('')
  const [image,setImage] = useState('')
  const [selected,setSelected] = useState<number|null>(null)
  const [fields,setFields] = useState<Record<string,string>>({})
  const [date,setDate] = useState(today)
  const scroll = useRef<ScrollView>(null)
  const current = data?.garments.find(g=>g.id===selected)

  function reset() {
    setApi(createClient(base)); setData(null); setImage(''); setFields({}); setSelected(null)
    setSignup(false); setPage('Wardrobe'); setDate(today())
  }

  async function run(task:()=>Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(true); setMessage('')
    try { await task() }
    catch (error) {
      const status = (error as {status?:number})?.status
      if (data && status===401) reset()
      setMessage(status===409 ? 'Your wardrobe changed. Refresh and review your draft before retrying.'
        : error instanceof Error ? error.message : 'Could not complete this action. Check your connection.')
    } finally {
      lock.current=false; setBusy(false)
      scroll.current?.scrollTo({y:0})
    }
  }

  function button(label:string, press:()=>void, primary=false) {
    return <Pressable key={label} accessibilityRole="button" disabled={busy} onPress={press}
      style={({pressed})=>[s.button,primary && s.primary,{opacity:busy || pressed ? .6 : 1}]}>
      <Text style={{color:primary ? c.paper : c.plum,fontWeight:'600'}}>{label}</Text>
    </Pressable>
  }

  function field(key:string,label:string,secure=false) {
    const value = key==='date' ? date : fields[key] ?? ''
    return <View key={key} style={{gap:5}}>
      <Text style={s.label}>{label}</Text>
      <TextInput accessibilityLabel={label} editable={!busy} secureTextEntry={secure}
        keyboardType={key==='age'?'number-pad':key==='email'?'email-address':'default'}
        autoCapitalize="none" autoCorrect={false} value={value} style={s.input}
        onChangeText={text=>key==='date'?setDate(text):setFields(old=>({...old,[key]:text}))}/>
    </View>
  }

  function required(key:string) {
    const value=fields[key]?.trim()
    if(!value) throw new Error('Complete all fields to continue.')
    return value
  }

  function authenticate() {
    return run(async()=>{
      const email=required('email'), password=fields.password
      if(!password) throw new Error('Enter your password.')
      const next=signup ? await api.signup({email,password,firstName:required('name'),age:Number(required('age')),
        sex:required('sex'),inviteCode:required('code')}) : await api.login(email,password)
      setFields({}); setData(next)
    })
  }

  const schedule=data?.events.filter(e=>e.date===date).sort((a,b)=>a.time.localeCompare(b.time)) ?? []
  return <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
    <View style={s.row}>
      <Text style={s.brand}>móda</Text>
      {data && button('Log out',()=>run(async()=>{await api.logout(); reset()}))}
    </View>
    {(busy || message!=='') && <Text accessibilityRole="alert" style={s.message}>{busy?'Working…':message}</Text>}
    {!data ? <>
      <Text style={s.title}>{signup?'Create your account':'Welcome back'}</Text>
      {signup && field('name','First name')}
      {field('email','Email address')}
      {signup && <>{field('age','Age')}{field('sex','Sex (or enter “Prefer not to say”)')}{field('code','Invitation code',true)}</>}
      {field('password',signup?'Password (15–128 characters)':'Password',true)}
      {button(signup?'Create account':'Log in',authenticate,true)}
      {button(signup?'Back to login':'Sign up',()=>{setSignup(!signup);setFields({});setMessage('')})}
    </> : <>
      <View style={s.row}>
        {['Wardrobe','Calendar'].map(tab=>button(tab,()=>{setPage(tab);setMessage('')},page===tab))}
        {button('Refresh',()=>run(async()=>{setData(await api.load());setMessage('Wardrobe refreshed.')}))}
      </View>
      {page==='Wardrobe' ? <>
        <Text style={s.title}>My wardrobe</Text>
        {button(image?'Change photo':'Choose dress photo',()=>run(async()=>{
          const next=await pickDress()
          if(next)setImage(next)
        }))}
        {!!image && <>
          <Image accessibilityLabel="Unsaved dress photo" source={{uri:image}} style={s.photo} />
          {field('dress','Dress name')}
          {button('Add dress',()=>run(async()=>{
            setData(await api.addDress(required('dress'),image))
            setImage(''); setFields({...fields,dress:''});setMessage('Dress added.')
          }),true)}
          {button('Discard photo',()=>setImage(''))}
        </>}
        {!data.garments.length && <Text style={s.label}>Choose a photo to add your first dress.</Text>}
        <View style={s.row}>
          {data.garments.map(g=><Pressable key={g.id} disabled={busy} accessibilityRole="button"
            accessibilityLabel={'Plan '+g.name} style={s.tile} onPress={()=>{
              setSelected(g.id); setPage('Calendar'); setMessage(''); scroll.current?.scrollTo({y:0})
            }}>
            <Image source={{uri:g.src}} style={s.photo}/>
            <Text style={s.label}>{g.name}</Text><Text style={{color:c.plum}}>Plan outfit →</Text>
          </Pressable>)}
        </View>
      </> : <>
        <Text style={s.title}>Calendar</Text>
        {field('date','Date (YYYY-MM-DD)')}
        {!schedule.length && <Text style={s.label}>No events on this day.</Text>}
        {schedule.map((event,i)=><View key={i} style={s.card}>
          <Text style={s.label}>{event.time} · {event.name}</Text>
          <View style={s.row}>{data.garments.filter(g=>event.pieces.includes(g.id)).map(g=>
            <Image key={g.id} accessibilityLabel={g.name} source={{uri:g.src}} style={s.thumb}/>)}</View>
        </View>)}
        {current ? <>
          <Text style={s.title}>Plan a look</Text>
          <View style={s.row}><Image source={{uri:current.src}} style={s.thumb}/><Text style={s.label}>{current.name}</Text></View>
          {field('time','Time (HH:MM, 24-hour)')}
          {field('event','Event name')}
          {field('look','Look name')}
          {button('Save event',()=>run(async()=>{
            const time=required('time')
            if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!/^\d{4}-\d{2}-\d{2}$/.test(date))
              throw new Error('Use YYYY-MM-DD for date and HH:MM for time.')
            const name=required('event')
            if(schedule.some(e=>e.time===time && e.name===name)){
              const approve=await new Promise<boolean>(resolve=>Alert.alert(
                'Replace this outfit?',name+' · '+time,[
                  {text:'Cancel',style:'cancel',onPress:()=>resolve(false)},
                  {text:'Replace',onPress:()=>resolve(true)}
                ],{cancelable:false}))
              if(!approve)return
            }
            setData(await api.assign(date,time,name,required('look'),current.id))
            setSelected(null);setFields({...fields,event:'',time:'',look:''});setMessage('Event saved.')
          }),true)}
        </> : button('Choose a dress',()=>setPage('Wardrobe'))}
      </>}
    </>}
  </ScrollView>
}

const s=StyleSheet.create({
  screen:{flex:1,backgroundColor:c.paper},
  content:{alignSelf:'center',width:'100%',maxWidth:720,padding:20,gap:16,paddingBottom:60},
  row:{flexDirection:'row',alignItems:'center',gap:10,flexWrap:'wrap',justifyContent:'space-between'},
  brand:{fontFamily:serif,fontSize:46,color:c.plum,letterSpacing:-2},
  title:{fontFamily:serif,fontSize:32,color:c.ink},
  label:{fontSize:16,color:c.ink,flexShrink:1},
  input:{borderWidth:1,borderColor:c.line,color:c.ink,fontSize:16,padding:13,borderRadius:12,minHeight:48},
  button:{minHeight:46,justifyContent:'center',alignItems:'center',paddingHorizontal:12,paddingVertical:9,backgroundColor:c.lavender,borderRadius:13},
  primary:{backgroundColor:c.plum},
  message:{padding:15,backgroundColor:c.lavender,color:c.ink,borderRadius:14},
  tile:{width:'47%',gap:6},
  card:{backgroundColor:c.lavender,padding:14,borderRadius:18,gap:8},
  photo:{width:'100%',height:196,resizeMode:'contain',backgroundColor:c.lavender,borderRadius:18},
  thumb:{height:78,width:68,resizeMode:'contain',borderRadius:10}
})
