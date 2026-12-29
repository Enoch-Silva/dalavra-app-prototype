// Sem "use client": o servidor também usa smallVariant() (catálogo e pedidos). As funções de compressão
// precisam do browser e só se chamam a partir de componentes de cliente.
//
// Compressão no telemóvel: poupa dados móveis e evita pagar transformação de imagens.
// WebP quando o browser o sabe gerar; senão JPEG (o Safari antigo devolve PNG para webp).

export type Compressed = { blob: Blob; type: "image/webp" | "image/jpeg"; ext: "webp" | "jpg"; width: number; height: number };

type Options = {
  /** Lado maior, em px. */
  maxSide: number;
  /** Tamanho máximo do ficheiro, em bytes. */
  maxBytes: number;
  /** Qualidade inicial (0–1). Desce até caber em maxBytes. */
  quality?: number;
};

async function loadBitmap(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      // continua com <img>
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function compressImage(file: Blob, { maxSide, maxBytes, quality = 0.82 }: Options): Promise<Compressed> {
  const source = await loadBitmap(file);
  const sw = "naturalWidth" in source ? source.naturalWidth : source.width;
  const sh = "naturalHeight" in source ? source.naturalHeight : source.height;
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  let width = Math.max(1, Math.round(sw * scale));
  let height = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement("canvas");
  const draw = () => {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, width, height);
  };
  draw();

  let type: Compressed["type"] = "image/webp";
  let q = quality;
  let blob = await toBlob(canvas, type, q);
  if (!blob || blob.type !== "image/webp") {
    type = "image/jpeg";
    blob = await toBlob(canvas, type, q);
  }
  // Baixa a qualidade e, se preciso, o tamanho até caber.
  while (blob && blob.size > maxBytes) {
    if (q > 0.5) q -= 0.08;
    else {
      width = Math.round(width * 0.85);
      height = Math.round(height * 0.85);
      draw();
    }
    blob = await toBlob(canvas, type, q);
    if (width < 200) break;
  }
  if ("close" in source) source.close();
  if (!blob) throw new Error("Não foi possível comprimir a imagem.");
  return { blob, type, ext: type === "image/webp" ? "webp" : "jpg", width, height };
}

/** Fotos de produto: 400 px (catálogo) e 1200 px (detalhe). Máx. 300 KB cada (Fase 4). */
export async function compressProductPhoto(file: Blob) {
  const [small, large] = await Promise.all([
    compressImage(file, { maxSide: 400, maxBytes: 60 * 1024, quality: 0.8 }),
    compressImage(file, { maxSide: 1200, maxBytes: 300 * 1024, quality: 0.82 }),
  ]);
  return { small, large };
}

/** Imagens do chat e comprovativos: cerca de 240 KB (Fase 7). */
export function compressChatImage(file: Blob) {
  return compressImage(file, { maxSide: 1280, maxBytes: 240 * 1024, quality: 0.8 });
}

/**
 * Caminho da versão pequena a partir do caminho guardado (a grande).
 * Convenção: {producer}/{product}/{uuid}.webp e {producer}/{product}/{uuid}-400.webp
 */
export function smallVariant(path: string): string {
  return path.replace(/\.(webp|jpg)$/, "-400.$1");
}
