const $=s=>document.querySelector(s),b=$('#pause'),icon=$('#pause path'),pauseIcon=icon.getAttribute('d');
let video=$('video.gift'),playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
function motion(on){
  playing=on;
  const current=video;
  if(on)current.play().catch(()=>{if(video===current && current.paused)motion(false)});
  else current.pause();
  document.querySelectorAll('.cards').forEach(el=>el.style.animationPlayState=on?'running':'paused');
  icon.setAttribute('d',on?pauseIcon:'M4 2L14 8L4 14Z');
  b.setAttribute('aria-label',on?t('Pause motion','Pausar movimiento'):t('Play motion','Reproducir movimiento'));
}
b.onclick=()=>motion(!playing);
import {packages,quote,euro,designs,palette} from './pricing.mjs'
import {sitekey,endpoint,stage} from './config.mjs'
const t=(en,es)=>lang==='es'?es:en
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function initialLanguage(){
  let language=new URLSearchParams(location.search).get('lang')
  try{language ||= localStorage.getItem('language')}catch{}
  return (language||navigator.language).toLowerCase().startsWith('es')?'es':'en'
}
let lang=initialLanguage()
let step=0,gift=true,busy=false,widget,token='',result,loader,editing=0,returnToReview=false,shownCents=null
const state={language:'',colors:['',''],destination:'',multiple:'',include:''}
const paths=[{count:5,minutes:60,design:designs[2]},{count:1,minutes:60,design:designs[0]}]
const path=()=>paths[+gift], money=cents=>euro(cents,lang)
const price=()=>quote(gift?'gift':'self',path().count,path().minutes)
const total=()=>path().count+' × '+path().minutes+' min · '+money(price().cents)
const cta=()=>gift?t('Request a gift voucher','Solicitar un bono regalo'):t('Request my pass','Solicitar mi bono')
const nextLabel=()=>t('Continue','Continuar')
const privateText=()=>t('We use your details to arrange, deliver and track this voucher. No marketing sign-up. Please omit health information.','Usamos tus datos para gestionar, enviar y hacer el seguimiento del bono. Sin suscripción comercial. No incluyas datos de salud.')
const form=$('#journey')
function play(el,frames,duration=240){
  if(!el||reduce.matches)return
  el.getAnimations().forEach(a=>a.cancel())
  el.animate(frames,{duration,easing:'cubic-bezier(.22,.61,.36,1)'})
}
function settle(el){play(el,[{transform:'translateY(-3px)',opacity:.64},{transform:'none',opacity:1}])}
function tint(el){play(el,[{backgroundColor:'#ffe4c5'},{backgroundColor:'transparent'}])}
function notice(){return stage==='staging'?`<p class="notice">${t('Test only. Use fictional names and @example.com addresses. No real deliveries.','Solo pruebas. Usa nombres ficticios y correos @example.com. Sin envíos reales.')}</p>`:''}
function renderHome(){
  document.body.classList.toggle('personal',!gift)
  video.pause()
  video=$(gift?'video.gift':'video.self')
  motion(playing)
  $('#who').setAttribute('aria-label',t('Who is it for?','¿Para quién es?'))
  $('#who').innerHTML=`<button type="button" aria-pressed="${!gift}">${t('For me','Para mí')}</button><button type="button" aria-pressed="${gift}">${t('It’s a gift','Es un regalo')}</button>`
  document.querySelectorAll('#who button').forEach((btn,i)=>btn.onclick=()=>{
    if(gift===!!i)return
    gift=!!i
    renderHome()
    document.querySelectorAll('#who button')[i].focus({preventScroll:true})
  })
  const from=money(packages[0].prices[60])
  $('#intro').innerHTML=gift
    ?`<h1>${t('Give a massage','Regala un masaje')}</h1><p>${t('From '+from+' at my home studio in Valencia.','Desde '+from+' en mi estudio en casa en Valencia.')}</p>`
    :`<h1>${t('Time for you','Tiempo para ti')}</h1><p>${t('Save '+packages[1].discount+'% on five massages or '+packages[2].discount+'% on ten.','Ahorra un '+packages[1].discount+' % con cinco masajes o un '+packages[2].discount+' % con diez.')}</p><p>${t('My home studio in Valencia','Mi estudio en casa en Valencia')}</p>`
  renderRates()
}
function choice(name,list,text){
  const o=path()
  return '<div class="choices">'+list.map(n=>`<label class="opt"><input type="radio" name="${name}" value="${n}" ${n===o[name]?'checked':''}>${text(n)}</label>`).join('')+'</div>'
}
function renderRates(){
  const o=path(),p=price(),pack=packages.find(x=>x.count===o.count)
  const changed=shownCents!==null&&shownCents!==p.cents
  shownCents=p.cents
  const sessions=t('Sessions','Sesiones')+(pack.discount?t(' · '+pack.discount+'% off',' · '+pack.discount+' % de descuento'):'')
  const action=returnToReview?t('Save changes','Guardar cambios'):(gift?t('Personalise their card','Personalizar la tarjeta'):t('Personalise my pass','Personalizar mi bono'))
  $('#rates').innerHTML=`<fieldset><legend>${sessions}</legend>${choice('count',packages.filter(x=>gift||x.count>1).map(x=>x.count),n=>String(n))}</fieldset>
  <fieldset><legend>${t('Time per session','Duración por sesión')}</legend>${choice('minutes',Object.keys(pack.prices).map(Number),n=>n+' min')}</fieldset>
  <div id="total" aria-live="polite"><span>${o.count} × ${o.minutes} min${p.saved?' · '+t('You save ','Ahorras ')+money(p.saved):''}</span><strong>${money(p.cents)}</strong></div>
  <button class="cta" id="design" type="button">${esc(action)}${returnToReview?'':' →'}</button>
  <p class="note">${t('No payment now. I’ll email you within one business day.','No pagas ahora. Te escribiré en un día laborable.')}</p>
  <div id="terms">${p.saved?t('First visit within 30 days of issue. Valid for '+(o.count===5?3:6)+' months from that visit.','Primera visita en los 30 días siguientes a la emisión. Válido durante '+(o.count===5?3:6)+' meses desde esa visita.'):t('Stephen will confirm validity before payment.','Stephen confirmará la validez antes del pago.')}</div>
  <p class="help"><a href="https://pluma.life/condiciones-bonos/">${t('Voucher terms','Condiciones de los bonos')}</a> · <a href="https://pluma.life/privacidad/">${t('Privacy','Privacidad')}</a></p>`
  if(changed)tint($('#total'))
  $('#rates').onchange=e=>{
    if(!e.target.name)return
    o[e.target.name]=Number(e.target.value)
    if(!price())o.minutes=60
    renderRates()
    $('#rates input[name='+e.target.name+']:checked')?.focus({preventScroll:true})
  }
  $('#design').onclick=()=>{
    if(returnToReview){returnToReview=false;go(4,0);return}
    go(1)
  }
}
const names={
 words:['What do they love?','¿Qué le gusta?'],first:['Your first name','Tu nombre'],last:['Your last name','Tus apellidos'],email:['Your email','Tu correo electrónico'],phone:['Your phone','Tu teléfono'],
 language:['Voucher email language','Idioma del correo del bono'],recipient:['Recipient’s first name','Nombre de quien recibe el regalo'],surname:['Recipient’s last name','Apellidos de quien recibe el regalo'],
 recipientEmail:['Recipient’s email','Correo de quien recibe el regalo'],recipientPhone:['Recipient’s phone','Teléfono de quien recibe el regalo'],destination:['Who gets the email?','¿Quién recibe el correo?'],
 multiple:['Is this a group gift?','¿Es un regalo en grupo?'],gifters:['Who’s it from?','¿De parte de quién?'],message:['Personal message','Mensaje personal'],
 include:['Copy gifters on the delivery email?','¿Poner en copia a quienes regalan?'],cc:['Gifter emails, separated by commas','Correos para copia, separados por comas'],date:['Preferred delivery date','Fecha de entrega preferida'],
 color0:['First colour','Primer color'],color1:['Second colour','Segundo color'],custom0:['Custom colour or hex code','Color o código hexadecimal'],custom1:['Custom colour or hex code','Color o código hexadecimal'],
 design:['Card inspiration','Inspiración para la tarjeta'],colors:['Colours','Colores']
}
const label=k=>t(...names[k])
const translate=v=>({buyer:t('Send it to me','Enviármelo a mí'),direct:t('Send it to them','Enviárselo a quien recibe el regalo'),Yes:t('Yes','Sí'),No:'No',custom:t('Custom colour','Otro color'),...Object.fromEntries(palette.map((v,i)=>[v,t(v,['Rojo','Naranja','Amarillo','Azul','Morado','Marrón'][i])]))})[v]||v
function field(k,type='text',required=true,max=80,autofill='off'){
  const opt=!required&&!k.startsWith('color')?t(' (optional)',' (opcional)'):''
  const attr=`name="${k}" autocomplete="${autofill}" ${required?'required':''}`
  const val=esc(state[k])
  const control=Array.isArray(type)?`<select ${attr}><option value="">${t('Choose','Elige')}</option>${type.map(v=>`<option value="${v}" ${v===state[k]?'selected':''}>${translate(v)}</option>`).join('')}</select>`:
    type==='textarea'?`<textarea ${attr} maxlength="${max}">${val}</textarea>`:
    `<input ${attr} type="${type}" value="${val}" maxlength="${max}" ${type==='date'?'min="'+new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid'}).format(new Date())+'"':''}>`
  return `<label class="field">${label(k)}${opt}${control}</label>`
}
function radios(k,options){
  return `<fieldset><legend>${label(k)}</legend><div class="choices">${options.map(([v,en,es])=>`<label class="opt"><input type="radio" name="${k}" value="${v}" ${state[k]===v?'checked':''} required>${t(en,es)}</label>`).join('')}</div></fieldset>`
}
function design(){
  names.words=gift?['What do they love?','¿Qué le gusta?']:['What do you love?','¿Qué te gusta?']
  const i=designs.indexOf(path().design)
  return `<img id="sample" alt="${esc(path().design)}" src="card${i}.webp">
  <div class="designs">${designs.map((d,n)=>`<button type="button" aria-pressed="${path().design===d}" data-design="${n}"><img src="card${n}.webp" alt="${esc(d)}"></button>`).join('')}</div>
  <p class="caption" role="status" id="caption"><span>${esc(path().design)}</span><span>${i+1} / 5</span></p>
  ${field('words','text',true,240)}<p class="hint">${t('Add one or more words, separated by commas. Try sea, citrus, sun.','Escribe una o más palabras separadas por comas. Por ejemplo, mar, azahar, sol.')}</p>
  <h2 class="sub">${t('Colours (optional)','Colores (opcional)')}</h2><div class="pair">${[0,1].map(n=>field('color'+n,[...palette,'custom'],false)).join('')}</div>
  ${[0,1].map(n=>state['color'+n]==='custom'?field('custom'+n,'text',true,40):'').join('')}`
}
function paintDesign(animate){
  const i=designs.indexOf(path().design)
  const img=$('#sample')
  if(!img)return
  const apply=()=>{
    img.alt=path().design
    const cap=$('#caption')
    if(cap)cap.innerHTML=`<span>${esc(path().design)}</span><span>${i+1} / 5</span>`
    document.querySelectorAll('[data-design]').forEach((el,n)=>el.setAttribute('aria-pressed',String(n===i)))
    const still=$('#still')
    if(still){still.src='card'+i+'.webp';still.alt=path().design}
    if(animate)settle(img)
  }
  if(img.getAttribute('src')!=='card'+i+'.webp'){
    const nextImg=new Image()
    nextImg.onload=()=>{img.src=nextImg.src;apply()}
    nextImg.src='card'+i+'.webp'
  }else apply()
}
function contact(){
  return `<div class="pair names">${field('first','text',true,80,'given-name')}${field('last','text',true,80,'family-name')}</div>`+
    field('email','email',true,254,'email')+field('phone','tel',false,32,'tel')+
    field('language',['English','Español'],false)+`<p class="hint">${gift?t('Choose their preferred language for delivery.','Elige el idioma de quien recibe el regalo.'):t('I’ll email your pass after payment and review.','Te enviaré el bono tras el pago y la revisión.')}</p>`
}
function delivery(){
  return field('recipient')+field('surname','text',false)+
    radios('destination',[['buyer','Send it to me','Enviármelo a mí'],['direct','Send it to them','Enviárselo a quien recibe el regalo']])+
    (state.destination==='direct'?field('recipientEmail','email',true,254):'')+field('recipientPhone','tel',false,32)+
    radios('multiple',[['No','No','No'],['Yes','Yes','Sí']])+field('gifters','text',true,240)+
    (state.multiple==='Yes'?radios('include',[['No','No','No'],['Yes','Yes','Sí']])+(state.include==='Yes'?`<p class="hint">${t('Only include people who agree. Everyone can see the addresses and open the gift link. Exclude the delivery address.','Incluye solo a quienes hayan dado permiso. Todos verán las direcciones y podrán abrir el regalo. Excluye la dirección de entrega.')}</p>`+field('cc','textarea',true,1800):''):'')+
    field('message','textarea',false,800)+field('date','date',false)+`<p class="hint">${t('I’ll confirm your preferred date by email, Valencia time. Leave blank for delivery after payment and review.','Te confirmaré la fecha por correo, en horario de Valencia. Sin fecha, se enviará tras el pago y la revisión.')}</p>`
}
function data(){
  const o={kind:gift?'gift':'self',...path(),cents:price().cents,lang,colors:[0,1].map(i=>state['color'+i]==='custom'?state['custom'+i]:state['color'+i]).filter(Boolean)}
  let keys='words first last email phone language'
  if(gift){
    keys+=' recipient surname destination recipientPhone multiple gifters message date'
    if(state.destination==='direct')keys+=' recipientEmail'
    if(state.multiple==='Yes')keys+=state.include==='Yes'?' include cc':' include'
  }
  for(const k of keys.split(' '))o[k]=state[k]?.trim()||''
  return o
}
function reviewGroup(i,title,lines){
  return `<section class="group" id="g${i}"><div class="heading"><h2>${title}</h2><button class="edit" type="button" data-edit="${i}" aria-label="${t('Edit ','Editar ')}${esc(title)}">${t('Edit','Editar')}</button></div><p>${lines.filter(Boolean).map(esc).join('\n')}</p></section>`
}
function review(){
  const o=data(),q=price()
  return `<div id="review"><img id="thumb" alt="" src="card${designs.indexOf(o.design)}.webp">`+
  reviewGroup(0,gift?t('Gift voucher','Bono regalo'):t('My pass','Mi bono'),[total(),q.saved?t('You save ','Ahorras ')+money(q.saved):''])+
  reviewGroup(1,t('Design','Diseño'),[o.design,o.words,o.colors.map(translate).join(', ')])+
  reviewGroup(2,t('Your details','Tus datos'),[`${o.first} ${o.last}`.trim(),o.email,o.phone,o.language&&label('language')+' · '+o.language])+
  (gift?reviewGroup(3,t('Gift delivery','Entrega del regalo'),[`${o.recipient} ${o.surname}`.trim(),o.recipientPhone,translate(o.destination)+(o.recipientEmail||o.email?' · '+(o.recipientEmail||o.email):''),o.multiple&&t('Group gift · ','Regalo en grupo · ')+translate(o.multiple),o.gifters&&t('From ','De ')+o.gifters,o.include&&t('Copies · ','Copias · ')+translate(o.include),o.cc,o.message&&'“'+o.message+'”',o.date?t('Preferred date · ','Fecha preferida · ')+o.date:t('After payment and review','Tras el pago y la revisión')]):'')+
  `<p class="hint">${privateText()} <a href="https://pluma.life/privacidad/">${t('Privacy','Privacidad')}</a> · <a href="https://pluma.life/condiciones-bonos/">${t('Voucher terms','Condiciones de los bonos')}</a></p>
  <p class="note">${t('No payment now. I’ll email you within one business day.','No pagas ahora. Te escribiré en un día laborable.')}</p></div>`
}
function challenge(){
  token=''
  if(!loader)loader=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.onload=resolve;script.onerror=reject;document.head.append(script)
  })
  loader.then(()=>{
    if(step!==4||widget!==undefined)return
    widget=window.turnstile.render('#challenge',{sitekey,action:'voucher_request',language:lang,size:'flexible',
      callback:v=>{token=v;$('#error').textContent=''},
      'error-callback':()=>{token='';$('#error').textContent=t('Verification unavailable. Please try again.','No se pudo verificar. Vuelve a intentarlo.')},
      'expired-callback':()=>{token='';window.turnstile.reset(widget)}})
  }).catch(()=>{loader=null;$('#error').textContent=t('Could not load verification. Go back and retry.','No se pudo cargar la verificación. Vuelve atrás e inténtalo de nuevo.')})
}
function receipt(){
  return `<div id="receipt"><img class="mark" src="feather-nav.svg" alt="" width="1253" height="132"><h2>${t('Request received','Solicitud recibida')}</h2><p>${total()}</p><strong>${t('Reference','Referencia')} · ${esc(result.reference)}</strong>
  <p>${t('I’ll email you within one business day to confirm payment and delivery details.','Te escribiré en un día laborable para confirmar los detalles del pago y la entrega.')}</p>
  <p>${t('For changes, email','Para cambios, escribe a')} <a href="mailto:stephen@pluma.life">stephen@pluma.life</a>.</p><a class="cta" href="https://pluma.life">Pluma.life</a></div>`
}
const headings={
  1:['Choose a design','Elige un diseño'],
  2:['Your details','Tus datos'],
  3:['Gift delivery','Entrega del regalo'],
  4:['Review your request','Revisa tu solicitud']
}
function render(){
  document.documentElement.lang=lang
  document.title=t('Massage vouchers','Bonos de masaje')+' · Pluma'
  $('#lang-en').setAttribute('aria-pressed',String(lang==='en'))
  $('#lang-es').setAttribute('aria-pressed',String(lang==='es'))
  $('footer').innerHTML=t('Pluma’s home studio is near Valencia’s Central Market, on the third floor with stair access.','Estudio en casa cerca del Mercado Central de Valencia, en una tercera planta con acceso por escaleras.')
  $('#banner').innerHTML=step===0?notice():''
  $('#home').hidden=step!==0
  $('#flow').hidden=step===0
  if(widget!==undefined){window.turnstile.remove(widget);widget=undefined}
  $('#error').textContent=''
  $('#pause').setAttribute('aria-label',playing?t('Pause motion','Pausar movimiento'):t('Play motion','Reproducir movimiento'))
  if(step){
    const i=designs.indexOf(path().design)
    $('#still').src='card'+i+'.webp'
    $('#still').alt=path().design
    $('#side-kind').textContent=gift?t('Gift voucher','Bono regalo'):t('My pass','Mi bono')
    $('#side-total').textContent=total()
  }
  if(!step)return renderHome()
  video.pause()
  $('.top').hidden=$('#next').hidden=$('#heading').hidden=step===5
  const index=gift?step:Math.min(step,3)
  $('#step').textContent=index+' / '+(gift?4:3)+' · '+money(price().cents)
  $('#back').textContent=t('← Back','← Volver')
  if(headings[step])$('#heading').textContent=t(...headings[step])
  $('#body').innerHTML=notice()+[null,design,contact,delivery,review,receipt][step]()
  const save=editing||returnToReview
  $('#next').textContent=(save?t('Save changes','Guardar cambios'):step===4?cta():step===3||(!gift&&step===2)?t('Review request','Revisar solicitud'):nextLabel())+(step<4&&!save?' →':'')
  if(step===4)challenge()
  if(step===3)$('#body').insertAdjacentHTML('beforeend','<p class="hint">'+privateText()+'</p>')
}
function go(n,changed){
  const from=step
  step=n
  render()
  if(!step){window.scrollTo(0,0);$('#design')?.focus({preventScroll:true});return}
  const edited=changed!=null&&document.getElementById('g'+changed)
  if(edited){edited.querySelector('.edit').focus();tint(edited);return}
  if(from!==n){
    window.scrollTo(0,0)
    const heading=$('#heading')
    if(heading&&!heading.hidden){heading.focus({preventScroll:true});settle(heading)}
    if(n===5)settle($('#receipt .mark'))
  }
}
function setLanguage(next){
  if(busy||next===lang)return
  const y=scrollY
  lang=next
  try{localStorage.setItem('language',lang)}catch{}
  render()
  scrollTo(0,y)
}
$('#lang-en').onclick=()=>setLanguage('en')
$('#lang-es').onclick=()=>setLanguage('es')
$('#back').onclick=()=>{
  if(editing||returnToReview){editing=0;returnToReview=false;go(4);return}
  go(!gift&&step===4?2:step-1)
}
form.oninput=e=>{if(e.target.name)state[e.target.name]=e.target.value}
form.onchange=e=>{
  const k=e.target.name
  if(!k)return
  state[k]=e.target.type==='radio'?e.target.value:e.target.value
  if(['destination','include','multiple','color0','color1'].includes(k)){
    const y=scrollY
    render()
    const picked=form.querySelector(`[name="${k}"]:checked`)||form.elements.namedItem(k)
    picked?.focus({preventScroll:true})
    scrollTo(0,y)
    const reveal={destination:'recipientEmail',multiple:'include',include:'cc',color0:'custom0',color1:'custom1'}[k]
    const fieldEl=form.querySelector(`[name="${reveal}"]`)
    if(fieldEl)settle(fieldEl.closest('label')||fieldEl.closest('fieldset')||fieldEl)
  }
}
form.onclick=e=>{
  const edit=e.target.closest('[data-edit]')
  if(edit){
    const dest=+edit.dataset.edit
    if(dest===0){returnToReview=true;editing=0;go(0);return}
    editing=dest
    go(dest)
    return
  }
  const btn=e.target.closest('[data-design]')
  if(!btn)return
  const nextDesign=designs[+btn.dataset.design]
  if(path().design===nextDesign)return
  path().design=nextDesign
  paintDesign(true)
}
function warn(s){$('#error').textContent=s;if(!reduce.matches)$('#error').scrollIntoView({block:'nearest'})}
function validateStep(){
  const seen=new Set()
  for(const el of form.querySelectorAll('input,textarea,select')){
    if(el.type==='radio'){
      if(seen.has(el.name))continue
      seen.add(el.name)
      const picked=form.querySelector(`input[name="${el.name}"]:checked`)
      if(!picked){el.focus();warn(t('Please check ','Comprueba ')+label(el.name));return false}
      state[el.name]=picked.value
      continue
    }
    const v=el.value.trim()
    if((el.required&&!v)||/[<>]/.test(v)||(el.name==='words'&&!/\p{L}/u.test(v))||
      (el.type==='tel'&&v&&(!/^\+?[\d ().-]+$/.test(v)||!/^\d{7,15}$/.test(v.replace(/\D/g,''))))||
      (el.name.startsWith('custom')&&!/^(#[\da-f]{3}(?:[\da-f]{3})?|[\p{L}\p{M}][\p{L}\p{M} ’'-]*)$/iu.test(v))){
      el.focus();warn(t('Please check ','Comprueba ')+label(el.name));return false
    }
    if(el.type==='email' && v && !/^[^\s@,;:<>"]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/i.test(v)){
      el.focus();warn(t('Check the email address.','Comprueba el correo electrónico.'));return false
    }
    state[el.name]=v
  }
  if(stage==='staging'&&[2,3].includes(step)&&[data().email,data().recipientEmail,...(data().cc||'').split(/[,;]/)].filter(Boolean).some(v=>!v.trim().toLowerCase().endsWith('@example.com'))){
    warn(t('Use @example.com for test emails.','Usa @example.com para las pruebas.'));return false
  }
  if(step===1&&data().colors.length===2&&data().colors[0].toLowerCase()===data().colors[1].toLowerCase()){
    warn(t('Choose two different colours.','Elige dos colores distintos.'));return false
  }
  if(step===3&&data().cc){
    const cc=data().cc.toLowerCase().split(/[,;]/).map(x=>x.trim())
    if(cc.length>20||cc.includes((data().recipientEmail||state.email).toLowerCase())||cc.some(v=>!/^\S+@[^\s@]+\.\S+$/.test(v))){
      warn(t('Check the CC addresses. Use at most 20 and omit the delivery address.','Revisa las direcciones. Máximo 20, sin la dirección de entrega.'));return false
    }
  }
  return true
}
let key=crypto.randomUUID()
try{key=sessionStorage.getItem('pluma-voucher-key')||key}catch{}
form.onsubmit=async e=>{
  e.preventDefault()
  if(busy||step===5||!validateStep())return
  if(step<4){
    if(editing||returnToReview){const group=editing||0;editing=0;returnToReview=false;return go(4,group)}
    return go(!gift&&step===2?4:step+1)
  }
  if(!token)return warn(t('Please complete verification.','Completa la verificación.'))
  busy=true
  try{sessionStorage.setItem('pluma-voucher-key',key)}catch{}
  const buttons=[$('#next'),$('#back'),$('#lang-en'),$('#lang-es')]
  buttons.forEach(el=>el.disabled=true)
  $('#next').textContent=t('Sending…','Enviando…')
  $('#error').textContent=''
  let reply
  try{
    const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key},
      body:JSON.stringify({order:data(),token}),signal:AbortSignal.timeout(45000)})
    reply=await r.json()
    if(!r.ok||!reply.reference)throw Error()
    result=reply
    try{sessionStorage.removeItem('pluma-voucher-key')}catch{}
    go(5)
  }catch{
    token=''
    if(widget!==undefined)window.turnstile.reset(widget)
    const errors={
      invalid:t('Please review your details, email addresses and dates.','Revisa los datos, los correos y las fechas.'),
      test:t('Test only. Use @example.com for every address.','Solo pruebas. Usa @example.com en todos los correos.'),
      challenge:t('Verify again to continue.','Vuelve a verificar para continuar.'),
      offline:t('Submissions are paused. Contact stephen@pluma.life.','Solicitudes en pausa. Escribe a stephen@pluma.life.'),
      changed:t('A previous request may exist. Please contact stephen@pluma.life.','Puede que ya exista una solicitud. Escribe a stephen@pluma.life.'),
      checking:t('Checking your request. Retry with the same details or email Stephen with reference ','Comprobando tu solicitud. Reintenta sin cambiar los datos o escribe a Stephen con la referencia ')+String(reply?.reference||'')
    }
    warn(errors[reply?.code]||t('Could not confirm. Retry without changing the details.','No se pudo confirmar. Reintenta sin cambiar los datos.'))
    $('#next').textContent=cta()
  }finally{busy=false;buttons.forEach(el=>el.disabled=false)}
}
render()
