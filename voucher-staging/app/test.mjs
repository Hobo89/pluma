import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fixture} from './fixture.mjs'
import {validate,properties,sources} from './order.mjs'
import {Voucher,api,confirmation} from './worker.mjs'
const matrix=[[1,60,4500],[1,90,6500],[1,120,8500],[5,60,20250],[5,90,29250],[10,60,38250],[10,90,55250]]
for(const lang of ['en','es'])for(const kind of ['gift','self'])for(const [count,minutes,cents] of matrix){
 if(kind==='self'&&count===1)continue
 test([kind,count,minutes,lang].join(' '),()=>{
   const order=validate(fixture(kind,count,minutes,lang))
   const p=properties(order,'PL-TEST','production',new Date().toISOString())
   assert.equal(p['Amount due (EUR)'].number,cents/100)
   assert.equal(p['Session count'].number,count)
   assert.equal(p['Session minutes'].number,minutes)
   assert.equal(p['Test marker'],undefined)
   assert.equal(p['Payment status'].status.name,'Awaiting payment')
   assert.equal(p.Fulfillment.status.name,'Not issued')
   assert.equal(p['Voucher review'].status.name,'Pending')
   assert.equal(p['Recipient language'].select.name,lang==='es'?'Español':'English')
   assert.equal(p['Include gifters in delivery'].select.name,kind==='gift'?'Yes':'No')
   assert.equal(p['For whom'].select.name,kind==='gift'?'It’s a gift':'For me')
   assert.equal(p['Product type'].select.name,count===1?'Single session':'Session package')
   assert.equal(p['Delivery to']?.select.name,kind==='self'?'Buyer':undefined)
   assert.equal(p['Recipient email']?.email,kind==='gift'?'gift@example.com':undefined)
   const message=confirmation(order,'PL-TEST')
   assert.match(message.text,/PL-TEST/)
   assert.ok(message.text.includes(lang==='es'?'un día laborable':'one business day'))
 })
}
test('reject invalid combinations, totals, dates, scripts, missing delivery and CC',()=>{
 for(const delta of [{kind:'self'},{count:5,minutes:120},{minutes:'60'},{cents:4499},{words:' '},{first:'<img>'},{phone:'124'},{date:'2099-02-29'},{cc:'bad'},{recipientEmail:''},{include:'No'},{colors:['Red','Red']},{status:'Paid'},{language:'Other'}])assert.throws(()=>validate({...fixture(),...delta}))
 const passed=fixture();passed.destination='buyer';delete passed.recipientEmail
 assert.equal(properties(validate(passed),'TEST','staging','now')['Recipient email'],undefined)
})
const origin='https://pluma-vouchers-staging.pluma-life.workers.dev'
function harness(t,mode='ok'){
 const store=new Map(),env={STAGE:'staging',NOTION_TOKEN:'fixture',RESEND_API_KEY:'fixture',TURNSTILE_SECRET:'fixture'}
 const counts={post:0,mail:0,query:0,patch:0}
 const key=crypto.randomUUID()
 const object=new Voucher({storage:{put:(k,v)=>store.set(k,structuredClone(v)),get:k=>structuredClone(store.get(k)),delete:k=>store.delete(k),setAlarm:()=>{}}},env)
 env.REQUESTS={getByName:()=>({fetch:(url,init)=>object.fetch(new Request(url,init))})}
 t.mock.method(globalThis,'fetch',async(url,init)=>{
   if(url.includes('siteverify'))return Response.json({success:mode!=='reject',hostname:mode==='host'?'localhost':new URL(origin).hostname,action:mode==='action'?'login':'voucher_request'})
   if(url.includes('resend.com')){
     counts.mail++
     if(mode==='retryMail'&&counts.mail===1)return new Response('',{status:500})
     return Response.json({id:'m'})
   }
   if(url.endsWith('/query')){
     counts.query++
     return Response.json({results:mode==='lost'?[]:[{id:'p'}]})
   }
   if(init.method==='PATCH'){counts.patch++;return Response.json({})}
   if(init.method==='GET')return Response.json({properties:{'Buyer email':{email:'pluma-test@example.com'}}})
   counts.post++
   if(mode==='timeout'||mode==='lost')throw Error('network')
   if(mode==='rate'&&counts.post===1)return new Response('',{status:429,headers:{'Retry-After':'0.01'}})
   if(mode==='refused'&&counts.post===1)return new Response('',{status:400})
   return Response.json({id:'p'})
 })
 const call=(change={},headers={})=>api(new Request(origin+'/api/vouchers',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','Idempotency-Key':key,...headers},body:JSON.stringify({order:{...fixture(),...change},token:'fixture'})}),env)
 return {call,object,counts,store}
}
for(const mode of ['ok','timeout','lost','rate','refused','retryMail','host','action','reject']){
 test('submission '+mode,async t=>{
   const {call,counts,object,store}=harness(t,mode)
   assert.equal((await call({cents:1})).status,400)
   assert.equal((await call({},{Origin:'https://example.com'})).status,403)
   let r=await call()
   if(['host','action','reject'].includes(mode)){assert.equal(r.status,403);assert.equal(counts.post,0);return}
   if(mode==='refused'){assert.equal(r.status,503);r=await call()}
   if(mode==='lost'){assert.equal(r.status,503);await call();assert.equal(counts.post,1);assert.equal(counts.mail,0);return}
   assert.equal(r.status,200)
   const result=await r.json()
   assert.match(result.reference,/^PL-[A-F0-9]{20}$/)
   if(mode==='retryMail'){assert.equal(result.confirmation,'pending');await object.alarm()}
   assert.equal((await (await call()).json()).reference,result.reference)
   assert.equal((await call({first:'Changed'})).status,409)
   assert.equal(counts.mail,mode==='retryMail'?2:1)
   assert.equal(counts.post,['rate','refused'].includes(mode)?2:1)
   assert.equal(counts.patch,1)
   assert.doesNotMatch(JSON.stringify(store.get('order')),/example.com|Synthetic/)
 })
}
test('concurrent retries commit once',async t=>{
 const {call,counts}=harness(t)
 const r=await Promise.all([call(),call(),call()])
 assert(r.some(x=>x.ok));assert.equal(counts.post,1);assert.equal(counts.mail,1)
})
