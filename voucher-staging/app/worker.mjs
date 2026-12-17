import {sources,validate,properties} from './order.mjs'
import {euro} from './public/pricing.mjs'
import {serve} from './assets.mjs'
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
const fail=(code,status)=>json({code},status)
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('')
async function notion(env,path,body,method='POST',creating=false){
  for(let i=0;i<3;i++){
    let response
    try{
      response=await fetch('https://api.notion.com/v1/'+path,{method,signal:AbortSignal.timeout(7000),
        headers:{Authorization:'Bearer '+env.NOTION_TOKEN,'Notion-Version':'2025-09-03','Content-Type':'application/json'},
        body:body?JSON.stringify(body):undefined})
      if(response.ok)return await response.json()
    }catch{}
    if(response?.status===429){
      const seconds=Number(response.headers.get('Retry-After')||1)
      if(seconds>4||i===2)throw new Error('refused')
      await sleep(seconds*1000)
    }else if(response && response.status>=400 && response.status<500 && response.status!==408)throw new Error('refused')
    else if(creating||i===2)throw new Error('uncertain')
    else await sleep(350*(i+1))
  }
}
export function confirmation(order,reference){
  const es=order.lang==='es',summary=order.count+' × '+order.minutes+' min · '+euro(order.cents,order.lang)
  return {subject:es?'Pluma · Solicitud recibida':'Pluma · Request received',
    text:[es?'Gracias por solicitar tu bono de masaje.':'Thank you for requesting a massage voucher.',
      summary,(es?'Referencia ':'Reference ')+reference,
      es?'Aún no has pagado. Te escribiré en un día laborable para confirmar los detalles y organizar el pago.':'No payment has been taken. I’ll email you within one business day to confirm the details and arrange payment.',
      'Stephen · Pluma','stephen@pluma.life'].join('\n\n')}
}
async function send(env,state,to){
  const r=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(8000),
    headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'voucher/'+state.reference},
    body:JSON.stringify({from:'Pluma <stephen@pluma.life>',to:[env.STAGE==='staging'?'delivered@resend.dev':to],...confirmation(state,state.reference)})})
  if(!r.ok)throw Error('mail')
  const {id}=await r.json()
  if(!id)throw Error('mail')
  return id
}
// One durable object per random key. Persist no names, addresses or message bodies.
export class Voucher {
  constructor(ctx,env){this.storage=ctx.storage;this.env=env}
  async save(state){await this.storage.put('order',state)}
  async find(state){
    const r=await notion(this.env,'data_sources/'+sources[this.env.STAGE]+'/query',
      {filter:{property:'Request',title:{equals:state.reference}},page_size:2})
    if(r.results?.length!==1)return false
    state.page=r.results[0].id
    await this.save(state)
    return true
  }
  async fetch(req){
    const {order,key}=await req.json()
    const fp=await hash(JSON.stringify(order))
    if(this.busy)return fail('retry',409)
    this.busy=true
    try{
      const env=this.env
      let state=await this.storage.get('order')
      if(state&&state.fp!==fp)return fail('changed',409)
      if(!state){
        const {count,minutes,lang,cents}=order
        state={reference:'PL-'+(await hash(key)).slice(0,20).toUpperCase(),count,minutes,lang,cents,fp,at:new Date().toISOString(),attempt:0}
        await this.storage.setAlarm(Date.now()+60000)
        await this.save(state)
        try{
          const created=await notion(env,'pages',{parent:{type:'data_source_id',data_source_id:sources[env.STAGE]},
            properties:properties(order,state.reference,env.STAGE,state.at)},'POST',true)
          if(!created?.id)throw Error('uncertain')
          state.page=created.id
          await this.save(state)
        }catch(e){
          if(e.message==='refused'){await this.storage.delete('order');return fail('retry',503)}
        }
      }
      // A timeout may follow a committed create. A read is safe. A second create is not.
      if(!state.page){
        try{await this.find(state)}catch{}
        if(!state.page)return json({code:'checking',reference:state.reference},503)
      }
      if(!state.done && !state.attempt)await this.notify(state,order.email)
      return json({reference:state.reference,confirmation:state.done?'sent':'pending'})
    }catch{return fail('retry',503)}finally{this.busy=false}
  }
  async notify(state,to){
    const env=this.env
    if(!env.RESEND_API_KEY)return
    if(!state.message){
      try{
        if(!to)to=(await notion(env,'pages/'+state.page,null,'GET')).properties['Buyer email'].email
        state.message=await send(env,state,to)
        state.sentAt=new Date().toISOString()
        await this.save(state)
      }catch{return}
    }
    try{
      await notion(env,'pages/'+state.page,{properties:{'Acknowledgement status':{status:{name:'Sent'}},
        'Acknowledgement message ID':{rich_text:[{text:{content:state.message}}]},
        'Acknowledgement sent at':{date:{start:state.sentAt}}}},'PATCH')
      state.done=true
      await this.save(state)
    }catch{}
  }
  async alarm(){
    if(this.busy)return this.storage.setAlarm(Date.now()+60000)
    this.busy=true
    try{
      const state=await this.storage.get('order')
      if(!state||state.done)return
      const elapsed=Date.now()-Date.parse(state.at)
      if(elapsed>20*3600000||state.attempt>=10){
        if(state.page&&!state.message)await notion(this.env,'pages/'+state.page,{properties:{'Acknowledgement status':{status:{name:'Failed'}}}},'PATCH')
        return
      }
      state.attempt++
      await this.storage.setAlarm(Date.now()+Math.min(3600000,60000*2**state.attempt))
      await this.save(state)
      if(state.page||await this.find(state))await this.notify(state)
    }finally{this.busy=false}
  }
}
export async function api(req,env){
  const stage=env.STAGE
  if(!Object.hasOwn(sources,stage))return fail('offline',503)
  const origin=stage==='production'?'https://pluma.life':'https://pluma-vouchers-staging.pluma-life.workers.dev'
  if(req.headers.get('Origin')!==origin)return fail('origin',403)
  if(req.method!=='POST'||req.headers.get('Content-Type')?.split(';')[0]!=='application/json')return fail('invalid',400)
  const key=req.headers.get('Idempotency-Key')
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(key||''))return fail('invalid',400)
  let order,token
  try{
    let size=0
    const chunks=[]
    for await(const part of req.body){
      size+=part.byteLength
      if(size>16384)return fail('invalid',413)
      chunks.push(part)
    }
    const body=JSON.parse(await new Blob(chunks).text())
    if(Object.keys(body).some(k=>!['order','token'].includes(k)))return fail('invalid',400)
    order=validate(body.order)
    token=body.token
    if(stage==='staging'&&![order.email,order.recipientEmail,...order.cc||[]].filter(Boolean).every(s=>s.endsWith('@example.com')))return fail('test',400)
  }catch{return fail('invalid',400)}
  if(!env.TURNSTILE_SECRET)return fail('offline',503)
  if(typeof token!=='string'||!token||token.length>2048)return fail('challenge',403)
  try{
    const r=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',
      body:new URLSearchParams({response:token,secret:env.TURNSTILE_SECRET}),signal:AbortSignal.timeout(10000)})
    const check=await r.json()
    if(!r.ok||check.success!==true||check.action!=='voucher_request'||check.hostname!==new URL(origin).hostname)return fail('challenge',403)
  }catch{return fail('challenge',403)}
  if(!env.NOTION_TOKEN||!env.RESEND_API_KEY)return fail('offline',503)
  return env.REQUESTS.getByName(key).fetch('https://internal/order',{method:'POST',body:JSON.stringify({order,key})})
}
export default {async fetch(req,env){
  const path=new URL(req.url).pathname
  try{
    if(path==='/api/vouchers'){
      const origin='https://pluma.life'
      const response=req.method==='OPTIONS'?new Response(null,{status:204}):await api(req,env)
      if(env.STAGE==='production'&&req.headers.get('origin')===origin){
        const headers=new Headers(response.headers)
        headers.set('Access-Control-Allow-Origin',origin)
        headers.set('Access-Control-Allow-Headers','Content-Type, Idempotency-Key')
        headers.set('Access-Control-Allow-Methods','POST, OPTIONS')
        return new Response(response.body,{status:response.status,headers})
      }
      return response
    }
    return env.STAGE==='staging'?serve(path):new Response(null,{status:404})
  }catch{return fail('retry',503)}
}}
