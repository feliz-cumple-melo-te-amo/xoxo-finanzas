/**
 * Reads an image file and returns a small square-ish JPEG data URL, so the
 * profile picture can be stored in the users table without a file service.
 */
export function fileToAvatarDataUrl(file: File, maxSize = 256): Promise<string> {
  if (!file.type.startsWith("image/")) {
    return Promise.reject(new Error("El archivo debe ser una imagen"))
  }
  if (file.size > 8 * 1024 * 1024) {
    return Promise.reject(new Error("La imagen no puede superar 8 MB"))
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error("No se pudo leer la imagen"))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error("No se pudo procesar la imagen"))
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height))
        const width = Math.max(1, Math.round(img.width * scale))
        const height = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement("canvas")
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext("2d")
        if (!ctx) {
          reject(new Error("No se pudo procesar la imagen"))
          return
        }
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL("image/jpeg", 0.85))
      }
      img.src = String(reader.result ?? "")
    }
    reader.readAsDataURL(file)
  })
}
