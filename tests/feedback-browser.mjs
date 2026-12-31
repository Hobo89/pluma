import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 for(const [locale,expected,width] of [['fr-FR','fr',375],['es-ES','es',390],['en-GB','en',1280],['de-DE','en',320]]){
  const page=await browser.newPage({locale,viewport:{width,height:820}});
  const sent=[];
  await page.route('**/*',async r=>{
   const url=new URL(r.request().url());
   if(url.origin==='https://pluma.life'&&['/feedback/','/feedback/form.css','/feedback/form.js'].includes(url.pathname)){
    const name=url.pathname.split('/').pop()||'index.html';
    return r.fulfill({body:await readFile(new URL('../public/feedback/'+name,import.meta.url)),contentType:name.endsWith('html')?'text/html; charset=utf-8':name.endsWith('css')?'text/css':'text/javascript'});
   }
   if(url.origin==='https://pluma-wallet-studio-pilot.pluma-life.workers.dev'&&url.pathname==='/community-feedback'){
    const headers={'Access-Control-Allow-Origin':'https://pluma.life','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST'};
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
    sent.push(r.request().postDataJSON());
    return r.fulfill({status:sent.length===1?503:200,headers,json:{saved:sent.length===2}});
   }
   return r.abort();
  });
  await page.goto('https://pluma.life/feedback/');
  assert.equal(await page.locator('html').getAttribute('lang'),expected);
  assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/noindex/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.click('button');assert.equal(sent.length,0);
  await page.locator('textarea').first().fill('synthetic test');
  await page.selectOption('select',expected==='fr'?'es':'fr');
  await page.click('button');await page.waitForFunction(()=>!document.querySelector('button').disabled);
  assert.equal(await page.locator('textarea').first().inputValue(),'synthetic test');
  await page.click('button');await page.locator('form').waitFor({state:'hidden',timeout:3000});
  assert.equal(sent.length,2);assert.deepEqual(sent[0],sent[1]);
  assert.equal(await page.locator('textarea').first().inputValue(),'');
  console.log(locale,width,'passed');await page.close();
 }
}finally{await browser.close()}
