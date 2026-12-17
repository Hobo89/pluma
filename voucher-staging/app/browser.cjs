const {chromium}=require('playwright'),assert=require('node:assert/strict')
const hosted='https://pluma-vouchers-staging.pluma-life.workers.dev/'
;(async()=>{
 const {validate}=await import('./order.mjs')
 const b=await chromium.launch({channel:'chrome',headless:true})
 const local=process.argv.includes('--staging')?null:require('./preview.cjs')()
 try{
 if(local)await new Promise(r=>local.listen(0,'127.0.0.1',r))
 const base=local?'http://127.0.0.1:'+local.address().port+'/':hosted
 const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
 p.setDefaultTimeout(15000)
 const errors=[]
 p.on('pageerror',e=>console.log(e.message)||errors.push(e.message))
 let last,seen=0
 await p.route('https://challenges.cloudflare.com/**',r=>r.fulfill({contentType:'text/javascript',body:'window.turnstile={render:(s,o)=>{o.callback("fixture");return 1},remove(){},reset(){}}'}))
 await p.route('**/api/vouchers',async r=>{
   last=r.request().postDataJSON().order
   await r.fulfill({json:{reference:'PL-SYNTHETIC'}})
 })
 const f=(k,v)=>p.fill('[name='+k+']',v),sel=(k,v)=>p.selectOption('[name='+k+']',v),pick=(k,v)=>p.locator('[name="'+k+'"][value="'+v+'"]').locator('..').click()
 for(const lang of ['en','es'])for(const kind of ['gift','self'])for(const count of kind==='self'?[5,10]:[1,5,10])for(const minutes of count===1?[60,90,120]:[60,90]){
   console.log(seen); await p.goto(base+'?lang='+lang,{waitUntil:'domcontentloaded'})
   await p.waitForSelector('.tabs button')
   if(kind==='self')await p.click('.tabs button:first-child')
   if(await p.locator('#start').isVisible())await p.click('#start')
   for(const [k,v] of Object.entries({count,minutes}))await p.locator('[name='+k+'][value="'+v+'"]').locator('..').click()
   await p.click('#design')
   await p.click('[data-design="'+seen%5+'"]')
   await f('words','montaña, luz, mar')
   await sel('color0','Blue');await sel('color1','custom');await f('custom1','#ff0033')
   await p.click('#next')
   await f('first','Test');await f('last','Pluma');await f('email','voucher@example.com')
   await sel('language',lang==='es'?'Español':'English')
   await p.click('#next')
   if(kind==='gift'){
    await f('recipient','Test')
    await pick('destination',seen%2?'direct':'buyer')
    if(seen%2)await f('recipientEmail','gift@example.com')
    await pick('multiple',seen%2?'No':'Yes')
    if(!(seen%2)){await pick('include','Yes');await f('cc','other@example.com')}
    await f('gifters','Test');await p.click('#next')
   }
   await p.waitForSelector('#review')
   if(seen===0||seen===21){
     await p.click('#back');await p.click('#next');await p.click(lang==='es'?'#lang-en':'#lang-es');await p.click('#'+(lang==='es'?'lang-es':'lang-en'))
     await p.screenshot({path:'summary-'+lang+'.png',fullPage:true})
   }
   await p.waitForFunction(()=>window.turnstile)
   await p.click('#next')
   await p.waitForSelector('#receipt')
   const o=validate(last)
   assert.deepEqual([o.lang,o.kind,o.count,o.minutes],[lang,kind,count,minutes])
   assert.equal(await p.evaluate(()=>document.body.scrollWidth),390)
   seen++
 }
 assert.deepEqual(errors,[])
 console.log('Browser journeys with simulated verification and transport:',seen)
 }finally{local?.close();await b.close()}
})()
