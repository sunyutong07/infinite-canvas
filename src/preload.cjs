const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desktopApi',{request:(url,options)=>ipcRenderer.invoke('canvas:request',url,options),
 getUpdateSettings:()=>ipcRenderer.invoke('updates:settings'),
 setAutoUpdate:value=>ipcRenderer.invoke('updates:auto',value),
 checkUpdate:()=>ipcRenderer.invoke('updates:check')});
