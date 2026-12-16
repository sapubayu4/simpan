/**
 * Compresses an uploaded image file using HTML5 Canvas:
 * - Scales width to max 400px (preserving aspect ratio)
 * - Encodes as image/jpeg with quality 0.7
 * - Returns Base64 Data URL and byte size estimate
 */
export async function compressImageFile(
  file: File,
  maxWidth = 400,
  quality = 0.7,
): Promise<{ dataUrl: string; byteSize: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid atau rusak.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetWidth = Math.max(1, Math.round(img.width * scale));
        const targetHeight = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 2D tidak didukung oleh browser ini.'));
          return;
        }

        // Fill white background before JPEG encoding for transparent PNGs
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64Length = dataUrl.split(',')[1]?.length ?? 0;
        const byteSize = Math.round((base64Length * 3) / 4);

        resolve({
          dataUrl,
          byteSize,
          width: targetWidth,
          height: targetHeight,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function estimateDataUrlKb(dataUrl: string): number {
  if (!dataUrl.startsWith('data:')) return 0;
  const base64Part = dataUrl.split(',')[1] ?? '';
  return Math.max(1, Math.round(((base64Part.length * 3) / 4) / 1024));
}
