const copy = {
 en:['How was your session?', 'Share as much or as little as you like. One answer is enough. Please leave out names and medical details.',
 'What could have been better?', 'What would you like next time?', 'Did anything feel uncomfortable or off?',
 'Only Stephen reviews your feedback. It’s saved privately in Notion. The email alert contains a link, without your answers.',
 'send feedback','Please answer at least one question.','Sending…','Thank you for sharing. Your feedback has been saved.',
 'We couldn’t confirm your submission. Your answers are still here. Please try again later.'],
 es:['¿Cómo fue tu sesión?', 'Cuéntame lo que quieras. Basta con una respuesta. Evita incluir nombres o información médica.',
 '¿Qué podría haber ido mejor?', '¿Qué te gustaría para la próxima vez?', '¿Hubo algo que te incomodara?',
 'Solo Stephen revisa tus comentarios. Se guardan de forma privada en Notion. El aviso por correo solo incluye un enlace, sin tus respuestas.',
 'enviar comentarios','Responde al menos a una pregunta.','Enviando…','Gracias por compartir tu experiencia. Tus comentarios se han guardado.',
 'No se pudo confirmar el envío. Tus respuestas siguen aquí. Inténtalo más tarde.'],
 fr:['Comment s’est passée votre séance ?', 'Partagez ce que vous souhaitez. Une seule réponse suffit. Évitez les noms et les renseignements médicaux.',
 'Qu’est-ce qui aurait pu être mieux ?', 'Que souhaitez-vous pour la prochaine fois ?', 'Quelque chose vous a-t-il mis mal à l’aise ?',
 'Seul Stephen lit vos remarques. Elles sont enregistrées dans un espace privé sur Notion. Le courriel de notification contient un lien, sans vos réponses.',
 'envoyer mon avis','Merci de répondre à au moins une question.','Envoi en cours…','Merci pour votre retour. Vos remarques ont bien été enregistrées.',
 'Impossible de confirmer l’envoi. Vos réponses sont toujours ici. Réessayez plus tard.']
};
const find = selector => document.querySelector(selector);
const picker=find('select'), form=find('form'), button=find('button'), statusLine=find('[role=status]');
const fields=[...form.querySelectorAll('textarea')];
picker.value=[...(navigator.languages||[]),navigator.language].map(l=>l.toLowerCase().split('-')[0]).find(l=>Object.hasOwn(copy,l))||'en';
let state=0, id=crypto.randomUUID();
function render(){
 const t=copy[picker.value];
 document.documentElement.lang=picker.value;
 document.title=t[0]+' · pluma';
 find('h1').textContent=t[0];
 find('#intro').textContent=t[1];
 find('#intro').hidden=state===9;
 form.querySelectorAll('span').forEach((label,i)=>label.textContent=t[i+2]);
 find('#privacy').textContent=t[5];
 button.textContent=t[6];
 button.disabled=state===8;
 fields.forEach(field=>field.readOnly=state===8);
 form.hidden=state===9;
 statusLine.textContent=state?t[state]:'';
}
picker.onchange=render;
form.oninput=()=>{if(state===10) id=crypto.randomUUID();state=0;render()};
form.onsubmit=async event=>{
 event.preventDefault();
 if(state===8||state===9)return;
 const answers=fields.map(f=>f.value.trim());
 if(!answers.some(Boolean)){state=7;render();fields[0].focus();return}
 state=8;render();
 try {
  const response=await fetch('https://pluma-wallet-studio-pilot.pluma-life.workers.dev/community-feedback',{
   method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',redirect:'error',
   signal:AbortSignal.timeout(24000),body:JSON.stringify({id,answers})
  });
  if(!response.ok||(await response.json()).saved!==true)throw Error();
  state=9;form.reset();
 } catch {state=10}
 render();statusLine.focus();
};
render();find('section').hidden=false;
