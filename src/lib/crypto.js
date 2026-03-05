const crypto = require('crypto');
const zlib = require('zlib');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const LAYER_COUNT = 7;

function generateKeys(count = LAYER_COUNT) {
    const keys = [];
    for (let i = 0; i < count; i++) {
        keys.push(crypto.randomBytes(32).toString('hex'));
    }
    return keys;
}

function encrypt(data, keyHex) {
    const iv = crypto.randomBytes(IV_LENGTH);
    const key = Buffer.from(keyHex, 'hex');
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    
    const bufferData = Buffer.isBuffer(data) ? data : Buffer.from(data);
    
    const encrypted = Buffer.concat([
        cipher.update(bufferData),
        cipher.final()
    ]);

    const authTag = cipher.getAuthTag();
    
    return Buffer.concat([iv, authTag, encrypted]);
}

function decrypt(buffer, keyHex) {
    const iv = buffer.slice(0, IV_LENGTH);
    const authTag = buffer.slice(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
    const encryptedText = buffer.slice(IV_LENGTH + AUTH_TAG_LENGTH);
    
    const key = Buffer.from(keyHex, 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    
    const decrypted = Buffer.concat([
        decipher.update(encryptedText),
        decipher.final()
    ]);
    
    return decrypted;
}

function encryptLayered(data, keys) {
    let currentData = typeof data === 'string' ? data : JSON.stringify(data);
    let bufferData = Buffer.from(currentData);
    
    bufferData = zlib.deflateSync(bufferData);
    
    for (const key of keys) {
        bufferData = encrypt(bufferData, key);
    }
    return bufferData;
}

function decryptLayered(encryptedData, keys) {
    let currentData = encryptedData;
    if (!Buffer.isBuffer(currentData)) {
        currentData = Buffer.from(currentData);
    }

    const reversedKeys = [...keys].reverse();
    
    for (const key of reversedKeys) {
        currentData = decrypt(currentData, key);
    }
    
    const decompressed = zlib.inflateSync(currentData);
    
    try {
        return JSON.parse(decompressed.toString());
    } catch {
        return decompressed.toString();
    }
}

function deriveKeyFromPassword(password, salt) {
    return crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
}

module.exports = {
    generateKeys,
    encryptLayered,
    decryptLayered,
    deriveKeyFromPassword,
    encrypt, 
    decrypt
};