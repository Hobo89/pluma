import {fixture} from './fixture.mjs'
import assert from 'node:assert/strict'
const origin='https://pluma-vouchers-staging.pluma-life.workers.dev'
async function check(status,delta={},host=origin,token=''){
 const r=await fetch(origin+'/api/vouchers',{method:'POST',headers:{Origin:host,'Idempotency-Key':crypto.randomUUID(),'Content-Type':'application/json'},body:JSON.stringify({order:{...fixture(),...delta},token})})
 assert.equal(r.status,status,await r.clone().text())
 const response=await r.json()
 assert.deepEqual(Object.keys(response),['code'])
 console.log(status,response.code)
}
await check(403,{},'https://example.com')
await check(400,{cents:100})
await check(400,{kind:'self'})
await check(400,{count:5,minutes:120})
await check(400,{email:'test@example.net'})
await check(403)
await check(403,{},origin,'invalid-test-token')
