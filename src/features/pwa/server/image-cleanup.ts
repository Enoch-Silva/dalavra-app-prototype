// Limpeza das imagens do chat (/api/cron/cleanup, Fase 11): pedidos pagos ou cancelados há mais
// de 30 dias perdem as imagens. Os ficheiros apagam-se pela API do Storage (apagar linhas de
// storage.objects por SQL não apaga os ficheiros) e `image_path` passa a null: o chat mostra
// «Imagem apagada». Lógica com dependências por parâmetro, para se testar.

export type ExpiredImage = { id: string; image_path: string };

export type CleanupDeps = {
  /** Mensagens com imagem de pedidos pagos ou cancelados antes de `cutoff`. */
  findExpired(cutoffISO: string, limit: number): Promise<ExpiredImage[]>;
  /** Apaga os ficheiros do bucket order-images. Ficheiros que já não existem não são erro. */
  removeFiles(paths: string[]): Promise<void>;
  clearImagePaths(messageIds: string[]): Promise<void>;
  now(): Date;
};

export type CleanupOptions = { days?: number; batchSize?: number; maxBatches?: number };

export type CleanupResult = { cutoff: string; messages: number; files: number; failedBatches: number };

export function cleanupCutoff(now: Date, days = 30): string {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
}

export async function cleanupOrderImages(deps: CleanupDeps, options: CleanupOptions = {}): Promise<CleanupResult> {
  const { days = 30, batchSize = 100, maxBatches = 20 } = options;
  const cutoff = cleanupCutoff(deps.now(), days);
  const result: CleanupResult = { cutoff, messages: 0, files: 0, failedBatches: 0 };

  for (let batch = 0; batch < maxBatches; batch++) {
    const rows = await deps.findExpired(cutoff, batchSize);
    if (rows.length === 0) break;
    const paths = [...new Set(rows.map((r) => r.image_path))];
    try {
      await deps.removeFiles(paths);
      await deps.clearImagePaths(rows.map((r) => r.id));
    } catch {
      // O mesmo lote voltaria na volta seguinte: pára e tenta amanhã.
      result.failedBatches++;
      break;
    }
    result.messages += rows.length;
    result.files += paths.length;
    if (rows.length < batchSize) break;
  }
  return result;
}
