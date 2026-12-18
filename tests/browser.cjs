const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')

async function check() {
  fs.mkdirSync('screenshots', {recursive:true})
  const browser = await chromium.launch()
  try {
    for (const width of [375, 1280]) {
      const page = await browser.newPage({viewport:{width,height:840}})
      const errors = []
      page.on('pageerror', err => errors.push(err.message))
      await page.goto('http://127.0.0.1:8765/')
      await page.waitForFunction(() => !!navigator.serviceWorker?.controller, null, {timeout:15000})
      for (const tab of ['Wardrobe','Outfits','Calendar','Reports','Favourites','Home']) {
        await page.locator('[data-act="'+tab+'"]:visible').first().click()
        await page.locator('main').waitFor()
        await page.screenshot({path:'screenshots/'+width+'-'+tab+'.png',fullPage:true})
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true,tab)
      }
      await page.locator('[data-backup]').click()
      const backup = JSON.parse(await page.locator('dialog textarea').inputValue())
      assert.equal(backup.version,1)
      backup.favourites=[9]
      await page.locator('dialog textarea').fill(JSON.stringify(backup))
      page.once('dialog', d=>d.accept())
      await Promise.all([page.waitForEvent('load'),page.locator('#restoreData').click()])
      await page.context().setOffline(true)
      await page.reload()
      await page.locator('main').waitFor()
      assert.equal(await page.locator('[data-act=fav9]').getAttribute('aria-pressed'),'true')
      assert.equal(await page.locator('[data-act=fav0]').getAttribute('aria-pressed'),'false')
      assert.deepEqual(errors,[])
      await page.context().close()
    }
  } finally {await browser.close()}
}
check().catch(error=>{console.error(error);process.exitCode=1})
