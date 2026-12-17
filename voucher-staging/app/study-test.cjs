const {chromium}=require('playwright'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 for(const width of [320,390,1440]){
 const page=await b.newPage({viewport:{width,height:width===320?568:width===390?844:900},reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 await page.goto(pathToFileURL(require('node:path').resolve('../references/interaction.html')).href)
 await page.evaluate(()=>document.fonts.ready)
 for(const lang of ['en','es']){
 await page.click('#'+lang)
 for(const path of ['them','me']){
 await page.click('#'+path)
 assert.equal(await page.locator('#counts input').count(),path==='them'?3:2)
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
 if(width===390&&lang==='en')assert(await page.locator('#cta').evaluate(el=>el.getBoundingClientRect().bottom<=844))
 assert(await page.evaluate(()=>Array.from(document.querySelectorAll('video')).every(v=>v.paused)))
 if(lang==='en'&&width>320)await page.screenshot({path:'study-'+width+'-'+path+'.png',fullPage:true})
 await page.locator('#counts label').last().click()
 await page.locator('#times label').last().click()
 assert.match(await page.textContent('#amount'),/552[.,]50/)
 await page.click('#cta');await page.locator('#swatches button').nth(3).click()
 await page.click('#back')
 assert.match(await page.textContent('#amount'),/552[.,]50/)
 }
 }
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'passed')
 }
 }finally{await b.close()}
})()
