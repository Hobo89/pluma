const fs=require('node:fs'),sharp=require('sharp')
async function build(){
 const assets={}
 for(const f of fs.readdirSync('public')){
   const ext=f.split('.').pop()
   const mime={mjs:'text/javascript',html:'text/html',css:'text/css',webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2',txt:'text/plain'}[ext]
   if(!mime)throw Error('unknown file '+f)
   const binary=ext==='webp'||ext==='woff2'
   const data=ext==='webp'
     ?(await sharp('public/'+f).resize(680).webp({quality:79}).toBuffer()).toString('base64')
     :binary?fs.readFileSync('public/'+f).toString('base64'):fs.readFileSync('public/'+f,'utf8')
   assets['/'+f]=[mime,data]
 }
 fs.writeFileSync('assets.mjs','const files='+JSON.stringify(assets)+';\n'+fs.readFileSync('serve.txt','utf8'))
 require('esbuild').buildSync({entryPoints:['worker.mjs'],bundle:true,format:'esm',outfile:'staging.js',minify:true})
}
build()
