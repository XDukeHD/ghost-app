const { parentPort } = require('worker_threads');
const { loadGhostSystem, saveGhostSystem } = require('../lib/ghost-fs');

parentPort.on('message', (msg) => {
    const { id, type, payload } = msg;
    
    try {
        let result;
        switch (type) {
            case 'load':
                result = loadGhostSystem(payload.filesPath, payload.keysPath, payload.password);
                break;
            case 'save':
                saveGhostSystem(payload.filesPath, payload.keysPath, payload.password, payload.data);
                result = { success: true };
                break;
            default:
                throw new Error('Unknown type');
        }
        parentPort.postMessage({ id, success: true, result });
    } catch (error) {
        parentPort.postMessage({ id, success: false, error: error.message });
    }
});