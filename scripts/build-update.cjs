const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const feedPath=path.join(root,'release-feed.json');
const feed=process.env.CANVAS_GITHUB_REPO||(fs.existsSync(feedPath)?JSON.parse(fs.readFileSync(feedPath,'utf8')).repository:'');
const match=String(feed||'').match(/^(?:https:\/\/github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/);
if(!match){console.error('请在 release-feed.json 填写 repository（用户名/仓库名），或设置 CANVAS_GITHUB_REPO');process.exit(1)}
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
const config={...pkg.build,publish:[{provider:'github',owner:match[1],repo:match[2],releaseType:'release'}]};
const configPath=path.join(root,'.update-build-config.json');
fs.writeFileSync(configPath,JSON.stringify(config,null,2));
try{
 const sync=spawnSync(process.execPath,[path.join(root,'scripts/sync.cjs')],{cwd:root,stdio:'inherit'});
 if(sync.status!==0)process.exitCode=1;
 else{
 const cli=require.resolve('electron-builder/out/cli/cli.js');
 const result=spawnSync(process.execPath,[cli,'--config',configPath,'--win','nsis','--x64','--publish','never'],{cwd:root,stdio:'inherit'});
 process.exitCode=result.status??1;
 }
}finally{fs.rmSync(configPath,{force:true})}
