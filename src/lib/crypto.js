const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const LAYER_COUNT = 7;

function generateKeys(count = LAYER_COUNT) {
    const keys = [];
    for (let i = 0; i < count; i++) {
        keys.push(crypto.randomBytes(32).toString('hex'));
    }
    return keys;
}

function encrypt(text, keyHex) {
    const iv = crypto.randomBytes(IV_LENGTH);
    const key = Buffer.from(keyHex, 'hex');
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');
    return iv.toString('hex') + ':' + authTag + ':' + encrypted;
}

function decrypt(text, keyHex) {
    const parts = text.split(':');
    const iv = Buffer.from(parts.shift(), 'hex');
    const authTag = Buffer.from(parts.shift(), 'hex');
    const encryptedText = parts.join(':');
    const key = Buffer.from(keyHex, 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
}

function encryptLayered(data, keys) {
    let currentData = typeof data === 'string' ? data : JSON.stringify(data);
    
    for (const key of keys) {
        currentData = encrypt(currentData, key);
    }
    return currentData;
}

function decryptLayered(encryptedData, keys) {
    let currentData = encryptedData;
    const reversedKeys = [...keys].reverse();
    
    for (const key of reversedKeys) {
        currentData = decrypt(currentData, key);
    }
    
    try {
        return JSON.parse(currentData);
    } catch {
        return currentData;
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