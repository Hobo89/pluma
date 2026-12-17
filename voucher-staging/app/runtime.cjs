const {Miniflare,Response}=require('miniflare')
const assert=require('node:assert/strict')
;(async()=>{
 const {fixture}=await import('./fixture.mjs')
 for(const stage of ['staging','production']){
 const host=stage==='staging'?'pluma-vouchers-staging.pluma-life.workers.dev':'pluma.life'
 const origin='https://'+host
 let creates=0,mail=0,acks=0,check=0
 const mf=new Miniflare({
   modules:true,scriptPath:'staging.js',compatibilityDate:process.env.MINIFLARE_WORKERD_PATH?'2026-09-01':'2026-07-30',
   durableObjects:{REQUESTS:{className:'Voucher',useSQLite:true}},
   bindings:{STAGE:stage,TURNSTILE_SECRET:'fixture',NOTION_TOKEN:'fixture',RESEND_API_KEY:'fixture'},
   outboundService:async req=>{
     const u=new URL(req.url)
     if(u.hostname==='challenges.cloudflare.com'){
       check++
       return Response.json({success:true,action:'voucher_request',hostname:host})
     }
     if(u.hostname==='api.notion.com'&&req.method==='POST'&&u.pathname==='/v1/pages'){
       creates++
       const data=await req.json()
       assert.equal(data.parent.data_source_id,stage==='staging'?'c8c82c31-8f86-4c89-a4de-1e91c0143970':'4d188f02-0d84-49ea-b70e-6fbec8968630')
       return Response.json({id:'stub'})
     }
     if(u.hostname==='api.notion.com'&&req.method==='PATCH'){acks++;return Response.json({id:'stub'})}
     if(u.hostname==='api.resend.com'){
       const body=await req.json()
       assert.deepEqual(body.to,[stage==='staging'?'delivered@resend.dev':'pluma-test@example.com'])
       mail++
       return Response.json({id:'stub'})
     }
     throw Error('Unexpected request')
   }
 })
 try{
   const url='https://example.test/api/vouchers'
   for(const lang of ['en','es'])for(const kind of ['gift','self'])for(const count of kind==='self'?[5,10]:[1,5,10])for(const minutes of count===1?[60,90,120]:[60,90]){
     const order=fixture(kind,count,minutes,lang),key=crypto.randomUUID()
     const call=()=>mf.dispatchFetch(url,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({order,token:'synthetic'})})
     const r=await call(),v=await r.json()
     assert.equal(r.status,200,JSON.stringify(v));assert.equal(v.confirmation,'sent')
     if(stage==='production')assert.equal(r.headers.get('Access-Control-Allow-Origin'),origin)
     const repeat=await call()
     assert.deepEqual(await repeat.json(),v)
   }
   assert.deepEqual([creates,mail,acks,check],[22,22,22,44])
   console.log(stage,'workerd with stub providers',{creates,mail,acks,check})
 }finally{await mf.dispose()}
 }
})()
