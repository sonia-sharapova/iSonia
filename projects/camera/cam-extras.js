/* Ghost Lines and the Identification Camera: takes the "Click 'Start Camera'" cover off while the camera runs,
   and makes Take Photo / Save Photo save what is on the canvas. */
document.addEventListener('DOMContentLoaded', () => {
    const $ = id => document.getElementById(id), video = $('video'), canvas = $('canvas'), cover = $('cameraPlaceholder');
    video.addEventListener('playing', () => { cover.style.display = 'none'; });
    $('stopCamera').addEventListener('click', () => { cover.style.display = ''; });
    function save() {
        if (!video.srcObject) return;
        const a = document.createElement('a');
        a.download = `${document.title.toLowerCase().replace(/ /g, '-')}-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
        a.href = canvas.toDataURL('image/png'); a.click();
    }
    $('takePhotoButton').addEventListener('click', () => {
        if (!video.srcObject) return;
        const f = document.createElement('div'); f.className = 'flash'; f.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:3';
        canvas.parentElement.append(f); setTimeout(() => f.remove(), 500);
        save();
    });
    $('saveButton').addEventListener('click', save);
});
