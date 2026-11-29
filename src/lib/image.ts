export async function compressImage(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('請選擇圖片檔。')
  if (file.size > 12 * 1024 * 1024) throw new Error('圖片請小於 12 MB。')
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('此圖片格式未能讀取，請改用 JPG、PNG，或貼上圖片連結。')
  }
  try {
    const maxEdge = 1600
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('無法處理這張圖片。')
    context.drawImage(bitmap, 0, 0, width, height)
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), 'image/jpeg', 0.82)
    })
    if (!blob) throw new Error('無法處理這張圖片。')
    return blob
  } finally {
    bitmap.close()
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result ?? '')
      if (result.length > 1_200_000) {
        reject(new Error('圖片仍然太大。本機模式請用圖片連結，或先填寫 Supabase 再上傳。'))
        return
      }
      resolve(result)
    }
    reader.onerror = () => reject(new Error('無法讀取圖片。'))
    reader.readAsDataURL(blob)
  })
}
