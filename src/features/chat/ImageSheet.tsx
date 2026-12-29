"use client";

import { Camera, ImageIcon, Send, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { compressChatImage, type Compressed } from "@/lib/images";
import type { SendImageInput } from "./use-order-chat";

type Props = {
  /** Ficheiro escolhido no clipe; null fecha a folha. */
  file: File | null;
  onClose: () => void;
  /** Mostrar «É o comprovativo de pagamento» (comprador, a pagar agora, por pagar). */
  canBeProof: boolean;
  /** Valor inicial do interruptor (ligado se ainda não enviou o comprovativo). */
  proofByDefault: boolean;
  onSend: (input: SendImageInput) => Promise<boolean>;
};

/** Folha «Enviar imagem» (design 15): pré-visualização comprimida, comprovativo, legenda. */
export function ImageSheet({ file, onClose, canBeProof, proofByDefault, onSend }: Props) {
  const toast = useToast();
  const [current, setCurrent] = useState<File | null>(file);
  const [compressed, setCompressed] = useState<Compressed | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [isProof, setIsProof] = useState(canBeProof && proofByDefault);
  const [caption, setCaption] = useState("");
  const [sending, setSending] = useState(false);
  const token = useRef(0);
  const previewRef = useRef<string | null>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  function showPreview(url: string | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = url;
    setPreview(url);
  }

  /** Só trabalho assíncrono: os estados iniciais acertam-se antes (no useState ou em pick). */
  function compress(f: File) {
    const t = ++token.current;
    compressChatImage(f).then(
      (c) => {
        if (t !== token.current) return;
        setCompressed(c);
        showPreview(URL.createObjectURL(c.blob));
      },
      () => {
        if (t === token.current) toast.error("Não foi possível abrir esta imagem. Escolha outra.");
      },
    );
  }

  // Ficheiro novo vindo do clipe: comprime-o (o pai monta esta folha com key por ficheiro).
  const started = useRef(false);
  useEffect(() => {
    if (!file || started.current) return;
    started.current = true;
    compress(file);
    // compress só depende de estado local; corre uma vez por ficheiro.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  /** Fecha e liberta a pré-visualização (não no cleanup: com <Activity> a folha pode voltar a aparecer). */
  function close() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
    onClose();
  }

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setCurrent(f);
    setCompressed(null);
    showPreview(null);
    compress(f);
  }

  async function submit() {
    if (!compressed) return;
    setSending(true);
    try {
      const data = await compressed.blob.arrayBuffer();
      const ok = await onSend({ image: { data, type: compressed.type, ext: compressed.ext }, caption, isPaymentProof: canBeProof && isProof });
      if (ok) close();
    } finally {
      setSending(false);
    }
  }

  const kb = compressed ? Math.max(1, Math.round(compressed.blob.size / 1024)) : null;
  const proof = canBeProof && isProof;

  return (
    <BottomSheet open={!!file} onClose={close} title="Enviar imagem">
      <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={pick} tabIndex={-1} aria-hidden="true" />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={pick} tabIndex={-1} aria-hidden="true" />

      <div className="flex items-stretch gap-3.5">
        <div className="flex h-[166px] w-32 shrink-0 items-center justify-center overflow-hidden rounded-[18px] border border-line bg-surface">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- pré-visualização local (blob:)
            <img src={preview} alt="Pré-visualização da imagem a enviar" className="size-full object-cover" />
          ) : (
            <ImageIcon size={34} strokeWidth={1.6} aria-hidden className="animate-pulse text-ink3" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <span className="truncate text-[14px] font-semibold">{current?.name ?? "Imagem"}</span>
            <span className="text-[12px] text-ink3" aria-live="polite">
              {kb ? `Comprimida para ${kb} KB` : "A comprimir…"}
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            <Button variant="soft" size="sm" icon={<ImageIcon size={18} aria-hidden />} onClick={() => galleryRef.current?.click()}>
              Escolher outra
            </Button>
            <Button variant="soft" size="sm" icon={<Camera size={18} aria-hidden />} onClick={() => cameraRef.current?.click()}>
              Usar a câmara
            </Button>
          </div>
        </div>
      </div>

      {canBeProof && (
        <Switch
          checked={isProof}
          onChange={setIsProof}
          title="É o comprovativo de pagamento"
          description="O produtor recebe um aviso e o pedido mostra «Comprovativo enviado»."
          className="rounded-[18px] bg-surface px-3.5 py-3"
        />
      )}

      {proof && (
        <Notice tone="warn" icon={<ShieldAlert size={18} aria-hidden className="shrink-0" />}>
          Corte ou tape o saldo e outros dados que não quer mostrar. Só o produtor deste pedido vê a imagem, e ela é apagada 30 dias depois do
          pagamento confirmado.
        </Notice>
      )}

      <Field
        label="Mensagem"
        optional
        maxLength={500}
        placeholder={proof ? "Ex.: Paguei agora às 10:40" : undefined}
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
      />

      <Button size="lg" block icon={<Send size={18} aria-hidden />} disabled={!compressed} loading={sending} onClick={submit}>
        {proof ? "Enviar comprovativo" : "Enviar imagem"}
      </Button>
    </BottomSheet>
  );
}
