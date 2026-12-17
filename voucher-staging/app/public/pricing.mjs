export const packages = [
  {count:1, discount:0, prices:{60:4500,90:6500,120:8500}},
  {count:5, discount:10, prices:{60:20250,90:29250}},
  {count:10, discount:15, prices:{60:38250,90:55250}}
]
export function quote(kind,count,minutes) {
  const item=packages.find(x=>x.count===count)
  if (!item || !['gift','self'].includes(kind) || (kind==='self' && count===1) ||
      !Number.isInteger(minutes) || !Object.hasOwn(item.prices,minutes)) return null
  const cents=item.prices[minutes]
  return {cents, saved:packages[0].prices[minutes]*count-cents, discount:item.discount}
}
export const euro=(n,lang)=>new Intl.NumberFormat(lang==='es'?'es-ES':'en-IE',
  {style:'currency',currency:'EUR',minimumFractionDigits:n%100?2:0}).format(n/100)
export const designs=['Fire Sea','Palm Fire','Tree Light','Purple Flower','Fiery Hill']
export const palette=['Red','Orange','Yellow','Blue','Purple','Brown']
