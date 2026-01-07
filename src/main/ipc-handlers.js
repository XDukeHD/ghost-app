const { ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { Worker } = require('worker_threads');

let currentSession = null;
let worker = null;

function getWorker() {
    if (!worker) {
        worker = new Worker(path.join(__dirname, 'worker.js'));
    }
    return worker;
}

function runOnWorker(type, payload) {
    return new Promise((resolve, reject) => {
        const id = Date.now().toString() + Math.random();
        const w = getWorker();
        
        const handler = (msg) => {
            if (msg.id === id) {
                w.off('message', handler);
                if (msg.success) {
                    resolve(msg.result);
                } else {
                    reject(new Error(msg.error));
                }
            }
        };
        
        w.on('message', handler);
        w.on('error', (err) => {
             w.off('message', handler);
             reject(err);
        });
        
        w.postMessage({ id, type, payload });
    });
}

function registerHandlers(mainWindow) {
    ipcMain.handle('dialog:openDirectory', async () => {
        const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
            properties: ['openDirectory']
        });
        if (canceled) {
            return;
        } else {
            return filePaths[0];
        }
    });

    ipcMain.handle('dialog:openFile', async (event, filterName, extensions) => {
        const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
           properties: ['openFile'],
           filters: [{ name: filterName, extensions: extensions }]
        });
        if (canceled) return null;
        return filePaths[0];
    });

    ipcMain.handle('auth:login', async (event, { filesPath, keysPath, password }) => {
        try {
            const data = await runOnWorker('load', { filesPath, keysPath, password });
            currentSession = { filesPath, keysPath, password, data };
            return { success: true, data };
        } catch (error) {
            return { success: false, error: 'Auth Failed or Corrupt File' };
        }
    });

    ipcMain.handle('auth:register', async (event, { dirPath, password }) => {
        try {
            const initialData = {
                id: 'root',
                name: 'Root',
                type: 'folder',
                children: [] 
            };
            
            const filesPath = path.join(dirPath, 'files.ghost');
            const keysPath = path.join(dirPath, 'keys.ghost');
            
            await runOnWorker('save', { filesPath, keysPath, password, data: initialData });
            
            currentSession = { filesPath, keysPath, password, data: initialData };
            
            return { 
                success: true, 
                filesPath,
                keysPath,
                data: initialData 
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('fs:save', async (event, newData) => {
        if (!currentSession) return { success: false, error: 'No Session' };
        
        try {
            currentSession.data = newData;
            await runOnWorker('save', {
                filesPath: currentSession.filesPath, 
                keysPath: currentSession.keysPath, 
                password: currentSession.password, 
                data: newData
            });
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('fs:get-session-data', () => {
        return currentSession ? currentSession.data : null;
    });

    ipcMain.handle('fs:read-file-base64', async (event, filePath) => {
        try {
            const bitmap = fs.readFileSync(filePath);
            const ext = path.extname(filePath).slice(1);
            return `data:image/${ext};base64,${bitmap.toString('base64')}`;
        } catch (e) {
            return null;
        }
    });
}

module.exports = { registerHandlers };
