/**
 * A photo from a phone is 5 to 10 MB; kept whole, every book grows with it and exports and
 * copies slow down. 2500 px on the long side is still sharp on any screen, brought closer too.
 */
export const LONG_SIDE = 2500;

/** the size a picture is brought down to, so its long side is at most `max`; never enlarged */
export function fitWithin(width: number, height: number, max = LONG_SIDE): { width: number; height: number } {
  const long = Math.max(width, height);
  if (long <= max) {
    return { width, height };
  }
  const k = max / long;
  return { width: Math.round(width * k), height: Math.round(height * k) };
}

/**
 * The picture made smaller before it is saved, in the type it came in (a PNG map keeps its
 * transparency). A GIF may move, so it is left as it is; so is anything already small enough,
 * so it loses nothing to being packed again. When the browser cannot read the picture, or the
 * smaller one would come out bigger, the original goes to the server, as before.
 */
export async function shrinkPicture(file: File, max = LONG_SIDE): Promise<File> {
  if (file.type === 'image/gif' || typeof createImageBitmap === 'undefined') {
    return file;
  }
  try {
    // turned the way the phone held it, as the picture shows everywhere else
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const size = fitWithin(bitmap.width, bitmap.height, max);
    if (size.width === bitmap.width && size.height === bitmap.height) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, size.width, size.height);
    bitmap.close();
    const type = file.type === 'image/png' || file.type === 'image/webp' ? file.type : 'image/jpeg';
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.9));
    if (!blob || blob.size >= file.size) {
      return file;
    }
    return new File([blob], file.name, { type, lastModified: file.lastModified });
  } catch {
    return file;
  }
}
