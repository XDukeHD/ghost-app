document.addEventListener('DOMContentLoaded', () => {
    const infoDiv = document.getElementById('info');
    infoDiv.innerText = `Running on ${process.platform}`;
});