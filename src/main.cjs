const {app,BrowserWindow,ipcMain,dialog}=require('electron');
const path=require('node:path');
// Keep the original data directory when changing the display name.
const dataPath=path.join(app.getPath('appData'),'无限画布');
require('node:fs').mkdirSync(dataPath,{recursive:true});
app.setPath('userData',dataPath);
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');
let mainWindow;
function createWindow(){
 const win=new BrowserWindow({width:1440,height:900,minWidth:800,minHeight:550,title:'YuTong AI画布',icon:path.join(app.getAppPath(),'assets','icon.ico'),backgroundColor:'#1b1b1b',autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
 mainWindow=win;
 win.loadFile(path.join(__dirname,'index.html'));
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',(e,url)=>{if(url!==win.webContents.getURL())e.preventDefault()});
}
ipcMain.handle('canvas:request',async(event,raw,options={})=>{
 const frame=event.senderFrame;
 if(!frame||!frame.url.startsWith('file://'))throw Error('请求来源无效');
 const url=new URL(raw);
 if(!['http:','https:'].includes(url.protocol))throw Error('仅支持 HTTP 或 HTTPS');
 const method=String(options.method||'GET').toUpperCase();
 if(!['GET','POST'].includes(method))throw Error('不支持的请求方法');
 const headers=options.headers||{};
 let body=method==='POST'?options.body:undefined;
 if(method==='POST'&&Array.isArray(options.form)){
  body=new FormData();
  for(const part of options.form){
   if(part.data)body.append(part.key,new Blob([Buffer.from(part.data,'base64')],{type:part.type||'application/octet-stream'}),part.name);
   else body.append(part.key,String(part.value??''));
  }
 }
 const response=await fetch(url,{method,headers,body,signal:AbortSignal.timeout(300000),redirect:'error'});
 const contentType=response.headers.get('content-type')||'application/octet-stream';
 if(!/json|text\//i.test(contentType)){
 return {status:response.status,binary:Buffer.from(await response.arrayBuffer()).toString('base64'),contentType};
 }
 return {status:response.status,body:await response.text(),contentType};
});
const fs=require('node:fs');
function channelFile(){return path.join(app.getPath('userData'),'channels-v1.enc')}
function trustedFrame(event){return !!event.senderFrame&&event.senderFrame.url.startsWith('file://')}
ipcMain.handle('clipboard:image',async(event,data)=>{
 try{
  if(!trustedFrame(event)||typeof data!=='string'||!data.startsWith('data:image/png;base64,')||data.length>140000000)throw Error('图片数据无效或过大');
  const {nativeImage,clipboard,ClipboardItem}=require('electron');
  const bytes=Buffer.from(data.slice(22),'base64');
  const image=nativeImage.createFromBuffer(bytes);
  if(image.isEmpty())throw Error('无法读取图片');
  if(clipboard.write&&ClipboardItem){
   await clipboard.write([new ClipboardItem({'image/png':new Blob([bytes],{type:'image/png'})})]);
  }else if(clipboard.writeImage)clipboard.writeImage(image);
  else throw Error('系统剪贴板接口不可用');
  return {ok:true};
 }catch(e){return {ok:false,error:e.message}}
});
function migrateLegacyChannels(){
 if(process.platform!=='win32')return null;
 const old=path.join(app.getPath('appData'),'infinite-dot-canvas');
 const file=path.join(old,'channels-v1.enc');
 if(!fs.existsSync(file))return null;
 const state=JSON.parse(fs.readFileSync(path.join(old,'Local State'),'utf8'));
 const wrapped=Buffer.from(state.os_crypt.encrypted_key,'base64');
 if(wrapped.subarray(0,5).toString()!=='DPAPI')throw Error('旧渠道加密格式无法识别');
 // Unwrap the old Chromium profile key for this Windows user only.
 const {execFileSync}=require('node:child_process');
 const command="Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String($env:CANVAS_WRAPPED_KEY); [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Unprotect($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser))";
 const key=Buffer.from(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],{
  env:{...process.env,CANVAS_WRAPPED_KEY:wrapped.subarray(5).toString('base64')},encoding:'utf8',windowsHide:true,timeout:15000
 }).trim(),'base64');
 const data=fs.readFileSync(file);
 if(data.subarray(0,3).toString()!=='v10')throw Error('旧渠道加密格式无法识别');
 const decipher=require('node:crypto').createDecipheriv('aes-256-gcm',key,data.subarray(3,15));
 decipher.setAuthTag(data.subarray(-16));
 const json=Buffer.concat([decipher.update(data.subarray(15,-16)),decipher.final()]).toString('utf8');
 const channels=JSON.parse(json);
 if(!Array.isArray(channels))throw Error('旧渠道数据格式错误');
 const safe=require('electron').safeStorage;
 if(!safe.isEncryptionAvailable())throw Error('系统加密不可用');
 const target=channelFile();fs.mkdirSync(path.dirname(target),{recursive:true});
 fs.writeFileSync(target+'.tmp',safe.encryptString(json),{mode:0o600});fs.renameSync(target+'.tmp',target);
 return channels;
}
ipcMain.on('channels:load',event=>{
 try{
  if(!trustedFrame(event))throw Error('请求来源无效');
  const file=channelFile();
  if(!fs.existsSync(file)&&!fs.existsSync(file+'.bak')){
   event.returnValue={channels:migrateLegacyChannels()};return
  }
  if(!require('electron').safeStorage.isEncryptionAvailable())throw Error('系统加密不可用');
  const read=p=>{const channels=JSON.parse(require('electron').safeStorage.decryptString(fs.readFileSync(p)));if(!Array.isArray(channels))throw Error('渠道数据格式错误');return channels};
  let channels;
  try{channels=read(file)}catch(e){if(!fs.existsSync(file+'.bak'))throw e;channels=read(file+'.bak')}
  event.returnValue={channels};
 }catch(e){event.returnValue={error:e.message}}
});
ipcMain.on('channels:save',(event,channels)=>{
 try{
  if(!trustedFrame(event)||!Array.isArray(channels))throw Error('渠道数据无效');
  const safe=require('electron').safeStorage;
  if(!safe.isEncryptionAvailable())throw Error('系统加密不可用');
  const file=channelFile();fs.mkdirSync(path.dirname(file),{recursive:true});
  const temp=file+'.tmp';fs.writeFileSync(temp,safe.encryptString(JSON.stringify(channels)),{mode:0o600});
  if(fs.existsSync(file))fs.copyFileSync(file,file+'.bak');
  fs.renameSync(temp,file);
  event.returnValue={ok:true};
 }catch(e){event.returnValue={ok:false,error:e.message}}
});

function settingsPath(){return path.join(app.getPath('userData'),'update-settings.json')}
function readUpdateSettings(){
 try{return {auto:JSON.parse(fs.readFileSync(settingsPath(),'utf8')).auto!==false}}catch{return {auto:true}}
}
ipcMain.handle('updates:settings',()=>({...readUpdateSettings(),version:app.getVersion()}));
ipcMain.handle('updates:auto',(_e,value)=>{
 fs.mkdirSync(path.dirname(settingsPath()),{recursive:true});
 fs.writeFileSync(settingsPath(),JSON.stringify({auto:!!value}));return true;
});
let checkUpdates=async()=>({message:'当前运行环境未配置更新服务。'});
ipcMain.handle('updates:check',()=>checkUpdates());
function setupUpdates(){
 if(!app.isPackaged)return;
 if(!fs.existsSync(path.join(process.resourcesPath,'app-update.yml')))return;
 const {autoUpdater}=require('electron-updater');
 autoUpdater.autoDownload=false;
 autoUpdater.autoInstallOnAppQuit=false;
 let busy=false;
 const owner=()=>mainWindow&&!mainWindow.isDestroyed()?mainWindow:undefined;
 const message=opts=>owner()?dialog.showMessageBox(owner(),opts):dialog.showMessageBox(opts);
 const releaseText=notes=>{
  if(!notes)return '本次发布未附更新说明。';
  if(Array.isArray(notes))return notes.map(n=>(n.version?n.version+'：':'')+(n.note||'')).join('\n');
  return String(notes).replace(/<br\s*\/?\s*>/gi,'\n').replace(/<\/p>|<\/li>|<\/h[1-6]>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").trim();
 };
 let available=false,downloaded=false;
 const emit=(data)=>{const win=owner();if(win)win.webContents.send('updates:event',data)};
 autoUpdater.on('update-available',info=>{
  available=true;
  emit({type:'available',current:app.getVersion(),version:info.version,notes:releaseText(info.releaseNotes)});
 });
 autoUpdater.on('download-progress',p=>{owner()?.setProgressBar(p.percent/100);emit({type:'progress',percent:Math.round(p.percent)})});
 autoUpdater.on('update-downloaded',info=>{
  busy=false;downloaded=true;owner()?.setProgressBar(-1);
  emit({type:'downloaded',version:info.version});
 });
 ipcMain.handle('updates:action',async(event,action)=>{
  if(!trustedFrame(event))throw Error('请求来源无效');
  if(action==='download'&&available&&!busy){
   busy=true;
   autoUpdater.downloadUpdate().catch(e=>{busy=false;owner()?.setProgressBar(-1);emit({type:'error',message:e.message})});
   return true;
  }
  if(action==='install'&&downloaded){autoUpdater.quitAndInstall();return true}
  return false;
 });
 autoUpdater.on('error',e=>{busy=false;owner()?.setProgressBar(-1);console.error('更新失败',e.message)});
 let checking=null;
 const newer=(a,b)=>{
  const x=a.split('.').map(Number),y=b.split('.').map(Number);
  for(let i=0;i<3;i++){if((x[i]||0)!==(y[i]||0))return (x[i]||0)>(y[i]||0)}
  return false;
 };
 async function checkReleaseFallback(){
  const res=await require('electron').net.fetch('https://api.github.com/repos/sunyutong07/infinite-canvas/releases/latest',{
   headers:{'Accept':'application/vnd.github+json','User-Agent':'YuTong-AI-Canvas'},signal:AbortSignal.timeout(12000)
  });
  if(!res.ok)throw Error('GitHub HTTP '+res.status);
  const release=await res.json(),version=String(release.tag_name||'').replace(/^v/,'');
  if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('版本信息无效');
  if(newer(version,app.getVersion())){
   // Use the release's updater metadata and checksum through a direct feed.
   // Keep downloads and installation inside the application.
   autoUpdater.setFeedURL({provider:'generic',url:'https://github.com/sunyutong07/infinite-canvas/releases/download/v'+version+'/'});
   const result=await autoUpdater.checkForUpdates();
   if(!result?.isUpdateAvailable)throw Error('更新包不可用');
   return {message:'发现新版本 '+version};
  }
  return {message:'当前已是最新版本。'};
 }
 checkUpdates=async()=>{
  if(busy)return {message:'更新正在下载。'};
  if(!checking)checking=(async()=>{
   try{
    const result=await autoUpdater.checkForUpdates();
    return {message:result?.isUpdateAvailable?'发现新版本 '+result.updateInfo.version:'当前已是最新版本。'};
   }catch{
    try{return await checkReleaseFallback()}
    catch{return {message:'无法获取更新包，请检查网络或代理后重试。'}}
   }
  })().finally(()=>{checking=null});
  const result=await checking;
  return result;
 };
 if(readUpdateSettings().auto)mainWindow.webContents.once('did-finish-load',()=>checkUpdates().catch(e=>console.error('检查更新失败',e.message)));
}
app.whenReady().then(()=>{createWindow();setupUpdates()});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});
app.on('activate',()=>{if(!BrowserWindow.getAllWindows().length)createWindow()});


