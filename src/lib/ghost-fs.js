const fs = require('fs');
const path = require('path');
const { encryptLayered, decryptLayered, generateKeys, encrypt, decrypt, deriveKeyFromPassword } = require('./crypto');

function saveGhostFiles(dir, password, data) {
    const keys = generateKeys(50);
    
    const encryptedData = encryptLayered(data, keys);
    
    const salt = require('crypto').randomBytes(16).toString('hex');
    const masterKey = deriveKeyFromPassword(password, salt);
    const keysPayload = {
        salt: salt,
        keys: keys
    };
    
    const encryptedKeys = encrypt(JSON.stringify(keysPayload), masterKey);

    const filesPath = path.join(dir, 'files.ghost');
    const keysPath = path.join(dir, 'keys.ghost');

    fs.writeFileSync(filesPath, encryptedData);
    fs.writeFileSync(keysPath, encryptedKeys);
    
    return { filesPath, keysPath };
}

function saveToExisting(filesPath, keysPath, password, data) {
    const encryptedKeysFile = fs.readFileSync(keysPath);
}

function saveGhostSystem(filesPath, keysPath, password, data) {
    const keys = generateKeys(7);
    const encryptedData = encryptLayered(data, keys);
    
    const salt = require('crypto').randomBytes(16).toString('hex');
    const masterKey = deriveKeyFromPassword(password, salt);
    
    const keysContent = JSON.stringify(keys);
    const keysEncryptedBlob = encrypt(keysContent, masterKey);
    
    const keysFileObj = {
        salt: salt,
        payload: keysEncryptedBlob.toString('base64')
    };

    fs.writeFileSync(filesPath, encryptedData);
    fs.writeFileSync(keysPath, JSON.stringify(keysFileObj));
}

function loadGhostSystem(filesPath, keysPath, password) {
    let keysFileRaw;
    try {
        keysFileRaw = JSON.parse(fs.readFileSync(keysPath, 'utf8'));
    } catch (e) {
        throw new Error('Invalid keys file');
    }

    const salt = keysFileRaw.salt;
    const masterKey = deriveKeyFromPassword(password, salt);
    
    let keys;
    try {
        const payloadBuf = Buffer.from(keysFileRaw.payload, 'base64');
        const keysJsonBuf = decrypt(payloadBuf, masterKey);
        keys = JSON.parse(keysJsonBuf.toString());
    } catch (e) {
        throw new Error('Incorrect Password');
    }

    const filesEncrypted = fs.readFileSync(filesPath);
    const data = decryptLayered(filesEncrypted, keys);
    
    return data;
}

module.exports = {
    saveGhostSystem,
    loadGhostSystem
};