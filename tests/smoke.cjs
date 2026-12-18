// Run only trusted local application code. Simulates interactions, not CSS or rendering.
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { runInNewContext } = require('node:vm')
const assert = require('node:assert/strict')
const test = require('node:test')

function launch(storage, width, file) {
  const html = readFileSync(join(__dirname, '..', file), 'utf8')
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  const el = {
    clientWidth: width, style: {setProperty() {}},
    querySelector: selector => ({value: selector === '#eventChoice' ? '1' : 'Day out'})
  }
  runInNewContext(script, {
    window: {}, URL,
    localStorage: {getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v)},
    document: {getElementById: () => ({querySelectorAll: () => [el]})},
    ResizeObserver: class {observe() {}}
  })
  return {
    see: text => assert.ok(el.innerHTML.includes(text), 'Missing ' + text),
    click(act) {
      this.see('data-act="' + act + '"')
      el.onclick({target:{closest:()=>({dataset:{act}})}})
    }
  }
}

for (const [width,file] of [[375,'preview.html'],[1280,'drape.html']]) {
  test(file+' wardrobe, studio, event assignment and wear reports', () => {
    const store = new Map()
    const app = launch(store,width,file)
    app.click('Dresses')
    app.click('fav9')
    app.see('Organza gown')
    app.click('Outfits')
    app.click('shuffle')
    app.click('emptyLook')
    app.click('mix8')
    app.click('mix12')
    app.click('nameLook')
    app.click('storeLook')
    app.click('eventLook')
    app.click('assignLook')
    const events = JSON.parse(store.get('moda-events-v3'))
    assert.deepEqual(events[1].pieces,[8,12])
    assert.deepEqual(events[0].pieces,[0,4,6])
    const reopened = launch(store,width,file)
    reopened.click('Favourites')
    reopened.see('Velvet mini dress')
    reopened.click('Outfits')
    reopened.see('Day out')
    reopened.click('Calendar')
    reopened.click('wear1')
    reopened.click('Reports')
    reopened.click('wearStats')
    reopened.see('2 / 18 pieces')
  })
  test(file+' unscheduled day', () => {
    const app = launch(new Map([['moda-events-v3','[]']]),width,file)
    app.click('Home')
    app.click('freshDay')
    app.click('styleDay')
    app.see('Outfit Studio')
  })
}
