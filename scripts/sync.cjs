const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const external=path.resolve(root,'..','无限画布.html');
const local=path.join(root,'web','无限画布.html');
if(fs.existsSync(external)){fs.mkdirSync(path.dirname(local),{recursive:true});fs.copyFileSync(external,local)}
const source=fs.existsSync(external)?external:local;
const target=path.join(root,'src','index.html');
if(!fs.existsSync(source)){console.log('未找到网页版，使用现有桌面源码');process.exit(0)}
let html=fs.readFileSync(source,'utf8').replace(/^\uFEFF/,'');
const bridge=fs.readFileSync(path.join(root,'src','desktop-bridge.js'),'utf8').replace(/^\uFEFF/,'');
if(!html.includes('<script>'))throw Error('网页版缺少脚本入口');
html=html.replace('<script>','<script>\n'+bridge+'\n</script>\n<script>');
fs.writeFileSync(target,html,'utf8');
console.log('桌面源码已同步');
