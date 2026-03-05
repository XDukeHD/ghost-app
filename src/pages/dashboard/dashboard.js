const { ipcRenderer } = require('electron');
const path = require('path');

let root = null;
let currentFolder = null;
let pathStack = []; 
let contextItem = null;
let contextItemIndex = -1;

const grid = document.getElementById('file-grid');
const breadcrumbs = document.getElementById('breadcrumbs');
const btnBack = document.getElementById('btn-back');

document.addEventListener('DOMContentLoaded', async () => {
    const sessionData = await ipcRenderer.invoke('fs:get-session-data');
    if (!sessionData) {
        alert('Session lost or not authenticated');
        window.location.href = '../auth/index.html';
        return;
    }
    
    root = sessionData;
    enterFolder(root);
});

function enterFolder(folder) {
    currentFolder = folder;
    
    if (folder === root) {
        pathStack = [root];
    } else {
        if (pathStack.length === 0 || pathStack[pathStack.length - 1] !== folder) {
           pathStack.push(folder);
        }
    }
    
    renderGrid();
    updateHeader();
}

function goUp() {
    if (pathStack.length > 1) {
        pathStack.pop();
        currentFolder = pathStack[pathStack.length - 1];
        renderGrid();
        updateHeader();
    }
}

function updateHeader() {
    breadcrumbs.innerText = pathStack.map(f => f.name).join(' / ');
    btnBack.disabled = pathStack.length <= 1;
}

function renderGrid() {
    grid.innerHTML = '';
    
    const folders = currentFolder.children.filter(i => i.type === 'folder');
    const files = currentFolder.children.filter(i => i.type !== 'folder');
    const sorted = [...folders, ...files]; 
    
    sorted.forEach((item) => {
        const el = document.createElement('div');
        el.className = 'flex flex-col items-center p-3 rounded hover:bg-gray-700 cursor-pointer transition group relative border border-transparent hover:border-gray-600';
        
        const realIndex = currentFolder.children.indexOf(item);
        
        el.oncontextmenu = (e) => showContextMenu(e, item, realIndex);

        if (item.type === 'folder') {
            el.innerHTML = `
                <div class="relative">
                    <i class="fas fa-folder text-6xl text-yellow-500 mb-2 drop-shadow-lg"></i>
                </div>
                <span class="text-sm truncate w-24 text-center text-gray-200">${item.name}</span>
            `;
            el.onclick = () => enterFolder(item);
        } else {
            el.innerHTML = `
                <div class="h-20 w-20 mb-2 overflow-hidden rounded-lg bg-gray-800 border border-gray-600 flex items-center justify-center shadow-lg">
                     <img src="${item.content}" class="h-full w-full object-cover">
                </div>
                <span class="text-sm truncate w-24 text-center text-gray-200">${item.name}</span>
            `;
            el.onclick = () => showPreview(item);
        }
        
        grid.appendChild(el);
    });
}

const ctxMenu = document.getElementById('context-menu');
document.addEventListener('click', () => ctxMenu.classList.add('hidden'));

function showContextMenu(e, item, index) {
    e.preventDefault();
    contextItem = item;
    contextItemIndex = index;
    
    ctxMenu.style.top = `${e.clientY}px`;
    ctxMenu.style.left = `${e.clientX}px`;
    ctxMenu.classList.remove('hidden');
}

document.getElementById('ctx-delete').onclick = async () => {
    if(confirm(`Delete ${contextItem.name}?`)) {
        const idx = currentFolder.children.indexOf(contextItem);
        if (idx > -1) {
            currentFolder.children.splice(idx, 1);
            renderGrid();
        }
    }
};

document.getElementById('ctx-rename').onclick = () => {
    const dialog = document.getElementById('dialog-rename');
    const input = document.getElementById('input-rename');
    input.value = contextItem.name;
    dialog.showModal();
    
    document.getElementById('btn-confirm-rename').onclick = () => {
        if (input.value) {
            contextItem.name = input.value;
            renderGrid();
            dialog.close();
        }
    };
    
    document.getElementById('btn-cancel-rename').onclick = () => dialog.close();
};

document.getElementById('ctx-move').onclick = () => {
    const dialog = document.getElementById('dialog-move');
    const select = document.getElementById('select-move-dest');
    
    select.innerHTML = '<option value="root">Root</option>';
    
    function traverse(node, pathName) {
        if (node.type === 'folder') {
            if (node !== contextItem && node !== currentFolder) { 
                 const opt = document.createElement('option');
                 opt.value = node.id;
                 opt.innerText = pathName;
                 select.appendChild(opt);
            }
            node.children.forEach(c => traverse(c, pathName + '/' + c.name));
        }
    }
    
    root.children.forEach(c => traverse(c, 'Root/' + c.name));
    
    dialog.showModal();
    
    document.getElementById('btn-confirm-move').onclick = () => {
        const destId = select.value;
        let destFolder = destId === 'root' ? root : null;
        
        if (!destFolder) {
            function find(node) {
                if (node.id === destId) return node;
                if (node.children) {
                    for (const c of node.children) {
                        const found = find(c);
                        if (found) return found;
                    }
                }
                return null;
            }
            destFolder = find(root);
        }
        
        if (destFolder) {
            const idx = currentFolder.children.indexOf(contextItem);
            if (idx > -1) {
                currentFolder.children.splice(idx, 1);
                destFolder.children.push(contextItem);
                renderGrid();
                dialog.close();
            }
        }
    };
    
    document.getElementById('btn-cancel-move').onclick = () => dialog.close();
};

document.getElementById('btn-new-folder').onclick = () => {
    const dialog = document.getElementById('dialog-new-folder');
    const input = document.getElementById('input-new-folder');
    input.value = '';
    dialog.showModal();
    
     document.getElementById('btn-confirm-folder').onclick = () => {
        const name = input.value;
        if (name) {
            currentFolder.children.push({
                id: Date.now().toString(),
                name,
                type: 'folder',
                children: []
            });
            renderGrid();
            dialog.close();
        }
    };
    
    document.getElementById('btn-cancel-folder').onclick = () => dialog.close();
};

document.getElementById('btn-save').onclick = async () => {
    const btn = document.getElementById('btn-save');
    const originalText = btn.innerHTML;
    btn.innerText = 'Encrypting & Saving...';
    btn.disabled = true;
    
    const result = await ipcRenderer.invoke('fs:save', root);
    
    if (result.success) {
        alert('Saved successfully! (7 layers applied)');
    } else {
        alert('Error saving: ' + result.error);
    }
    
    btn.innerHTML = originalText;
    btn.disabled = false;
};

let pendingUpload = null;
const uploadDialog = document.getElementById('dialog-upload-name');
const uploadInput = document.getElementById('input-upload-name');

document.getElementById('btn-upload-file').onclick = async () => {
    const filePath = await ipcRenderer.invoke('dialog:openFile', 'Images', ['png', 'jpg', 'jpeg', 'gif', 'webp']);
    if (filePath) {
        const base64 = await ipcRenderer.invoke('fs:read-file-base64', filePath);
        if (base64) {
            pendingUpload = { base64, defaultName: path.basename(filePath) };
            uploadInput.value = pendingUpload.defaultName;
            uploadDialog.showModal();
        }
    }
};

document.getElementById('btn-confirm-upload').onclick = () => {
    if (pendingUpload && uploadInput.value) {
        currentFolder.children.push({
             id: Date.now().toString(),
             name: uploadInput.value,
             type: 'file',
             content: pendingUpload.base64
        });
        renderGrid();
        uploadDialog.close();
        pendingUpload = null;
    }
};
document.getElementById('btn-cancel-upload').onclick = () => {
    pendingUpload = null;
    uploadDialog.close();
};

const urlDialog = document.getElementById('dialog-url');
document.getElementById('btn-upload-link').onclick = () => urlDialog.showModal();
document.getElementById('btn-cancel-url').onclick = () => urlDialog.close();
document.getElementById('btn-confirm-url').onclick = async () => {
    const url = document.getElementById('input-url').value;
    const name = document.getElementById('input-url-name').value;
    
    if (url && name) {
        try {
            const response = await fetch(url);
            const blob = await response.blob();
            const reader = new FileReader();
            reader.onloadend = () => {
                const base64 = reader.result;
                currentFolder.children.push({
                     id: Date.now().toString(),
                     name: name,
                     type: 'file',
                     content: base64
                });
                renderGrid();
                urlDialog.close();
            };
            reader.readAsDataURL(blob);
        } catch (e) {
            alert('Failed: ' + e.message);
        }
    } else {
        alert('URL and Name required');
    }
};

const previewModal = document.getElementById('preview-modal');
const previewImage = document.getElementById('preview-image');
const previewTitle = document.getElementById('preview-title');
const previewDetails = document.getElementById('preview-details');
const btnClosePreview = document.getElementById('btn-close-preview');
const btnPrevImg = document.getElementById('btn-prev-img');
const btnNextImg = document.getElementById('btn-next-img');
const btnZoomIn = document.getElementById('btn-zoom-in');
const btnZoomOut = document.getElementById('btn-zoom-out');

let currentImageList = [];
let currentImageIndex = -1;
let currentZoom = 1;

function showPreview(item) {
    currentImageList = currentFolder.children.filter(i => i.type !== 'folder');
    currentImageIndex = currentImageList.indexOf(item);
    currentZoom = 1;
    
    updatePreview();
    previewModal.classList.remove('hidden');
}

function updatePreview() {
    if (currentImageIndex < 0 || currentImageIndex >= currentImageList.length) return;
    
    const item = currentImageList[currentImageIndex];
    previewImage.src = item.content;
    previewTitle.innerText = item.name;
    previewDetails.innerText = `${currentImageIndex + 1} / ${currentImageList.length}`;
    
    previewImage.style.transform = `scale(${currentZoom})`;
}

function nextImage() {
    if (currentImageList.length <= 1) return;
    currentImageIndex = (currentImageIndex + 1) % currentImageList.length;
    currentZoom = 1;
    updatePreview();
}

function prevImage() {
    if (currentImageList.length <= 1) return;
    currentImageIndex = (currentImageIndex - 1 + currentImageList.length) % currentImageList.length;
    currentZoom = 1;
    updatePreview();
}

function zoomIn() {
    if (currentZoom < 3) {
        currentZoom += 0.25;
        previewImage.style.transform = `scale(${currentZoom})`;
    }
}

function zoomOut() {
    if (currentZoom > 0.5) {
        currentZoom -= 0.25;
        previewImage.style.transform = `scale(${currentZoom})`;
    }
}

btnClosePreview.onclick = () => previewModal.classList.add('hidden');
btnNextImg.onclick = (e) => { e.stopPropagation(); nextImage(); };
btnPrevImg.onclick = (e) => { e.stopPropagation(); prevImage(); };
btnZoomIn.onclick = (e) => { e.stopPropagation(); zoomIn(); };
btnZoomOut.onclick = (e) => { e.stopPropagation(); zoomOut(); };

document.addEventListener('keydown', (e) => {
    if (previewModal.classList.contains('hidden')) return;
    
    switch(e.key) {
        case 'ArrowRight':
            nextImage();
            break;
        case 'ArrowLeft':
            prevImage();
            break;
        case 'Escape':
            previewModal.classList.add('hidden');
            break;
        case '+':
        case '=': 
             zoomIn();
             break;
        case '-':
             zoomOut();
             break;
    }
});

document.getElementById('btn-back').onclick = goUp;

window.addEventListener('paste', async (e) => {
    const items = (e.clipboardData || e.originalEvent.clipboardData).items;
    for (const item of items) {
        if (item.type.indexOf('image') === 0) {
            const blob = item.getAsFile();
            const reader = new FileReader();
            reader.onload = function(event) {
                pendingUpload = { base64: event.target.result, defaultName: 'pasted-' + Date.now() + '.png' };
                uploadInput.value = pendingUpload.defaultName;
                uploadDialog.showModal();
            };
            reader.readAsDataURL(blob);
        }
    }
});
