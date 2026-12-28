// Keep the art and sound as base64 text so the offline edition needs no external URLs.
const fs=require('node:fs'),path=require('node:path')
function read(file){return fs.readFileSync(path.join(__dirname,file),'utf8')}
function build(online){
 return read('page.html').replace(/@@(\w+):(\d+)@@/g,(_,id,count)=>{
   let asset=''
   for(let n=0;n<Number(count);n++)asset+=read('assets/'+id+'.'+n+'.b64').trim()
   return asset
 })+'<script>\nconst hosted='+!!online+';\n'+read('client.js')+'\n</script>\n'
}
module.exports=build
if(require.main===module)fs.writeFileSync('EmberPass.html',build(false))
