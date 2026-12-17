const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{await Promise.all([320,390,1440].map(async width=>{
 const p=await b.newPage({viewport:{width,height:844},reducedMotion:width===390?'no-preference':'reduce'})
 p.setDefaultTimeout(3500)
 p.on('pageerror',err=>console.error(err.message))
 await p.goto(require('node:url').pathToFileURL(require('node:path').resolve(process.argv[2]||'../references/interaction.html')).href)
 const click=s=>p.click(s),snap=async s=>{if(await p.evaluate(()=>document.documentElement.scrollWidth)>width)throw Error('overflow '+width+s);if(width===390||width===1440)await p.screenshot({path:'study-'+width+s+'.png',fullPage:true})}
 for(const lang of ['en','es'])for(const kind of ['them','me']){
 await click('#'+lang);await click('#'+kind);await click('#cta');await click('[data-card="3"]');await snap(lang+'design')
 await click('#demo');await click('#next');await snap(lang+'contact');await click('#demo');await click('#next')
 if(kind==='them'){await click('#demo');await p.locator('fieldset').nth(1).locator('label').last().click();await p.locator('fieldset').last().locator('label').last().click();await p.fill('[name=cc]','xyz@example.com');await snap(lang+'gift');await click('#next')}
 await snap(lang+'review');await click('[data-edit="1"]');await click('[data-card="2"]');await click('#next');assert.match(await p.textContent('#g1'),/Tree Light/)
 await click('#next');await p.waitForSelector('.receipt');await snap(lang+'done');await click('#next')
 console.log(width,lang,kind,'OK')
 }
 await p.close()
 }))}finally{await b.close()}
})()
