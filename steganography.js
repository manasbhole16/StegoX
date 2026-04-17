/**
 * steganography.js
 * Handles Image and Text Steganography algorithms.
 */

const DELIMITER = "::STEGO_END::";

export class ImageStego {
  /**
   * Encodes a message into an image's LSB.
   * @param {HTMLImageElement} imageElement 
   * @param {string} message 
   * @returns {string} Data URI of the generated image 
   */
  static encode(imageElement, message) {
    const canvas = document.getElementById('hidden-canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    
    canvas.width = imageElement.width;
    canvas.height = imageElement.height;
    ctx.drawImage(imageElement, 0, 0);

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;

    // Convert message + delimiter to binary string
    const fullMessage = message + DELIMITER;
    let binaryMessage = '';
    
    // We convert it properly to UTF-8
    const encoder = new TextEncoder();
    const messageBytes = encoder.encode(fullMessage);
    
    for (let i = 0; i < messageBytes.length; i++) {
        let binStr = messageBytes[i].toString(2);
        while (binStr.length < 8) {
            binStr = '0' + binStr;
        }
        binaryMessage += binStr;
    }

    if (binaryMessage.length > data.length / 4 * 3) {
      throw new Error("Message is too large to hide in this image.");
    }

    let bitIdx = 0;
    // Encode into RGB channels, keeping Alpha intact
    for (let i = 0; i < data.length; i += 4) {
      for (let j = 0; j < 3; j++) { // R, G, B
        if (bitIdx < binaryMessage.length) {
          const bit = parseInt(binaryMessage[bitIdx]);
          // Modify LSB
          if (bit === 1) {
            data[i + j] |= 1; // set 1
          } else {
            data[i + j] &= ~1; // set 0
          }
          bitIdx++;
        }
      }
      if (bitIdx >= binaryMessage.length) break;
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL("image/png");
  }

  /**
   * Extracts a message from an image's LSB.
   * @param {HTMLImageElement} imageElement 
   */
  static decode(imageElement) {
    const canvas = document.getElementById('hidden-canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    
    canvas.width = imageElement.width;
    canvas.height = imageElement.height;
    ctx.drawImage(imageElement, 0, 0);

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;

    let binaryMessage = '';
    let bytes = [];
    
    for (let i = 0; i < data.length; i += 4) {
      for (let j = 0; j < 3; j++) { // R, G, B
        binaryMessage += (data[i + j] & 1).toString();
        
        if (binaryMessage.length === 8) {
          bytes.push(parseInt(binaryMessage, 2));
          binaryMessage = '';
          
          // Check for delimiter periodically (every byte) to avoid parsing whole image
          if (bytes.length >= DELIMITER.length) {
              const decoder = new TextDecoder();
              const currentString = decoder.decode(new Uint8Array(bytes));
              if (currentString.endsWith(DELIMITER)) {
                  return currentString.replace(DELIMITER, '');
              }
          }
        }
      }
    }
    
    throw new Error("No hidden message found (Delimiter missing).");
  }
}

export class TextStego {
  // Uses Zero-Width Non-Joiner (\u200C) for 0, and Zero-Width Joiner (\u200D) for 1
  static ZWJ = '\u200D'; // 1
  static ZWNJ = '\u200C'; // 0
  static DELIMITER_ZW = '\u200B'; // Zero-Width Space acts as boundary

  static encode(coverText, secretMessage) {
    const fullMessage = secretMessage + DELIMITER;
    
    const encoder = new TextEncoder();
    const bytes = encoder.encode(fullMessage);
    
    let hiddenString = '';
    for (let i = 0; i < bytes.length; i++) {
        let binStr = bytes[i].toString(2).padStart(8, '0');
        for (let bit of binStr) {
            hiddenString += bit === '1' ? this.ZWJ : this.ZWNJ;
        }
    }
    
    // Embed it right after the first character or at the end. At the end is easier.
    return coverText + this.DELIMITER_ZW + hiddenString + this.DELIMITER_ZW;
  }

  static decode(stegoText) {
    const parts = stegoText.split(this.DELIMITER_ZW);
    if (parts.length < 3) {
        throw new Error("No hidden text signature found.");
    }
    
    const hiddenString = parts[parts.length - 2]; // the data is between two delimiters
    
    let binaryMessage = '';
    for (let char of hiddenString) {
        if (char === this.ZWJ) binaryMessage += '1';
        else if (char === this.ZWNJ) binaryMessage += '0';
    }
    
    const bytes = [];
    for (let i = 0; i < binaryMessage.length; i += 8) {
        const byteStr = binaryMessage.slice(i, i + 8);
        if (byteStr.length === 8) {
            bytes.push(parseInt(byteStr, 2));
        }
    }
    
    const decoder = new TextDecoder();
    const resultString = decoder.decode(new Uint8Array(bytes));
    
    if (resultString.includes(DELIMITER)) {
        return resultString.split(DELIMITER)[0];
    }
    throw new Error("Corrupted hidden text (Delimiter missing).");
  }
}

