"use client";

import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

// Envio para o bucket público product-images com progresso real (XMLHttpRequest).
// O supabase-js não dá progresso, e numa rede lenta o produtor precisa de o ver.
// Usa o token da sessão: as políticas do Storage só deixam escrever em {uid}/…

export const BUCKET = "product-images";

/** A versão grande de cada foto não passa disto (Fase 4: «no máximo 300 KB»). */
export const MAX_PHOTO_BYTES = 300 * 1024;

export class UploadError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function accessToken(): Promise<string> {
  const { data } = await createClient().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new UploadError("NOT_AUTHENTICATED", 401);
  return token;
}

function encodePath(path: string) {
  return path.split("/").map(encodeURIComponent).join("/");
}

/**
 * Envia um ficheiro. `onProgress` recebe os bytes já enviados deste ficheiro.
 * Se o ficheiro já existir (tentativa anterior que chegou ao servidor), conta como enviado.
 */
export async function uploadFile(path: string, blob: Blob, contentType: string, onProgress?: (loaded: number) => void): Promise<void> {
  const env = publicEnv();
  const token = await accessToken();
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${BUCKET}/${encodePath(path)}`);
    xhr.setRequestHeader("authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
    xhr.setRequestHeader("content-type", contentType);
    xhr.setRequestHeader("cache-control", "max-age=31536000");
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => onProgress?.(e.lengthComputable ? e.loaded : 0);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(blob.size);
        resolve();
        return;
      }
      // 409 / «Duplicate»: o ficheiro já lá está (reenvio depois de uma falha a meio).
      if (xhr.status === 409 || /duplicate|already exists/i.test(xhr.responseText)) {
        onProgress?.(blob.size);
        resolve();
        return;
      }
      reject(new UploadError(xhr.responseText || "UPLOAD_FAILED", xhr.status));
    };
    xhr.onerror = () => reject(new UploadError("NETWORK", 0));
    xhr.ontimeout = () => reject(new UploadError("TIMEOUT", 0));
    xhr.timeout = 120_000;
    xhr.send(blob);
  });
}

/** Apaga ficheiros do bucket (fotos retiradas ou produto apagado). Não falha o fluxo: só devolve o erro. */
export async function removeFiles(paths: string[]) {
  if (paths.length === 0) return null;
  const { error } = await createClient().storage.from(BUCKET).remove(paths);
  return error;
}
