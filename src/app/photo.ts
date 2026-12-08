/**
 * Turns a chosen picture into a small square JPEG (320 px) as a data: URL, so the
 * family photo stays light inside the locked family copy. Done on the phone only.
 */
export async function shrinkPhoto(file: File, size = 320): Promise<string> {
  if (!/^image\//.test(file.type)) throw new Error('Not a picture');
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No canvas');
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  bmp.close();
  // Re-drawing also drops the camera's hidden details (location, phone model).
  for (const q of [0.8, 0.65, 0.5]) {
    const url = canvas.toDataURL('image/jpeg', q);
    if (url.length <= 150_000) return url;
  }
  return canvas.toDataURL('image/jpeg', 0.4);
}
