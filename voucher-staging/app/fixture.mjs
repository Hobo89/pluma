import {quote} from './public/pricing.mjs'
export function fixture(kind='gift',count=1,minutes=60,lang='en'){
 return {kind,count,minutes,lang,cents:quote(kind,count,minutes)?.cents,first:'Synthetic',last:'Pluma',email:'pluma-test@example.com',
   words:'sea, sun, breeze',language:lang==='es'?'Español':'English',design:'Fire Sea',colors:['Blue','#ffaa99'],
   ...(kind==='gift'?{destination:'direct',recipient:'Example',surname:'Test',recipientEmail:'gift@example.com',
   gifters:'Synthetic & Example',multiple:'Yes',include:'Yes',cc:'group@example.com',message:'Test only'}:{})}
}
