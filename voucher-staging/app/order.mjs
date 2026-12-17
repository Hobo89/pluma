import {quote,designs,palette,euro} from './public/pricing.mjs'
export const sources={staging:'c8c82c31-8f86-4c89-a4de-1e91c0143970',production:'4d188f02-0d84-49ea-b70e-6fbec8968630'}
function check(ok){if(!ok)throw new Error('invalid')}
function clean(v,max=80,optional=false){
  if(optional && v==null)return ''
  check(typeof v==='string' && v.length<=max && !/[<>\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(v))
  const s=v.normalize('NFC').trim().replace(/\s+/gu,' ')
  check(optional||s.length)
  return s
}
const email=v=>{
  const s=clean(v,254).toLowerCase()
  check(/^[^\s@,;:<>"]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(s))
  return s
}
const phone=v=>{
  const s=clean(v,32,true)
  check(!s||(/^\+?[\d ().-]+$/.test(s)&&/^\d{7,15}$/.test(s.replace(/\D/g,''))))
  return s
}
function pick(v,options){check(options.includes(v));return v}
export function validate(data){
  const {kind,count,minutes,cents}=data
  const price=quote(kind,count,minutes)
  check(price && price.cents===cents)
  let allowed='kind count minutes cents lang first last email phone language words colors design'
  const out={kind,count,minutes,cents,lang:pick(data.lang,['en','es']),first:clean(data.first),last:clean(data.last),
    email:email(data.email),phone:phone(data.phone),language:pick(data.language,['','English','Español']),
    words:clean(data.words,240),design:pick(data.design,designs)}
  check(/\p{L}/u.test(out.words))
  check(Array.isArray(data.colors)&&data.colors.length<=2)
  out.colors=data.colors.map(v=>{
    const c=clean(v,40)
    check(palette.includes(c)||/^(#[\da-f]{3}(?:[\da-f]{3})?|[\p{L}\p{M}][\p{L}\p{M} ’'-]*)$/iu.test(c))
    return c
  })
  check(new Set(out.colors.map(c=>c.toLowerCase())).size===out.colors.length)
  if(kind==='gift'){
    allowed+=' recipient surname destination recipientPhone message gifters multiple date'
    Object.assign(out,{recipient:clean(data.recipient),surname:clean(data.surname,80,true),
      destination:pick(data.destination,['buyer','direct']),recipientPhone:phone(data.recipientPhone),
      message:clean(data.message,800,true),gifters:clean(data.gifters,240),
      multiple:pick(data.multiple,['Yes','No']),date:clean(data.date,10,true)})
    if(out.date){
      const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid'}).format(new Date())
      check(/^\d{4}-\d{2}-\d{2}$/.test(out.date)&&new Date(out.date).toISOString().slice(0,10)===out.date&&out.date>=today)
    }
    if(out.destination==='direct'){allowed+=' recipientEmail';out.recipientEmail=email(data.recipientEmail)}
    if(out.multiple==='Yes'){
      allowed+=' include'
      out.include=pick(data.include,['Yes','No'])
      if(out.include==='Yes'){
        allowed+=' cc'
        out.cc=[...new Set(clean(data.cc,1800).split(/[,;]/).map(email))]
        check(out.cc.length<=20&&!out.cc.includes(out.recipientEmail||out.email))
      }
    }
  }
  check(Object.keys(data).every(k=>allowed.split(' ').includes(k)))
  return out
}
export function properties(o,ref,stage,at){
  const rich=content=>[{type:'text',text:{content}}],str=v=>({rich_text:rich(v)}),
    select=name=>({select:{name}}),status=name=>({status:{name}}),date=start=>({date:{start}})
  const p={Request:{title:rich(ref)},'Submitted at':date(at),'For whom':select(o.kind==='gift'?'It’s a gift':'For me'),
    'Buyer first name':str(o.first),'Buyer last name':str(o.last),'Buyer email':{email:o.email},
    'Product type':select(o.count===1?'Single session':'Session package'),
    Session:select(o.minutes+' minutes'),'Session minutes':{number:o.minutes},'Session count':{number:o.count},
    'Amount due (EUR)':{number:o.cents/100},'Payment currency':select('EUR'),
    'Payment status':status('Awaiting payment'),'Voucher review':status('Pending'),Fulfillment:status('Not issued'),
    'Nature words':str(o.words),Design:str([o.design,...o.colors].join(' · ')),
    'Voucher summary':str(o.count+' × '+o.minutes+' min · '+euro(o.cents,o.lang)+' · '+o.lang.toUpperCase()),
    'Include gifters in delivery':select(o.include||'No'),'Acknowledgement status':status('Pending')}
  if(stage==='staging')p['Test marker']=str('Pluma voucher staging')
  if(o.phone)p['Buyer phone']={phone_number:o.phone}
  if(o.language)p['Recipient language']=select(o.language)
  if(o.kind==='gift'){
    p['Recipient first name']=str(o.recipient)
    if(o.surname)p['Recipient last name']=str(o.surname)
    if(o.recipientEmail)p['Recipient email']={email:o.recipientEmail}
    if(o.recipientPhone)p['Recipient phone']={phone_number:o.recipientPhone}
    p['Requested email destination']=select(o.destination==='direct'?'Send it directly to them':'Email it to me')
    p['Multiple gifters']=select(o.multiple)
    p['Gifter names']=str(o.gifters)
    if(o.message)p['Gift message']=str(o.message)
    if(o.cc)p['Gifter CC emails']=str(o.cc.join(', '))
    if(o.date)p['Requested send date']=date(o.date)
  }else p['Delivery to']=select('Buyer')
  return p
}
