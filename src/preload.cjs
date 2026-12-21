const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desktopApi',{request:(url,options)=>ipcRenderer.invoke('canvas:request',url,options),
 loadChannels:()=>ipcRenderer.sendSync('channels:load'),
 saveChannels:value=>ipcRenderer.sendSync('channels:save',value),
 copyImage:value=>ipcRenderer.invoke('clipboard:image',value),
 getUpdateSettings:()=>ipcRenderer.invoke('updates:settings'),
 setAutoUpdate:value=>ipcRenderer.invoke('updates:auto',value),
 onUpdate:callback=>{const listener=(_e,data)=>callback(data);ipcRenderer.on('updates:event',listener);return ()=>ipcRenderer.removeListener('updates:event',listener)},
 updateAction:action=>ipcRenderer.invoke('updates:action',action),
 checkUpdate:()=>ipcRenderer.invoke('updates:check')});
