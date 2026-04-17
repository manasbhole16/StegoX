/**
 * app.js
 * Controls the UI interactions for StegoCrypt.
 */
import { CryptoService } from './crypto.js';
import { ImageStego, TextStego } from './steganography.js';

document.addEventListener("DOMContentLoaded", () => {
    // --- Tabs Logic ---
    const navButtons = document.querySelectorAll('.nav-btn');
    const contentSections = document.querySelectorAll('.content-section');

    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove active from all navs and sections
            navButtons.forEach(b => b.classList.remove('active'));
            contentSections.forEach(s => s.classList.remove('active'));

            // Add active to clicked nav and corresponding section
            btn.classList.add('active');
            // Mapping ID strictly e.g. tab-image-enc -> section-image-enc
            const targetSectionId = btn.id.replace('tab-', 'section-');
            document.getElementById(targetSectionId).classList.add('active');
        });
    });

    // --- Theme Switcher Logic ---
    const themeSelector = document.getElementById('theme-selector');
    themeSelector.addEventListener('change', (e) => {
        const theme = e.target.value;
        if (theme === 'dark') {
            document.body.removeAttribute('data-theme');
        } else {
            document.body.setAttribute('data-theme', theme);
        }
    });

    // --- Image Steganography DOM Elements ---
    const imgUploadZone = document.getElementById('image-upload-zone');
    const imgInput = document.getElementById('cover-image-input');
    const imgPreview = document.getElementById('image-preview-encrypt');
    
    const stegoUploadZone = document.getElementById('stego-upload-zone');
    const stegoInput = document.getElementById('stego-image-input');
    const stegoPreview = document.getElementById('image-preview-decrypt');

    // UI Helpers for Drag-and-Drop
    function setupDragAndDrop(zone, input, preview) {
        zone.addEventListener('click', () => input.click());
        zone.addEventListener('dragover', (e) => {
            e.preventDefault();
            zone.classList.add('dragover');
        });
        zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
        zone.addEventListener('drop', (e) => {
            e.preventDefault();
            zone.classList.remove('dragover');
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                input.files = e.dataTransfer.files;
                handleImageFile(input.files[0], zone, preview);
            }
        });
        input.addEventListener('change', () => {
            if (input.files.length > 0) handleImageFile(input.files[0], zone, preview);
        });
    }

    function handleImageFile(file, zone, preview) {
        if (!file.type.startsWith('image/')) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            preview.src = e.target.result;
            preview.classList.remove('hidden');
            zone.querySelector('span').textContent = file.name;
        };
        reader.readAsDataURL(file);
    }

    setupDragAndDrop(imgUploadZone, imgInput, imgPreview);
    setupDragAndDrop(stegoUploadZone, stegoInput, stegoPreview);

    // --- Image Steganography: Encrypt & Hide ---
    const btnImgEncrypt = document.getElementById('btn-image-encrypt');
    const resultImgContainer = document.getElementById('image-result-container');
    const downloadImgBtn = document.getElementById('download-stego-image');

    btnImgEncrypt.addEventListener('click', async () => {
        try {
            btnImgEncrypt.disabled = true;
            btnImgEncrypt.textContent = "PROCESSING...";

            const secretMsg = document.getElementById('secret-message-input').value;
            const passphrase = document.getElementById('image-encrypt-key').value;
            if (!imgPreview.src || imgPreview.classList.contains('hidden')) throw new Error("Please upload a cover image.");
            if (!secretMsg) throw new Error("Please enter a secret message.");

            // 1. Encrypt Message
            const encryptedMsg = await CryptoService.encrypt(secretMsg, passphrase);

            // 2. Hide in Image
            const imgEl = new Image();
            imgEl.onload = () => {
                try {
                    const stegoUrl = ImageStego.encode(imgEl, encryptedMsg);
                    
                    // Convert Data URL directly to Blob without using fetch which can cause CORS/Scheme issues
                    const byteString = window.atob(stegoUrl.split(',')[1]);
                    const ab = new ArrayBuffer(byteString.length);
                    const ia = new Uint8Array(ab);
                    for (let i = 0; i < byteString.length; i++) {
                        ia[i] = byteString.charCodeAt(i);
                    }
                    const blob = new window.Blob([ab], {type: 'image/png'});
                    
                    let downloadAnchor = document.getElementById('download-stego-image');
                    // Clone node to strip any old broken event listeners
                    const newAnchor = downloadAnchor.cloneNode(true);
                    downloadAnchor.parentNode.replaceChild(newAnchor, downloadAnchor);
                    
                    // Reassign the actual element reference
                    downloadAnchor = document.getElementById('download-stego-image');
                    
                    const blobUrl = window.URL.createObjectURL(blob);
                    downloadAnchor.setAttribute('href', blobUrl);
                    downloadAnchor.setAttribute('download', 'stego_encoded.png');
                    
                    // If MS Edge legacy
                    if (window.navigator && window.navigator.msSaveOrOpenBlob) {
                        downloadAnchor.onclick = (e) => {
                            e.preventDefault();
                            window.navigator.msSaveOrOpenBlob(blob, 'stego_encoded.png');
                        };
                    }
                    
                    resultImgContainer.classList.remove('hidden');
                } catch (e) {
                    alert(e.message);
                } finally {
                    btnImgEncrypt.disabled = false;
                    btnImgEncrypt.textContent = "ENCRYPT & HIDE";
                }
            };
            imgEl.src = imgPreview.src;
        } catch(e) {
            alert(e.message);
            btnImgEncrypt.disabled = false;
            btnImgEncrypt.textContent = "ENCRYPT & HIDE";
        }
    });

    // --- Image Steganography: Extract & Decrypt ---
    const btnImgDecrypt = document.getElementById('btn-image-decrypt');
    const resultImgDecryptGroup = document.getElementById('image-decrypt-result-group');
    const extractedImgMsg = document.getElementById('extracted-image-message');

    btnImgDecrypt.addEventListener('click', async () => {
        try {
            btnImgDecrypt.disabled = true;
            btnImgDecrypt.textContent = "PROCESSING...";

            const passphrase = document.getElementById('image-decrypt-key').value;
            if (!stegoPreview.src || stegoPreview.classList.contains('hidden')) throw new Error("Please upload a stego image.");

            const imgEl = new Image();
            imgEl.onload = async () => {
                try {
                    // 1. Extract hidden string
                    const encodedMsg = ImageStego.decode(imgEl);
                    // 2. Decrypt string
                    const decryptedMsg = await CryptoService.decrypt(encodedMsg, passphrase);
                    
                    extractedImgMsg.value = decryptedMsg;
                    resultImgDecryptGroup.classList.remove('hidden');
                } catch (e) {
                    alert(e.message);
                } finally {
                    btnImgDecrypt.disabled = false;
                    btnImgDecrypt.textContent = "EXTRACT & DECRYPT";
                }
            };
            imgEl.src = stegoPreview.src;
        } catch(e) {
            alert(e.message);
            btnImgDecrypt.disabled = false;
            btnImgDecrypt.textContent = "EXTRACT & DECRYPT";
        }
    });

    // --- Text Steganography: Encode ---
    const btnTextEncrypt = document.getElementById('btn-text-encrypt');
    const resultTextContainer = document.getElementById('text-result-container');
    const encodedTextOutput = document.getElementById('encoded-text-output');
    const btnCopyText = document.getElementById('btn-copy-text');

    btnTextEncrypt.addEventListener('click', async () => {
        try {
            const coverText = document.getElementById('cover-text-input').value;
            const secretMsg = document.getElementById('text-secret-message-input').value;
            const passphrase = document.getElementById('text-encrypt-key').value;

            if (!coverText || !secretMsg) throw new Error("Please fill both cover text and secret message.");

            // 1. Encrypt Message
            const encryptedMsg = await CryptoService.encrypt(secretMsg, passphrase);
            
            // 2. Hide in Text
            const stegoText = TextStego.encode(coverText, encryptedMsg);
            
            encodedTextOutput.value = stegoText;
            resultTextContainer.classList.remove('hidden');
        } catch (e) {
            alert(e.message);
        }
    });

    btnCopyText.addEventListener('click', () => {
        encodedTextOutput.select();
        document.execCommand('copy');
        btnCopyText.textContent = "✅";
        setTimeout(() => btnCopyText.textContent = "📋", 2000);
    });

    // --- Text Steganography: Decode ---
    const btnTextDecrypt = document.getElementById('btn-text-decrypt');
    const resultTextDecryptGroup = document.getElementById('text-decrypt-result-group');
    const extractedTextMsg = document.getElementById('extracted-text-message');

    btnTextDecrypt.addEventListener('click', async () => {
        try {
            const stegoText = document.getElementById('stego-text-input').value;
            const passphrase = document.getElementById('text-decrypt-key').value;

            if (!stegoText) throw new Error("Please paste the encoded text.");

            // 1. Extract hidden string
            const encodedMsg = TextStego.decode(stegoText);
            
            // 2. Decrypt string
            const decryptedMsg = await CryptoService.decrypt(encodedMsg, passphrase);
            
            extractedTextMsg.value = decryptedMsg;
            resultTextDecryptGroup.classList.remove('hidden');
        } catch (e) {
            alert(e.message);
        }
    });
});
