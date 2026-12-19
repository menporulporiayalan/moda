const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const {once}=require('node:events')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')

async function test(){
 const browser=await chromium.launch()
 const server=spawn('python3',['-m','tests.hosted_server',...process.argv.slice(2)],{stdio:['ignore','pipe','inherit']})
 try{
  const lines=createInterface({input:server.stdout})
  const [codes]=await once(lines,'line',{signal:AbortSignal.timeout(15000)})
  const [a,b]=codes.split(' ')
  const page=await browser.newPage({ignoreHTTPSErrors:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const password='temporary test only password'
  const login=async (email,code)=>{
   if(code){
    await page.getByRole('button',{name:'Sign up'}).click()
    await page.locator('[name=inviteCode]').fill(code)
    await page.locator('[name=firstName]').fill('Test')
    await page.locator('[name=age]').fill('32')
    await page.locator('[name=sex]').selectOption('Female')
   }
   await page.locator('[name=email]').fill(email)
   await page.locator('[name=password]').fill(password)
   await page.locator('button[type=submit]').click()
   await page.locator('main').waitFor()
  }
  const logout=async()=>{
   await page.locator('[data-act=logout]').click()
   await page.locator('[name=email]').waitFor()
  }
  await page.goto('https://127.0.0.1:9876/')
  await login('a@example.test',a)
  await page.locator('[data-act=Calendar]:visible').click()
  await page.locator('[data-act=newEvent]').click()
  await page.locator('input[name=title]').fill('Private meeting')
  await page.locator('form button.action').click()
  await page.getByText('Changes saved',{exact:true}).waitFor()
  await logout()
  await login('b@example.test',b)
  await page.locator('[data-act=Calendar]:visible').click()
  assert.equal(await page.getByText('Private meeting').count(),0)
  await logout()
  await login('a@example.test')
  await page.locator('[data-act=Calendar]:visible').click()
  await page.getByText('Private meeting').first().waitFor()
  assert.equal(await page.evaluate(()=>localStorage.length),0)
  assert.deepEqual(errors,[])
 }finally{server.kill();await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
