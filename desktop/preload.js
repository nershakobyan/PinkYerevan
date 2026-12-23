const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('DESK',{signIn:lang=>ipcRenderer.invoke('sign-in',String(lang)),progress:f=>{ipcRenderer.on('progress',(e,o)=>f(o))}});
