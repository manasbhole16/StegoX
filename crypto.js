/**
 * crypto.js
 * Handles encryption and decryption using AES-GCM via Web Crypto API.
 */

export class CryptoService {
  /**
   * Derives a cryptographic key from a passphrase.
   */
  static async deriveKey(passphrase, salt) {
    const encoder = new TextEncoder();
    const keyMaterial = await window.crypto.subtle.importKey(
      "raw",
      encoder.encode(passphrase),
      { name: "PBKDF2" },
      false,
      ["deriveBits", "deriveKey"]
    );
    
    return window.crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: salt,
        iterations: 100000,
        hash: "SHA-256"
      },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      true,
      ["encrypt", "decrypt"]
    );
  }

  /**
   * Encrypts a plaintext string with a passphrase.
   * Returns a base64 string combining salt, iv, and ciphertext.
   */
  static async encrypt(plaintext, passphrase) {
    if (!passphrase) {
        // If no passphrase, just return base64 of text as a simple fallback
        return btoa(unescape(encodeURIComponent(plaintext)));
    }

    const salt = window.crypto.getRandomValues(new Uint8Array(16));
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const key = await this.deriveKey(passphrase, salt);
    
    const encoder = new TextEncoder();
    const encrypted = await window.crypto.subtle.encrypt(
      {
        name: "AES-GCM",
        iv: iv
      },
      key,
      encoder.encode(plaintext)
    );

    // Pack salt (16 bytes) + iv (12 bytes) + ciphertext -> Base64
    const encryptedArray = new Uint8Array(encrypted);
    const payload = new Uint8Array(salt.length + iv.length + encryptedArray.length);
    payload.set(salt, 0);
    payload.set(iv, salt.length);
    payload.set(encryptedArray, salt.length + iv.length);

    return this.bufferToBase64(payload);
  }

  /**
   * Decrypts a base64 payload with a passphrase.
   */
  static async decrypt(payloadBase64, passphrase) {
    if (!passphrase) {
        try {
            return decodeURIComponent(escape(atob(payloadBase64)));
        } catch(e) {
            return payloadBase64; // Might not be encoded
        }
    }

    try {
        const payload = this.base64ToBuffer(payloadBase64);
        const salt = payload.slice(0, 16);
        const iv = payload.slice(16, 28);
        const ciphertext = payload.slice(28);

        const key = await this.deriveKey(passphrase, salt);
        const decrypted = await window.crypto.subtle.decrypt(
        {
            name: "AES-GCM",
            iv: iv
        },
        key,
        ciphertext
        );

        const decoder = new TextDecoder();
        return decoder.decode(decrypted);
    } catch (e) {
        throw new Error("Decryption failed. Incorrect passphrase or corrupted data.");
    }
  }

  static bufferToBase64(buffer) {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
  }

  static base64ToBuffer(base64) {
    const binary = window.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
}

