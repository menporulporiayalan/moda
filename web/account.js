// Loaded only in the hosted app. Wardrobe values live in this tab's memory.
async function startModa(launch) {
  const closet = document.querySelector('#drape .closet')
  const bar = document.createElement('div')
  bar.id = 'modaSync'
  bar.innerHTML = '<span role="status"></span><button hidden type="button">Retry</button>'
  closet.closest('#drape').before(bar)
  const message = bar.querySelector('span')
  const action = bar.querySelector('button')
  function status(text, label, fn) {
    message.textContent = text
    bar.hidden = !text
    action.hidden = !label
    action.textContent = label || ''
    action.onclick = fn || null
  }

  let account
  async function request(path, method = 'GET', body) {
    const headers = {Accept: 'application/json'}
    if (account) headers['X-Moda-Account'] = encodeURIComponent(account.email)
    if (body) headers['Content-Type'] = 'application/json'
    const response = await fetch('/api/' + path, {
      method, headers, body: JSON.stringify(body), credentials: 'same-origin',
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000)
    })
    const result = await response.json().catch(() => null)
    if (!response.ok || result?.error) {
      const error = Error(result?.error || 'Could not complete the request.')
      error.status = response.status
      throw error
    }
    if (!result && path !== 'logout') throw Error('Invalid server response.')
    return result
  }

  function auth(signup = false) {
    status('')
    closet.innerHTML = `<div class="entry ${signup ? 'join' : ''}">
      <aside><span class="brand">móda</span><div class="caption">
        <div class="kicker">Personal wardrobe</div><h2>Dress with<br><i>confidence.</i></h2>
      </div></aside>
      <div class="access"><form>
      <h1>${signup ? 'Create your account' : 'Welcome back'}</h1>
      <p>${signup ? 'Registration is open to invited email addresses.' : 'Log in to your personal wardrobe.'}</p>
      ${signup ? '<label>Invitation code<input required name="inviteCode" autocomplete="one-time-code" spellcheck="false" autocapitalize="none"></label><label>First name<input required name="firstName" maxlength="50" autocomplete="given-name"></label>' : ''}
      <label>Email address<input type="email" name="email" required maxlength="254" autocomplete="username"></label>
      ${signup ? `<div class="demographics">
        <label>Age<input required type="number" min="1" max="120" name="age" inputmode="numeric"></label>
        <label>Sex<select required name="sex"><option value="">Select</option><option>Female</option>
        <option>Male</option><option>Intersex</option><option>Prefer not to say</option></select></label>
      </div>` : ''}
      <div class="password"><label for="accountPassword">Password</label>
      <span class="passField"><input id="accountPassword" name="password" type="password" required
        maxlength="128" ${signup ? 'minlength="15" autocomplete="new-password"' : 'autocomplete="current-password"'}>
        <button type="button" aria-controls="accountPassword">Show</button></span>
      ${signup ? '<small>Use 15 to 128 characters.</small>' : ''}</div>
      <div role="alert"></div>
      <button type="submit" class="action">${signup ? 'Create account' : 'Log in'}</button>
      <div class="account">${signup ? 'Already registered?' : 'Have an invitation?'}
        <button type="button">${signup ? 'Log in' : 'Sign up'}</button></div>
      </form></div></div>`
    const form = closet.querySelector('form')
    const alert = form.querySelector('[role=alert]')
    const toggle = form.querySelector('.passField button')
    toggle.onclick = () => {
      const field = form.elements.password
      const reveal = field.type === 'password'
      field.type = reveal ? 'text' : 'password'
      toggle.textContent = reveal ? 'Hide' : 'Show'
    }
    form.querySelector('.account button').onclick = () => auth(!signup)
    form.onsubmit = async event => {
      event.preventDefault()
      if (form.inert) return
      const data = Object.fromEntries(new FormData(form))
      data.email = data.email.trim()
      if (signup) {
        data.firstName = data.firstName.trim()
        data.inviteCode = data.inviteCode.trim()
        data.age = Number(data.age)
      }
      form.inert = true
      alert.textContent = ''
      status(signup ? 'Creating account…' : 'Logging in…')
      try {
        account = await request(signup ? 'signup' : 'login', 'POST', data)
      } catch (error) {
        status('')
        alert.textContent = error.status ? error.message : 'Unable to connect. Please try again.'
        form.inert = false
        return
      }
      form.reset()
      await openWardrobe()
    }
  }

  async function openWardrobe() {
    closet.replaceChildren()
    status('Opening your wardrobe…')
    let initial
    try {
      initial = await request('wardrobe')
    } catch (error) {
      if (error.status === 401) {
        account = null
        auth()
      } else {
        status('Could not load your wardrobe.', 'Reload', () => location.reload())
      }
      return
    }

    const values = new Map(Object.entries(initial.data))
    if (!values.has("moda-catalog-v1")) values.set("moda-catalog-v1", JSON.stringify(Object.fromEntries(Array.from({length:18}, (_,i)=>[i,null]))))
    let version = initial.version
    let revision = 0, saved = 0, timer, pending, blocked = false, exiting = false
    function dirty() { return saved !== revision }
    function changed() {
      revision++
      if (blocked) return
      status('Unsaved changes')
      clearTimeout(timer)
      timer = setTimeout(() => flush().catch(() => {}), 350)
    }

    // Serialize writes. A second edit while a PUT is pending must use its new version.
    async function save() {
      while (dirty()) {
        const target = revision
        status('Saving changes…')
        const response = await request('wardrobe', 'PUT', {version, data: Object.fromEntries(values)})
        version = response.version
        saved = target
      }
      status('Changes saved')
    }
    function flush() {
      clearTimeout(timer)
      if (blocked) return Promise.reject(Error('Reload before syncing this wardrobe.'))
      if (!pending) {
        pending = save().catch(error => {
          blocked = [401, 403, 409].includes(error.status)
          if (blocked) {
            const reason = error.status === 409 ? 'Wardrobe or account changed elsewhere.' : 'Session ended.'
            status(reason + ' Changes unsaved. Back up this tab before reloading.', 'Reload', () => {
              if (!confirm('Discard unsaved changes and load the current account?')) return
              saved = revision
              location.reload()
            })
          } else {
            status('Changes unsaved. ' + (error.status ? error.message : 'Check your connection.'),
              'Retry', () => flush().catch(() => {}))
          }
          throw error
        }).finally(() => { pending = null })
      }
      return pending
    }

    const storage = {
      get length() { return values.size },
      key(index) { return [...values.keys()][index] ?? null },
      getItem(key) { return values.get(String(key)) ?? null },
      setItem(key, value) {
        key = String(key)
        value = String(value)
        if (values.get(key) === value) return
        values.set(key, value)
        changed()
      },
      removeItem(key) { if (values.delete(String(key))) changed() },
      clear() { if (values.size) { values.clear(); changed() } },
      flush
    }
    window.addEventListener('beforeunload', event => {
      if (dirty()) {
        event.preventDefault()
        event.returnValue = true
      }
    })
    window.addEventListener('pageshow', event => {
      if (event.persisted) location.reload()
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && dirty() && !blocked) flush().catch(() => {})
      if (!document.hidden && !exiting) request("session").then(user => {
        if (user.email !== account.email) location.reload()
      }).catch(err => { if (err.status === 401) location.reload() })
    })
    document.addEventListener('click', async event => {
      if (!event.target.closest('[data-act="logout"]')) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (exiting) return
      exiting = closet.inert = true
      try {
        if (dirty()) await flush()
      } catch {
        if (!confirm('Log out and discard the unsaved changes on this device?')) {
          exiting = closet.inert = false
          return
        }
      }
      status('Logging out…')
      try {
        await request('logout', 'POST', {})
      } catch (error) {
        if (error.status !== 401) {
          exiting = closet.inert = false
          status('Logout failed. Still signed in.' + (dirty() ? ' Changes unsaved.' : ''), 'Reload', () => location.reload())
          return
        }
      }
      saved = revision
      values.clear()
      closet.replaceChildren()
      location.reload()
    }, true)
    status('')
    const panel=document.createElement('dialog')
    panel.id='accountPanel'
    panel.innerHTML=`<form method="dialog"><button>Close</button></form>
      <h2>Your account</h2><p></p>
      <p>This wardrobe syncs when online. Reload to see changes from another device.</p>
      <details><summary>Delete account</summary>
        <p>This permanently deletes your account and wardrobe from the live service. Export a backup first. Server backups may retain older copies.</p>
        <form id="eraseAccount"><label>Current password<input type="password" autocomplete="current-password" required></label>
        <button>Delete my account</button><p role="alert"></p></form>
      </details>`
    panel.querySelector('p').textContent=account.email
    panel.onclose=()=>panel.querySelector('#eraseAccount').reset()
    panel.querySelector('#eraseAccount').onsubmit=async event=>{
      event.preventDefault()
      if(!confirm('Permanently delete this account and wardrobe?'))return
      const form=event.target
      form.inert=true
      try{
        clearTimeout(timer)
        if(pending)await pending
        await request('erase','POST',{password:form.querySelector('input').value})
        saved=revision
        values.clear()
        location.reload()
      }catch(error){
        form.querySelector('[role=alert]').textContent=error.status?error.message:'Could not confirm deletion. Check your connection.'
        form.inert=false
        form.reset()
      }
    }
    document.body.append(panel)
    const manage=document.createElement('button')
    manage.textContent='Account'
    manage.id='accountButton'
    manage.onclick=()=>panel.showModal()
    bar.after(manage)
    launch(storage)
    status("Synced on sign-in")
  }

  status('Checking your session…')
  try {
    account = await request('session')
  } catch (error) {
    if (error.status !== 401) {
      status('Could not check your session.', 'Retry', () => location.reload())
      return
    }
  }
  if (account?.email) await openWardrobe()
  else auth()
}
