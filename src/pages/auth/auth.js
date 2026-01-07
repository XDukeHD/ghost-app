const { ipcRenderer } = require('electron');

const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const viewLogin = document.getElementById('view-login');
const viewRegister = document.getElementById('view-register');
const errorMsg = document.getElementById('error-msg');

function showError(msg) {
    errorMsg.innerText = msg;
    errorMsg.classList.remove('hidden');
    setTimeout(() => errorMsg.classList.add('hidden'), 5000);
}

tabLogin.addEventListener('click', () => {
    tabLogin.classList.add('text-purple-400', 'border-b-2', 'border-purple-500');
    tabLogin.classList.remove('text-gray-400');
    tabRegister.classList.remove('text-purple-400', 'border-b-2', 'border-purple-500');
    tabRegister.classList.add('text-gray-400');
    viewLogin.classList.remove('hidden');
    viewRegister.classList.add('hidden');
});

tabRegister.addEventListener('click', () => {
    tabRegister.classList.add('text-purple-400', 'border-b-2', 'border-purple-500');
    tabRegister.classList.remove('text-gray-400');
    tabLogin.classList.remove('text-purple-400', 'border-b-2', 'border-purple-500');
    tabLogin.classList.add('text-gray-400');
    viewRegister.classList.remove('hidden');
    viewLogin.classList.add('hidden');
});

document.getElementById('btn-select-files').addEventListener('click', async () => {
    const path = await ipcRenderer.invoke('dialog:openFile', 'Ghost Files', ['ghost']);
    if (path) document.getElementById('login-files-path').value = path;
});

document.getElementById('btn-select-keys').addEventListener('click', async () => {
    const path = await ipcRenderer.invoke('dialog:openFile', 'Ghost Keys', ['ghost']);
    if (path) document.getElementById('login-keys-path').value = path;
});

document.getElementById('btn-select-dir').addEventListener('click', async () => {
    const path = await ipcRenderer.invoke('dialog:openDirectory');
    if (path) document.getElementById('reg-dir-path').value = path;
});

document.getElementById('btn-login').addEventListener('click', async () => {
    const filesPath = document.getElementById('login-files-path').value;
    const keysPath = document.getElementById('login-keys-path').value;
    const password = document.getElementById('login-password').value;

    if (!filesPath || !keysPath || !password) return showError('All fields required');

    document.getElementById('btn-login').innerText = 'Decrypting (7 layers)...';
    
    setTimeout(async () => {
        const result = await ipcRenderer.invoke('auth:login', { filesPath, keysPath, password });
        if (result.success) {
            window.location.href = '../dashboard/index.html';
        } else {
            showError(result.error);
            document.getElementById('btn-login').innerText = 'Unlock';
        }
    }, 50);
});

document.getElementById('btn-register').addEventListener('click', async () => {
    const dirPath = document.getElementById('reg-dir-path').value;
    const password = document.getElementById('reg-password').value;
    const confirm = document.getElementById('reg-password-confirm').value;

    if (!dirPath || !password) return showError('All fields required');
    if (password !== confirm) return showError('Passwords do not match');

    document.getElementById('btn-register').innerText = 'Encrypting System...';
    
    setTimeout(async () => {
        const result = await ipcRenderer.invoke('auth:register', { dirPath, password });
        if (result.success) {
            window.location.href = '../dashboard/index.html';
        } else {
            showError(result.error);
            document.getElementById('btn-register').innerText = 'Create Ghost Files';
        }
    }, 50);
});