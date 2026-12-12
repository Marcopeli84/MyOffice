const { contextBridge, ipcRenderer } = require('electron');
const inv = c => a => ipcRenderer.invoke(c, a);
contextBridge.exposeInMainWorld('mo', {
  init: inv('init'), openDialog: inv('openDialog'), saveTarget: inv('saveTarget'), write: inv('write'),
  pdf: inv('pdf'), print: inv('print'), error: inv('error'), confirm: inv('confirm'),
  newDoc: t => ipcRenderer.send('new', t), dirty: d => ipcRenderer.send('dirty', d), closeNow: () => ipcRenderer.send('close-now'),
  onSaveAndClose: f => ipcRenderer.on('save-and-close', f)
});
