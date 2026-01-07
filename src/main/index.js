const { setupApp } = require('./setup');
const { registerHandlers } = require('./ipc-handlers');
const { ipcMain } = require('electron');

const { createWindow } = require('./window-creation');

const { app, BrowserWindow } = require('electron');

app.whenReady().then(() => {
    const win = new BrowserWindow({
        width: 1000,
        height: 700,
        backgroundColor: '#1f2937',
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });
    
    registerHandlers(win);

    win.loadFile(require('path').join(__dirname, '../pages/auth/index.html'));

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});