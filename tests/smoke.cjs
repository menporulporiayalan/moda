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
    FormData: class {constructor(form){this.get = key => form.values[key]}},
    localStorage: {removeItem: k => storage.delete(k), getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v)},
    document: {getElementById: () => ({querySelectorAll: () => [el]})},
    ResizeObserver: class {observe() {}}
  })
  return {
    see: text => assert.ok(el.innerHTML.includes(text), 'Missing ' + text),
    edit(values) {
      el.onsubmit({preventDefault(){}, target:{dataset:{piece:'1'}, values}})
    },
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
  test(file+' edit, remove, undo and relaunch', () => {
    const store = new Map()
    let app = launch(store,width,file)
    app.click('item0')
    app.click('editPiece')
    app.edit({title:'Cream & wool',category:'Tops',colour:'Ivory'})
    app = launch(store,width,file)
    app.see('Cream &amp; wool')
    app.click('item0')
    app.click('removePiece')
    app.click('confirmPiece')
    const office = () => JSON.parse(store.get('moda-events-v3'))[0].pieces
    assert.deepEqual(office(),[4,6])
    app.click('undoPiece')
    assert.deepEqual(office(),[0,4,6])
    app.click('removePiece')
    app.click('confirmPiece')
    app = launch(store,width,file)
    assert.deepEqual(office(),[4,6])
    app.click('item1')
    app.see('Straight jeans')
    app.click('Outfits')
    app.click('shuffle')
    app.click('Reports')
    app.see('/ 17 pieces')
  })
  test(file+' unscheduled day', () => {
    const app = launch(new Map([['moda-events-v3','[]']]),width,file)
    app.click('Home')
    app.click('freshDay')
    app.click('styleDay')
    app.see('Outfit Studio')
  })
}

test('failed removal rolls back related records', () => {
  const store = new Map()
  const app = launch(store,375,'preview.html')
  app.click('item0')
  app.click('removePiece')
  const prior = new Map(store)
  store.set = (key,value) => {
    if (key === 'moda-catalog-v1') throw Error('quota exceeded')
    Map.prototype.set.call(store,key,value)
  }
  app.click('confirmPiece')
  app.see('Could not save changes')
  assert.deepEqual(new Map(store),prior)
})
