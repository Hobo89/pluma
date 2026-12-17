const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const names={
 words:['Keywords','Palabras clave'],first:['Your first name','Tu nombre'],last:['Your last name','Tus apellidos'],email:['Your email','Tu correo electrónico'],phone:['Your phone','Tu teléfono'],
 language:['Voucher email language','Idioma del correo del bono'],recipient:['Recipient’s first name','Nombre de quien recibe el regalo'],surname:['Recipient’s last name','Apellidos de quien recibe el regalo'],
 recipientEmail:['Recipient’s email','Correo de quien recibe el regalo'],recipientPhone:['Recipient’s phone','Teléfono de quien recibe el regalo'],destination:['Where should we email the card?','¿Adónde enviamos la tarjeta?'],
 multiple:['Is this a group gift?','¿Es un regalo en grupo?'],gifters:['Names to sign the card','Nombres para firmar la tarjeta'],message:['Personal message','Mensaje personal'],
 include:['Copy gifters on the delivery email?','¿Poner en copia a quienes regalan?'],cc:['Gifter emails, separated by commas','Correos para copia, separados por comas'],date:['Preferred delivery date','Fecha de entrega preferida'],
 color0:['First colour','Primer color'],color1:['Second colour','Segundo color'],custom0:['Custom colour or hex code','Color o código hexadecimal'],custom1:['Custom colour or hex code','Color o código hexadecimal'],
 design:['Card inspiration','Inspiración para la tarjeta'],colors:['Colours','Colores']
}
const label=k=>t(...names[k])
const translate=v=>({buyer:t('Email it to me','Enviármela a mí'),direct:t('Send it directly to them','Enviársela directamente'),Yes:t('Yes','Sí'),No:'No',custom:t('Custom colour','Otro color'),...Object.fromEntries(palette.map((v,i)=>[v,t(v,['Rojo','Naranja','Amarillo','Azul','Morado','Marrón'][i])]))})[v]||v
function field(k,type='text',required=true,max=80,autofill='off'){
  const opt=!required&&!k.startsWith('color')?t(' (optional)',' (opcional)'):''
  const attr=`name="${k}" autocomplete="${autofill}" ${required?'required':''}`
  const val=esc(state[k])
  const control=Array.isArray(type)?`<select ${attr}><option value="">${t('Choose','Elige')}</option>${type.map(v=>`<option value="${v}" ${v===state[k]?'selected':''}>${translate(v)}</option>`).join('')}</select>`:
    type==='textarea'?`<textarea ${attr} maxlength="${max}">${val}</textarea>`:
    `<input ${attr} type="${type}" value="${val}" maxlength="${max}" ${type==='date'?'min="'+new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid'}).format(new Date())+'"':''}>`
  return `<label class="field">${label(k)}${opt}${control}</label>`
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
let step=0,gift=true,state={},editing=0,busy=false
const drafts={gift:{},self:{}},shared={},art=$('#art'),pic=i=>'../app/public/card'+i+'.webp'
const path=()=>({...states[kind],design:designs[states[kind].card]}),price=()=>quote(kind,path().count,path().minutes)
const money=n=>euro(n,lang),summary=()=>path().count+' × '+path().minutes+' min · '+money(price().cents)
const emailOK=v=>/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(v)
function play(el,frames,duration=200){
 if(!el||reduce.matches)return
 el.getAnimations().forEach(a=>a.cancel())
 el.animate(frames,{duration,easing:'cubic-bezier(.22,.61,.36,1)'})
}
function tint(el){play(el,[{backgroundColor:'#ffe4c5'},{backgroundColor:'transparent'}],240)}
function settle(el){play(el,[{transform:'translateY(-3px)',opacity:.64},{transform:'none',opacity:1}],240)}
function language(l){
 if(busy)return
 const y=scrollY;lang=l;render();if(step)draw()
 scrollTo(0,y)
}
function choose(k,en,es,opts){
 return '<fieldset><legend>'+t(en,es)+'</legend><div class="pair">'+opts.map(([v,a,b])=>'<label class="opt"><input required type="radio" name="'+k+'" value="'+v+'" '+(state[k]===v?'checked':'')+'>'+t(a,b)+'</label>').join('')+'</div></fieldset>'
}
const yesno=[['No','No','No'],['Yes','Yes','Sí']]
const help=text=>'<p class="help">'+text+'</p>'
function design(){
 names.words=gift?['What do they love?','¿Qué le gusta?']:['What do you love?','¿Qué te gusta?']
 return '<img id="sample" alt=""><div id="swatches">'+designs.map((d,i)=>'<button type="button" data-card="'+i+'"><img src="'+pic(i)+'" alt="'+d+'"></button>').join('')+'</div><p class="caption" role="status" id="caption"></p>'+
 field('words','text',true,240)+help(t('One or more words, separated by commas. Try sea, citrus, sun.','Una o más palabras separadas por comas. Por ejemplo, mar, azahar, sol.'))+
 '<h2 class="sub">'+t('Colours (optional)','Colores (opcional)')+'</h2><div class="pair">'+[0,1].map(i=>field('color'+i,[...palette,'custom'],false)).join('')+'</div>'+
 [0,1].map(i=>state['color'+i]==='custom'?field('custom'+i,'text',true,40):'').join('')
}
function sample(){
 const i=path().card
 $('#sample').src=$('#still').src=pic(i)
 $('#caption').innerHTML='<span>'+designs[i]+'</span><span>'+(i+1)+' / 5</span>'
 document.querySelectorAll('[data-card]').forEach((el,k)=>el.ariaPressed=String(i===k))
}
function contact(){
 names.first=['First name','Nombre'];names.last=['Last name','Apellidos'];names.email=['Email','Correo electrónico'];names.phone=['Phone','Teléfono']
 return '<div class="pair names">'+field('first')+field('last')+'</div>'+field('email','email',true,254)+field('phone','tel',false,32)+field('language',['English','Español'],false)+help(gift?t('Choose the language for the person receiving the voucher.','Elige el idioma de quien recibe el bono.'):t('I’ll email your pass after payment and review.','Te enviaré el bono tras el pago y la revisión.'))
}
function delivery(){
 names.gifters=['Who’s it from?','¿De parte de quién?']
 return field('recipient')+field('surname','text',false)+choose('destination','Who gets the email?','¿Quién recibe el correo?',[['buyer','Me','Yo'],['direct','The recipient','Quien recibe el regalo']])+
 (state.destination==='direct'?field('recipientEmail','email',true,254):'')+field('recipientPhone','tel',false,32)+
 '<h2 class="sub">'+t('Sign the card','Firma la tarjeta')+'</h2>'+choose('multiple',...names.multiple,yesno)+field('gifters','text',true,240)+
 (state.multiple==='Yes'?choose('include',...names.include,yesno)+(state.include==='Yes'?'<p>'+t('Ask permission first. Everyone can see the addresses and open the gift link. Leave out the delivery address.','Pide permiso antes. Todos verán las direcciones y podrán abrir el regalo. Excluye la dirección de entrega.')+'</p>'+field('cc','textarea',true,1800):''):'')+
 field('message','textarea',false,800)+field('date','date',false)+help(t('I’ll confirm the date by email, Valencia time. Leave blank for delivery after payment and review.','Te confirmaré la fecha por correo, en horario de Valencia. Sin fecha, se enviará tras el pago y la revisión.'))
}
function review(){
 const o=data(),q=price(),group=(i,title,lines)=>'<section class="group" id="g'+i+'"><div class="heading"><h2>'+title+'</h2><button class="edit" type="button" data-edit="'+i+'" aria-label="'+t('Edit ','Editar ')+title+'">'+t('Edit','Editar')+'</button></div><p>'+lines.filter(Boolean).map(esc).join('\n')+'</p></section>'
 return '<img id="thumb" alt="" src="'+pic(o.card)+'">'+
 group(0,gift?t('Gift voucher','Bono regalo'):t('My pass','Mi bono'),[summary(),q.saved?t('You save ','Ahorras ')+money(q.saved):''])+
 group(1,t('Design','Diseño'),[o.design,o.words,o.colors.map(translate).join(', ')])+
 group(2,t('Your details','Tus datos'),[o.first+' '+o.last,o.email,o.phone,o.language&&label('language')+' · '+o.language])+
 (gift?group(3,t('Gift delivery','Entrega del regalo'),[o.recipient+' '+o.surname,o.recipientPhone,translate(o.destination)+' · '+(o.recipientEmail||o.email),t('Group gift · ','Regalo en grupo · ')+translate(o.multiple),t('From ','De ')+o.gifters,o.include&&t('Copies · ','Copias · ')+translate(o.include),o.cc,o.message&&'“'+o.message+'”',o.date?t('Preferred date · ','Fecha preferida · ')+o.date:t('After payment and review','Tras el pago y la revisión')]):'')+
 '<p class="notice">'+t('No payment now. I’ll email you within one business day.','No pagas ahora. Te escribiré en un día laborable.')+'<b>'+t('Preview only · Nothing will be sent','Solo una prueba · No se enviará nada')+'</b></p>'
}
function receipt(){
 return '<div class="receipt"><img alt="" src="'+pic(path().card)+'"><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="17 443 1253 132">  <path d="M1267.93 445.021C1244.98 473.699 1200.66 496.16 1145.07 513.642C1087.53 531.735 1018.34 544.371 949.346 553.172C811.371 570.772 674.471 573 633.799 573C554.889 573 229.906 559.582 19.8525 514.91C44.862 515.617 80.0454 517.318 113.509 519.024C157.189 521.252 197.994 523.487 209.065 523.487C220.802 523.487 232.605 516.31 244.293 507.593C256.187 498.722 268.007 488.238 280.483 480.412C284.867 478.129 291.36 476.342 299.951 475.019C308.553 473.694 319.11 472.855 331.484 472.396C356.234 471.48 388.082 472.09 425.769 473.316C501.102 475.768 599.645 480.676 710.823 480.676C822.052 480.676 938.213 471.75 1038.63 462.83C1136.36 454.149 1219.03 445.491 1267.93 445.021Z" fill="#595650"/></svg><h1 id="choose" tabindex="-1">'+t('Request received','Solicitud recibida')+'</h1><p>'+summary()+'</p><strong>'+t('Reference','Referencia')+' · DEMO-'+(gift?'G':'P')+'01</strong><p>'+t('I’ll email you within one business day to confirm payment and delivery details.','Te escribiré en un día laborable para confirmar los detalles del pago y la entrega.')+'</p><p>'+t('Simulated confirmation. No request or email was sent.','Confirmación simulada. No se ha enviado ninguna solicitud ni correo.')+'</p></div>'
}
function draw(){
 const i=step===4&&!gift?3:step
 const title=[null,['Choose a design','Elige un diseño'],['Your details','Tus datos'],['Gift delivery','Entrega del regalo'],['Review your request','Revisa tu solicitud']][step]
 const action=step===5?t('Back to vouchers','Volver a los bonos'):step===4?(gift?t('Request a gift voucher','Solicitar un bono regalo'):t('Request my pass','Solicitar mi bono')):editing?t('Save changes','Guardar cambios'):step===3||(!gift&&step===2)?t('Review request','Revisar solicitud'):t('Continue','Continuar')
 $('.side').classList.toggle('personal',!gift)
 $('#still').src=pic(path().card)
 $('.side span').textContent=gift?t('Gift voucher','Bono regalo'):t('My pass','Mi bono')
 $('.side small').textContent=summary()
 art.innerHTML=(step===5?'':'<div class="progress"><button id="back">← '+t('Back','Volver')+'</button><span>'+i+' / '+(gift?4:3)+' · '+money(price().cents)+'</span></div><h1 id="choose" tabindex="-1">'+t(...title)+'</h1>')+
 '<form novalidate autocomplete="off">'+[null,design,contact,delivery,review,receipt][step]()+'<p class="warn" role="alert"></p><button id="next">'+action+(step<4?' →':'')+'</button></form>'+
 (step<4?'<button id="demo">'+t('Fill with sample details','Usar datos de ejemplo')+'</button>':'')
 if(step===1)sample()
}
function go(n,changed){
 step=n
 $('#controls').hidden=!!n;art.hidden=!n;$('.side').hidden=!n;$('main').classList.toggle('inside',!!n)
 render()
 if(!n){art.innerHTML='';scrollTo(0,0);$('#cta').focus({preventScroll:true});return}
 draw()
 const edited=changed!=null&&$('#g'+changed)
 if(edited){edited.querySelector('button').focus();tint(edited);return}
 scrollTo(0,0);$('#choose').focus({preventScroll:true})
 if(n===5)settle($('.receipt svg'));else settle($('#choose'))
}
function save(el){
 if(!el.name)return
 state[el.name]=el.value
 if(['first','last','email','phone'].includes(el.name))shared[el.name]=el.value
}
art.oninput=e=>{save(e.target);$('.warn').textContent='';e.target.removeAttribute('aria-invalid')}
art.onchange=e=>{
 const el=e.target;save(el)
 if(!['color0','color1','destination','multiple','include'].includes(el.name))return
 const y=scrollY;draw()
 const next=$('[name="'+el.name+'"]:checked')||$('[name="'+el.name+'"]')
 next.focus({preventScroll:true});scrollTo(0,y)
 const key={destination:'recipientEmail',multiple:'include',include:'cc',color0:'custom0',color1:'custom1'}[el.name]
 const field=$('[name="'+key+'"]')
 if(field)settle(field.closest('fieldset')||field.closest('label'))
}
function fill(){
 const values=[null,{words:t('Sea, citrus, sunlight','Mar, azahar, sol'),color0:'Orange',color1:'Blue'},{first:'Alex',last:'Vega',email:'alex@example.com',language:lang==='en'?'English':'Español'},{recipient:'Luna',surname:'Vidal',destination:'direct',recipientEmail:'luna@example.com',multiple:'No',gifters:'Alex',message:t('A little time just for you.','Un ratito solo para ti.')}][step]
 Object.assign(state,values)
 if(step===2)Object.assign(shared,{first:state.first,last:state.last,email:state.email,phone:state.phone||''})
 draw();tint($('#next'));$('#next').focus()
}
art.onclick=e=>{
 const b=e.target.closest('button')
 if(!b||busy)return
 if(b.id==='demo')return fill()
 if(b.id==='back'){
  const dest=step===4&&!gift?2:step-1
  editing=0;go(dest);return
 }
 if(b.dataset.card!==undefined){
  const i=+b.dataset.card
  if(i===path().card)return
  states[kind].card=i;sample();settle($('#sample'));settle($('#still'))
 }
 if(b.dataset.edit!==undefined){editing=+b.dataset.edit;go(editing)}
}
function check(){
 const fail=(el,msg)=>{
  el.setAttribute('aria-invalid','true')
  const warning=$('.warn');warning.textContent=msg
  ;(el.closest('fieldset')||el.closest('label')).after(warning)
  el.focus();return false
 }
 for(const el of art.querySelectorAll('input,select,textarea')){
  const v=el.value.trim()
  if(el.type==='radio'&&!el.checked&&el.validity.valid)continue
  if(!el.validity.valid||(el.required&&!v)||/[<>]/.test(v)||(el.name==='words'&&!/\p{L}/u.test(v))||(el.type==='email'&&!emailOK(v))||(el.type==='tel'&&v&&(!/^\+?[\d ().-]+$/.test(v)||!/^\d{7,15}$/.test(v.replace(/\D/g,''))))||(el.name.startsWith('custom')&&!/^(#[\da-f]{3}(?:[\da-f]{3})?|[\p{L}\p{M}][\p{L}\p{M} ’'-]*)$/iu.test(v)))
    return fail(el,t('Please check this field.','Revisa este campo.'))
  save(el)
 }
 const o=data()
 if(step===1&&o.colors.length===2&&o.colors[0].toLowerCase()===o.colors[1].toLowerCase())return fail($('[name=color1]'),t('Choose two different colours.','Elige dos colores distintos.'))
 if(step===3&&o.cc){
  const list=o.cc.toLowerCase().split(/[,;]/).map(x=>x.trim())
  if(list.length>20||list.includes((o.recipientEmail||o.email).toLowerCase())||list.some(x=>!emailOK(x)))return fail($('[name=cc]'),t('Use up to 20 emails. Omit the delivery address.','Máximo 20 correos. Excluye la dirección de entrega.'))
 }
 return true
}
art.onsubmit=e=>{
 e.preventDefault()
 if(busy)return
 if(step===5){editing=0;go(0);return}
 if(step===4){
  busy=true;$('#next').disabled=true;$('#next').textContent=t('Sending…','Enviando…')
  document.querySelectorAll('button').forEach(b=>b.disabled=true)
  setTimeout(()=>{busy=false;document.querySelectorAll('button').forEach(b=>b.disabled=false);go(5)},550);return
 }
 if(!check())return
 if(editing){
  const from=editing;editing=0
  if(from===2&&gift&&data().cc&&state.destination==='buyer')go(3)
  else go(4,from)
 }else go(step===2&&!gift?4:step+1)
}
$('#cta').onclick=()=>{gift=kind==='gift';state=Object.assign(drafts[kind],shared);go(1)}
render()
