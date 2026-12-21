const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desktopApi',{request:(url,options)=>ipcRenderer.invoke('canvas:request',url,options)});
