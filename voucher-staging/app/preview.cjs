const http=require('node:http')
const {readFileSync}=require('node:fs')
const {resolve,extname,sep}=require('node:path')
const root=resolve('public')
function serve(){
 const server=http.createServer((req,res)=>{
   res.setHeader('Cache-Control','no-store')
   if(req.method!=='GET'){res.writeHead(405);res.end();return}
   const path=new URL(req.url,'http://127.0.0.1').pathname
   const file=resolve(root,'.'+(path==='/'?'/index.html':path))
   const type={'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.webp':'image/webp','.woff2':'font/woff2','.svg':'image/svg+xml','.jpg':'image/jpeg','.js':'text/javascript','.txt':'text/plain'}[extname(file)]
   if(!file.startsWith(root+sep)||!type){res.writeHead(404);res.end();return}
   try{const data=readFileSync(file);res.writeHead(200,{'Content-Type':type});res.end(data)}catch{res.writeHead(404);res.end()}
 })
 return server
}
module.exports=serve
if(require.main===module)serve().listen(4173,'127.0.0.1',()=>console.log('Preview only · http://127.0.0.1:4173/ · POST disabled'))
