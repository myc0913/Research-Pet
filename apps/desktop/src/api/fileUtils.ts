/** Browser-native SHA256 computation for file duplicate detection.
 *
 *  Uses FileReader (widely supported including jsdom) + Web Crypto API
 *  (crypto.subtle.digest) which is available in modern browsers and
 *  Tauri WebView2. Returns lowercase hex digest.
 */

function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error("FileReader failed"));
    reader.readAsArrayBuffer(file);
  });
}

export async function computeFileSha256(file: File): Promise<string> {
  const buffer = await readFileAsArrayBuffer(file);
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}
