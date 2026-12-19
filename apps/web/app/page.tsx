'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createClient } from '@moda/api-client'
import { enabled } from '../utils/supabase/config'
import { createWardrobe } from '../utils/supabase/wardrobe'
import { prepareDress } from './photo'

type Client = ReturnType<typeof createClient>
type Wardrobe = Awaited<ReturnType<Client['load']>>

function localDate() {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map(x => String(x).padStart(2, '0')).join('-')
}

function errorText(e: unknown) {
  return e instanceof Error && e.message ? e.message : 'Could not connect. Please try again.'
}

function Gate({ client, open }: { client: Client, open: (data: Wardrobe) => void }) {
  const [signup, setSignup] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const read = (key: string) => String(fields.get(key) ?? '').trim()
    const email = read('email')
    const password = String(fields.get('password'))
    setPending(true)
    setError('')
    try {
      open(signup ? await client.signup({
        email, password, firstName: read('firstName'), inviteCode: read('inviteCode'),
        age: Number(read('age')), sex: read('sex'),
      }) : await client.login(email, password))
    } catch (e) {
      setError(errorText(e))
    } finally {
      setPending(false)
    }
  }

  return <main className="entry">
    <aside>
      <span className="mark">móda</span>
      <div><span className="tag">Personal wardrobe</span><h2>Dress with<br/><em>confidence.</em></h2></div>
    </aside>
    <form onSubmit={submit} key={String(signup)}>
      <fieldset disabled={pending}>
        <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
        <p>{signup ? 'Use the address on your invitation.' : 'Log in to your personal wardrobe.'}</p>
        {signup && <>
          {!enabled && <label>Invitation code<input required name="inviteCode" autoComplete="one-time-code"/></label>}
          <label>First name<input required name="firstName" maxLength={50} autoComplete="given-name"/></label>
        </>}
        <label>Email address<input required type="email" name="email" autoComplete="username"/></label>
        {signup && <div className="pair">
          <label>Age<input required min={1} max={120} name="age" type="number"/></label>
          <label>Sex<select required name="sex" defaultValue="">
            <option value="">Select</option><option>Female</option><option>Male</option>
            <option>Intersex</option><option>Prefer not to say</option>
          </select></label>
        </div>}
        <label>Password<input required name="password" type="password" minLength={signup ? 15 : 1}
          maxLength={128} autoComplete={signup ? 'new-password' : 'current-password'}/>
          {signup && <small>Use 15 to 128 characters.</small>}
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary">{pending ? 'Please wait…' : signup ? 'Create account' : 'Log in'}</button>
        <button type="button" onClick={() => { setSignup(!signup); setError('') }}>
          {signup ? 'Back to login' : 'Sign up'}
        </button>
      </fieldset>
    </form>
  </main>
}

function Room({ client, data, update, close }: {
  client: Client, data: Wardrobe, update: (data: Wardrobe) => void, close: () => void
}) {
  const [day, setDay] = useState(localDate)
  const [selected, select] = useState<number | null>(null)
  const [adding, setAdding] = useState(!data.garments.length)
  const [photo, setPhoto] = useState('')
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [eventName, setEventName] = useState('')
  const [time, setTime] = useState('19:00')
  const [lookName, setLookName] = useState('')
  const dress = data.garments.find(item => item.id === selected)
  const events = data.events.filter(item => item.date === day)
    .sort((a, b) => a.time.localeCompare(b.time))
  const replacing = events.some(event => event.time === time && event.name === eventName.trim())

  async function run(label: string, task: () => Promise<void>) {
    if (busy) return
    setBusy(label)
    setError('')
    setMessage('')
    try {
      await task()
    } catch (err) {
      if (err instanceof Error && "status" in err && err.status === 401) { close(); return }
      if (err instanceof Error && "status" in err && err.status === 409) { setError("Your wardrobe changed elsewhere. Refresh before saving again."); return }
      setError(errorText(err))
    } finally {
      setBusy('')
    }
  }

  function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const name = String(new FormData(form).get('name')).trim()
    if (!photo || !name) return
    void run('Saving dress…', async () => {
      const next = await client.addDress(name, photo)
      update(next)
      select(next.garments.find(item => !data.garments.some(old => old.id === item.id))?.id ?? null)
      form.reset()
      setPhoto('')
      setAdding(false)
      setMessage('Dress saved. Choose a date and event to plan your look.')
    })
  }

  function assign(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!dress || !eventName.trim() || !lookName.trim()) return
    if (replacing && !window.confirm('Replace the look for this event?')) return
    void run('Saving look…', async () => {
      update(await client.assign(day, time, eventName.trim(), lookName.trim(), dress.id))
      setEventName('')
      setLookName('')
      setMessage('Look saved to your calendar.')
    })
  }

  return <main className="room">
    <header><span className="mark">móda</span>
      <button disabled={!!busy} onClick={() => run('Refreshing…', async () => {
        update(await client.load())
        setMessage('Wardrobe refreshed.')
      })}>Refresh</button>
      <button disabled={!!busy} onClick={() => run('Logging out…', async () => {
        await client.logout()
        close()
      })}>Log out</button>
    </header>
    <div className="status" role={error ? 'alert' : 'status'}>
      {error || busy || message}
      {error && <small>Refresh to check what was saved before retrying.</small>}
    </div>
    <div className="roomGrid">
      <section>
        <div className="row"><div><span className="tag">Collection</span><h1>My wardrobe</h1></div>
          <button className="primary" disabled={!!busy} aria-expanded={adding}
            onClick={() => setAdding(!adding)}>{adding ? 'Close' : '+ Add dress'}</button>
        </div>
        {adding && <form onSubmit={upload} className="upload">
          <fieldset disabled={!!busy}>
            <label>Dress photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              setPhoto('')
              void run('Preparing photo…', async () => setPhoto(await prepareDress(file)))
            }}/></label>
            {photo && <img className="preview" alt="Selected dress preview" src={photo}/>}
            <label>Dress name<input required name="name" maxLength={80} pattern=".*\S.*" placeholder="Lavender gown"/></label>
            <button disabled={!photo} className="primary">Save dress</button>
          </fieldset>
        </form>}
        {!data.garments.length && <p>Add a photo to start planning your first look.</p>}
        <div className="pieces">
          {data.garments.map(item => <button key={item.id} disabled={!!busy}
            aria-pressed={dress?.id === item.id} onClick={() => select(item.id)}>
            <img src={item.src} loading="lazy" alt=""/>
            {dress?.id === item.id ? '✓ ' : ''}{item.name}
          </button>)}
        </div>
      </section>
      <section className="planner">
        <span className="tag">Calendar</span><h2>Plan a look</h2>
        <label>Date<input type="date" value={day} required disabled={!!busy} onChange={e => setDay(e.target.value)}/></label>
        <ul>{events.map((event, index) => <li key={index}>
          <time>{event.time}</time><div>{event.name}
            {event.worn ? <small>Worn</small> : <button type="button" disabled={!!busy}
              onClick={() => { setTime(event.time); setEventName(event.name) }}>Use event</button>}
            {event.pieces.map(id => <small key={id}>{data.garments.find(g => g.id === id)?.name}</small>)}
          </div>
        </li>)}</ul>
        {!events.length && <p>No events on this date.</p>}
        {!dress ? <p>Select a dress from your wardrobe to assign it to an event.</p> :
          <form onSubmit={assign}>
            <fieldset disabled={!!busy}>
              <div className="chosen"><img src={dress.src} alt=""/>{dress.name}</div>
              <label>Event name<input required maxLength={80} placeholder="Dinner" value={eventName} onChange={e => setEventName(e.target.value)}/></label>
              <label>Time<input required type="time" value={time} onChange={e => setTime(e.target.value)}/></label>
              <label>Look name<input required maxLength={80} value={lookName} placeholder="Evening silk" onChange={e => setLookName(e.target.value)}/></label>
              <button className="primary" disabled={!day || !eventName.trim() || !lookName.trim()}>
                {replacing ? 'Replace look' : 'Assign to event'}
              </button>
            </fieldset>
          </form>}
      </section>
    </div>
  </main>
}

export default function Page() {
  const [client] = useState<Client>(() => enabled ? createWardrobe() : createClient(''))
  const [wardrobe, setWardrobe] = useState<Wardrobe | null>()
  const checked = useRef(false)
  const [offline, setOffline] = useState('')
  useEffect(() => {
    if (checked.current) return
    checked.current = true
    client.load().then(setWardrobe).catch(err => {
      if (err?.status === 401) setWardrobe(null)
      else setOffline(err?.status === 403 || err?.status === 503 ? errorText(err) : 'Could not check your session.')
    })
  }, [client])
  if (offline) return <main className="loading">
    <p role="alert">{offline}</p>
    <button className="primary" onClick={() => location.reload()}>Retry</button>
  </main>
  if (wardrobe === undefined) return <main className="loading" role="status">Opening móda…</main>
  if (!wardrobe) return <Gate client={client} open={setWardrobe}/>
  return <Room client={client} data={wardrobe} update={setWardrobe} close={() => setWardrobe(null)}/>
}
