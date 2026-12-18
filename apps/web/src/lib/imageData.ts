import imageCompression from "browser-image-compression";

/** A file's contents as a data URL; rejects with the reader's error if it can't be read. */
export function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the image file."));
    reader.readAsDataURL(file);
  });
}

/** A hunter portrait: shrunk to at most 600px and about 0.5 MB, as a data URL ready to store. */
export async function portraitDataUrl(file: File): Promise<string> {
  const compressed = await imageCompression(file, { maxSizeMB: 0.5, maxWidthOrHeight: 600, useWebWorker: true });
  return readAsDataUrl(compressed);
}
