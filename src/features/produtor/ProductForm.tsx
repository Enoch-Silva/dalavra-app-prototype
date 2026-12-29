"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, Eye, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Button, ButtonLink, ConfirmDialog, Field, IconLink, MoneyField, Notice, Select, Switch, TextArea, TopBar, useToast } from "@/components/ui";
import { StoreIcon, TruckIcon } from "@/components/ui/icons";
import { productImageUrl } from "@/lib/env";
import { errorMessage, isDuplicate } from "@/lib/errors";
import { UNIT_OPTIONS, formatKz } from "@/lib/format";
import { compressProductPhoto, smallVariant, type Compressed } from "@/lib/images";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";
import { joinNames } from "./format";
import { PhotoPicker, type PhotoItem } from "./PhotoPicker";
import { MAX_PHOTOS, addPhotos, allFiles, movePhoto, photoPaths, photoRows, removePhoto, removedFiles, sameOrder } from "./photos";
import { ProductPreview } from "./ProductPreview";
import { invalidateProducerData } from "./queries";
import { MSG, productDefaults, productSchemaFor, unreachableMessage, type ProductFormInput, type ProductFormValues } from "./schemas";
import { MAX_PHOTO_BYTES, removeFiles, uploadFile } from "./upload";

export type ProductFormProducer = {
  id: string;
  name: string;
  pickup_enabled: boolean;
  delivery_enabled: boolean;
  delivery_fee: number;
  /** «Kikuxi, Viana» */
  pickupPlace: string;
  municipality: string;
  zones: string[];
};

export type EditableProduct = Pick<
  Tables<"products">,
  "id" | "category_id" | "name" | "description" | "price" | "unit" | "stock" | "delivery_available" | "is_active"
> & { images: string[] };

type Props = {
  producer: ProductFormProducer;
  categories: Pick<Tables<"categories">, "id" | "name">[];
  /** null: produto novo. */
  product: EditableProduct | null;
};

type Phase = "idle" | "preparing" | "uploading" | "saving" | "deleting";
type PgError = Parameters<typeof errorMessage>[0];
type Prepared = {
  item: PhotoItem;
  path: string;
  upload?: { large: string; small: string; files: { large: Compressed; small: Compressed } };
};

function existingItems(paths: string[]): PhotoItem[] {
  return paths.map((path) => ({ key: path, kind: "existing", path, preview: productImageUrl(smallVariant(path)) ?? "" }));
}

/** 13 (telemóvel) e w10 (web): o mesmo formulário para publicar e para editar. */
export function ProductForm({ producer, categories, product }: Props) {
  const formId = useId();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const isEdit = product !== null;
  const defaults = productDefaults({ product, firstCategoryId: categories[0]?.id ?? null, profile: producer });

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProductFormInput, unknown, ProductFormValues>({
    resolver: zodResolver(productSchemaFor(producer)),
    defaultValues: defaults,
    mode: "onTouched",
  });

  const [photos, setPhotos] = useState<PhotoItem[]>(() => existingItems(product?.images ?? []));
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState({ loaded: 0, total: 0 });
  const [confirmDelete, setConfirmDelete] = useState(false);

  // O id do produto nasce no cliente (os caminhos das fotos levam-no) e mantém-se nas novas tentativas.
  const productId = useRef<string | null>(product?.id ?? null);
  const inserted = useRef(isEdit);
  /** Fotos na base (product_images) depois da última gravação bem-sucedida. */
  const savedPaths = useRef<string[]>(product?.images ?? []);
  /** Fotos novas já enviadas numa tentativa anterior (não se enviam outra vez): chave → ficheiros. */
  const uploaded = useRef(new Map<string, string[]>());
  const compressions = useRef(new Map<string, Promise<{ small: Compressed; large: Compressed }>>());
  const photosBlock = useRef<HTMLDivElement>(null);

  const [name, price, unit, deliveryAvailable, isActive] = useWatch({
    control,
    name: ["name", "price", "unit", "delivery_available", "is_active"],
  });
  const unreachable = isActive ? unreachableMessage(producer, deliveryAvailable) : null;
  const busy = phase !== "idle";

  function ensureProductId() {
    if (!productId.current) productId.current = crypto.randomUUID();
    return productId.current;
  }

  function addFiles(files: File[]) {
    const incoming: PhotoItem[] = files.map((file) => ({
      key: crypto.randomUUID(),
      kind: "new",
      uuid: crypto.randomUUID(),
      preview: URL.createObjectURL(file),
      status: "compressing",
    }));
    const { list, added, dropped } = addPhotos(photos, incoming);
    for (const item of incoming.slice(added.length)) URL.revokeObjectURL(item.preview);
    setPhotos(list);
    setPhotoError(null);
    if (dropped > 0) toast.show(`Só cabem ${MAX_PHOTOS} fotos. ${dropped === 1 ? "Uma ficou" : `${dropped} ficaram`} de fora.`);

    // Comprime logo no telemóvel: 400 px e 1200 px em WebP (≤ 300 KB a grande).
    added.forEach((item, i) => {
      const job = compressProductPhoto(files[i]);
      compressions.current.set(item.key, job);
      job.then(
        ({ small }) => {
          const preview = URL.createObjectURL(small.blob);
          setPhotos((cur) =>
            cur.map((p) => {
              if (p.key !== item.key || p.kind !== "new") return p;
              URL.revokeObjectURL(p.preview);
              return { ...p, status: "ready", preview };
            }),
          );
        },
        () => setPhotos((cur) => cur.map((p) => (p.key === item.key && p.kind === "new" ? { ...p, status: "error" } : p))),
      );
    });
  }

  function removeAt(index: number) {
    const item = photos[index];
    if (item.kind === "new") {
      URL.revokeObjectURL(item.preview);
      compressions.current.delete(item.key);
      // Já enviada numa tentativa falhada: não deixa o ficheiro perdido no Storage.
      const sent = uploaded.current.get(item.key);
      if (sent) {
        uploaded.current.delete(item.key);
        void removeFiles(sent);
      }
    }
    setPhotos(removePhoto(photos, index));
  }

  function resetAfterCreate() {
    for (const p of photos) if (p.kind === "new") URL.revokeObjectURL(p.preview);
    reset(productDefaults({ product: null, firstCategoryId: categories[0]?.id ?? null, profile: producer }));
    setPhotos([]);
    productId.current = null;
    inserted.current = false;
    savedPaths.current = [];
    uploaded.current.clear();
    compressions.current.clear();
  }

  async function prepare(id: string): Promise<Prepared[] | null> {
    const prepared: Prepared[] = [];
    for (const item of photos) {
      if (item.kind === "existing") {
        prepared.push({ item, path: item.path });
        continue;
      }
      let files: { small: Compressed; large: Compressed };
      try {
        const job = compressions.current.get(item.key);
        if (!job) throw new Error("missing");
        files = await job;
      } catch {
        setPhotoError("Não foi possível ler uma das fotos. Retire-a e escolha outra.");
        return null;
      }
      if (files.large.blob.size > MAX_PHOTO_BYTES) {
        setPhotoError("Uma das fotos ficou grande demais. Retire-a e escolha outra.");
        return null;
      }
      const paths = photoPaths(producer.id, id, item.uuid, files.large.ext);
      prepared.push({ item, path: paths.large, upload: { ...paths, files } });
    }
    return prepared;
  }

  async function upload(prepared: Prepared[]) {
    const pending = prepared.filter((p) => p.upload && !uploaded.current.has(p.item.key));
    const total = pending.reduce((sum, p) => sum + p.upload!.files.large.blob.size + p.upload!.files.small.blob.size, 0);
    const loaded = new Map<string, number>();
    const report = () => setProgress({ loaded: [...loaded.values()].reduce((a, b) => a + b, 0), total });
    setProgress({ loaded: 0, total });
    if (pending.length > 0) setPhase("uploading");
    // Uma de cada vez: numa rede fraca, o progresso anda sempre para a frente.
    for (const p of pending) {
      const { large, small, files } = p.upload!;
      await uploadFile(large, files.large.blob, files.large.type, (n) => {
        loaded.set(large, n);
        report();
      });
      await uploadFile(small, files.small.blob, files.small.type, (n) => {
        loaded.set(small, n);
        report();
      });
      uploaded.current.set(p.item.key, [large, small]);
    }
  }

  async function save(id: string, v: ProductFormValues, prepared: Prepared[]) {
    const supabase = createClient();
    const row = {
      category_id: v.category_id,
      name: v.name,
      description: v.description,
      price: v.price,
      unit: v.unit,
      stock: v.stock,
      delivery_available: v.delivery_available,
      is_active: v.is_active,
    };
    const update = async () => {
      const { data, error } = await supabase.from("products").update(row).eq("id", id).select("id");
      if (error) throw error;
      if (!data?.length) throw { message: "PRODUCT_UNAVAILABLE" };
    };
    if (inserted.current) {
      await update();
    } else {
      const { error } = await supabase.from("products").insert({ id, ...row });
      // Já tinha sido criado numa tentativa cuja resposta se perdeu: atualiza.
      if (error && !isDuplicate(error)) throw error;
      inserted.current = true;
      if (error) await update();
    }

    const nextPaths = prepared.map((p) => p.path);
    if (!sameOrder(savedPaths.current, nextPaths)) {
      // unique (product_id, position): apagam-se as linhas e voltam a inserir-se pela nova ordem.
      const { error: deleteError } = await supabase.from("product_images").delete().eq("product_id", id);
      if (deleteError) throw deleteError;
      if (nextPaths.length > 0) {
        const { error: insertError } = await supabase.from("product_images").insert(photoRows(id, nextPaths));
        if (insertError) throw insertError;
      }
      const gone = removedFiles(savedPaths.current, nextPaths);
      savedPaths.current = nextPaths;
      // Fotos retiradas: fora do Storage. Se falhar, o produto já está gravado.
      await removeFiles(gone);
    }
  }

  async function submitValid(v: ProductFormValues) {
    if (photos.length === 0) {
      setPhotoError(MSG.photos);
      photosBlock.current?.scrollIntoView({ block: "center" });
      return;
    }
    const id = ensureProductId();
    setPhase("preparing");
    try {
      const prepared = await prepare(id);
      if (!prepared) return;
      try {
        await upload(prepared);
      } catch {
        toast.error("Não foi possível enviar as fotos. Verifique a ligação e tente outra vez.");
        return;
      }
      setPhase("saving");
      await save(id, v, prepared);
    } catch (error) {
      const msg =
        (error as PgError)?.message === "PRODUCT_UNAVAILABLE" ? "Este produto já não existe." : errorMessage(error as PgError).message;
      toast.error(msg);
      return;
    } finally {
      setPhase("idle");
    }

    await invalidateProducerData(qc);
    if (isEdit) {
      toast.success("Alterações guardadas.");
    } else {
      toast.success(v.is_active ? "Produto publicado." : "Produto guardado. Está escondido do catálogo.");
      resetAfterCreate();
    }
    router.push("/painel/produtos");
    router.refresh();
  }

  function submitInvalid() {
    setPhotoError(photos.length === 0 ? MSG.photos : null);
  }

  async function deleteProduct() {
    if (!product) return;
    setPhase("deleting");
    const { error } = await createClient().from("products").delete().eq("id", product.id);
    if (error) {
      setPhase("idle");
      toast.error(errorMessage(error).message);
      return;
    }
    // A linha saiu (product_images apaga-se em cascata; order_items fica com product_id null).
    await removeFiles(allFiles(savedPaths.current));
    setPhase("idle");
    setConfirmDelete(false);
    await invalidateProducerData(qc);
    toast.success("Produto apagado.");
    router.push("/painel/produtos");
    router.refresh();
  }

  const percent = progress.total > 0 ? Math.min(100, Math.round((progress.loaded / progress.total) * 100)) : 0;
  const submitLabel = isEdit ? "Guardar alterações" : "Publicar produto";
  const title = isEdit ? "Editar produto" : "Novo produto";
  const firstPhoto = photos[0]?.preview ?? null;

  return (
    <div className="flex flex-col lg:gap-5">
      <TopBar title={title} backHref="/painel/produtos" backLabel="Voltar aos meus produtos" />
      {/* Cabeçalho do web (w10) */}
      <div className="hidden items-center gap-3.5 lg:flex">
        <IconLink href="/painel/produtos" label="Voltar aos meus produtos" variant="surface">
          <ChevronLeft size={20} aria-hidden />
        </IconLink>
        <h1 className="m-0 text-[30px] leading-[1.22] font-semibold tracking-[-0.025em]">{title}</h1>
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <form
          onSubmit={(e) => void handleSubmit(submitValid, submitInvalid)(e)}
          noValidate
          aria-busy={busy || undefined}
          className="flex min-w-0 flex-[999_1_420px] flex-col gap-3.5 pt-1.5 lg:gap-[18px] lg:rounded-[26px] lg:bg-surface lg:p-6"
        >
          <div ref={photosBlock} className="px-5 lg:px-0">
            <PhotoPicker
              items={photos}
              productName={name}
              onFiles={addFiles}
              onRemove={removeAt}
              onMove={(i, d) => setPhotos((cur) => movePhoto(cur, i, d))}
              disabled={busy}
              error={photoError ?? undefined}
            />
          </div>

          {/* Telemóvel: nome, categoria, descrição, preço e unidade, quantidade. Web: grelha e a descrição no fim. */}
          <div className="flex flex-col gap-3.5 px-5 pb-1.5 lg:grid lg:grid-cols-6 lg:gap-3 lg:p-0">
            <Field
              label="Nome do produto"
              placeholder="Ex.: Tomate maduro"
              maxLength={80}
              error={errors.name?.message}
              wrapperClassName="lg:col-span-3"
              {...register("name")}
            />
            <Select
              label="Categoria"
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
              error={errors.category_id?.message}
              wrapperClassName="lg:col-span-3"
              {...register("category_id", { valueAsNumber: true })}
            />
            <TextArea
              label="Descrição"
              optional
              rows={3}
              maxLength={1000}
              placeholder="Quando foi colhido, como é cultivado, para que é bom…"
              error={errors.description?.message}
              wrapperClassName="lg:order-last lg:col-span-6"
              className="lg:resize-y"
              {...register("description")}
            />
            <div className="grid grid-cols-2 gap-2.5 lg:contents">
              <MoneyField
                label="Preço"
                placeholder="0"
                min={1}
                error={errors.price?.message}
                wrapperClassName="lg:col-span-2"
                {...register("price", { valueAsNumber: true })}
              />
              <Select label="Por" options={UNIT_OPTIONS} error={errors.unit?.message} wrapperClassName="lg:col-span-2" {...register("unit")} />
            </div>
            <Field
              label="Quantidade disponível"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              placeholder="Ex.: 40"
              error={errors.stock?.message}
              wrapperClassName="lg:col-span-2"
              {...register("stock", { valueAsNumber: true })}
            />
          </div>

          {/* Como o cliente recebe: o estado real do perfil (secção 9). */}
          <section
            aria-labelledby={`${formId}-recebe`}
            className="mx-4 flex flex-col gap-3.5 rounded-3xl bg-surface px-4 py-[18px] lg:mx-0 lg:rounded-none lg:border-t lg:border-line lg:px-0 lg:pt-4 lg:pb-0"
          >
            <h2 id={`${formId}-recebe`} className="m-0 text-[15px] font-semibold lg:text-[16px] lg:leading-[1.22]">
              Como o cliente recebe este produto
            </h2>
            <ReceiveRow
              icon={<StoreIcon size={20} />}
              title="Levantamento no local"
              text={producer.pickup_enabled ? ["Ativo no seu perfil", producer.pickupPlace].filter(Boolean).join(", ") : "Desligado no seu perfil"}
            >
              {producer.pickup_enabled ? (
                <span className="flex shrink-0 pr-3.5 text-link">
                  <Check size={22} strokeWidth={2.4} aria-hidden />
                  <span className="sr-only">Disponível</span>
                </span>
              ) : (
                <ProfileLink />
              )}
            </ReceiveRow>
            {producer.delivery_enabled ? (
              <Controller
                control={control}
                name="delivery_available"
                render={({ field }) => (
                  <Switch
                    icon={<TruckIcon size={20} />}
                    checked={field.value}
                    onChange={(on) => field.onChange(on)}
                    title="Entrega ao domicílio"
                    description={[producer.delivery_fee > 0 ? formatKz(producer.delivery_fee) : "Grátis", joinNames(producer.zones)].filter(Boolean).join(", ")}
                  />
                )}
              />
            ) : (
              <ReceiveRow icon={<TruckIcon size={20} />} title="Entrega ao domicílio" text="Desligada no seu perfil">
                <ProfileLink />
              </ReceiveRow>
            )}
            {producer.delivery_enabled && (
              <p className="m-0 text-[12px] leading-[18px] text-ink3">
                A taxa e as zonas vêm do seu perfil. Desligue em produtos que não consegue transportar.
              </p>
            )}
            {unreachable && (
              <Notice tone={errors.delivery_available ? "danger" : "warn"} role={errors.delivery_available ? "alert" : undefined}>
                {unreachable}
              </Notice>
            )}
          </section>

          <div className="mx-4 -mt-1 rounded-3xl bg-surface px-4 py-3.5 lg:m-0 lg:-mt-1 lg:rounded-none lg:p-0">
            <Controller
              control={control}
              name="is_active"
              render={({ field }) => (
                <Switch
                  icon={<Eye size={20} aria-hidden />}
                  checked={field.value}
                  onChange={(on) => field.onChange(on)}
                  title="Mostrar no catálogo"
                  description="Pode desligar quando esgotar"
                />
              )}
            />
          </div>

          {busy && phase !== "deleting" && (
            <div role="status" aria-live="polite" className="flex flex-col gap-1.5 px-5 lg:px-0">
              <span className="text-[13px] font-medium">
                {phase === "preparing" && "A preparar as fotos…"}
                {phase === "uploading" && `A enviar as fotos… ${percent}%`}
                {phase === "saving" && "A guardar o produto…"}
              </span>
              <div
                role="progressbar"
                aria-label="Envio das fotos"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={phase === "saving" ? 100 : percent}
                className="h-2 overflow-hidden rounded-full bg-fill"
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width]"
                  style={{ width: `${phase === "saving" ? 100 : percent}%` }}
                />
              </div>
            </div>
          )}

          {isEdit && (
            <Button
              variant="danger-text"
              size="sm"
              icon={<Trash2 size={18} aria-hidden />}
              onClick={() => setConfirmDelete(true)}
              disabled={busy}
              className="self-center lg:order-last lg:self-start"
            >
              Apagar produto
            </Button>
          )}

          <div className="flex flex-col px-5 pt-1.5 pb-[22px] lg:flex-row lg:flex-wrap lg:gap-2.5 lg:p-0">
            <Button type="submit" size="lg" loading={busy && phase !== "deleting"} disabled={busy} className="lg:min-h-[52px] lg:px-[30px]">
              {submitLabel}
            </Button>
            <ButtonLink href="/painel/produtos" variant="soft" className="hidden min-h-[52px] px-6 lg:inline-flex">
              Cancelar
            </ButtonLink>
          </div>
        </form>

        <ProductPreview
          image={firstPhoto}
          name={name}
          price={price}
          unit={unit}
          producerName={producer.name}
          municipality={producer.municipality}
        />
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={deleteProduct}
        title={`Apagar ${product?.name ?? "produto"}?`}
        confirmLabel="Apagar produto"
        danger
        loading={phase === "deleting"}
      >
        O produto e as fotos saem do catálogo. Os pedidos já feitos não mudam. Para o esconder só por uns tempos, desligue «Mostrar no
        catálogo».
      </ConfirmDialog>
    </div>
  );
}

/** Linha «Como o cliente recebe»: ícone, estado no perfil e o que está à direita. */
function ReceiveRow({ icon, title, text, children }: { icon: React.ReactNode; title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-11 items-center gap-3">
      <span aria-hidden="true" className="flex size-[42px] shrink-0 items-center justify-center rounded-[14px] bg-fill">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-semibold">{title}</div>
        <div className="text-[12px] leading-[17px] text-ink3">{text}</div>
      </div>
      {children}
    </div>
  );
}

function ProfileLink() {
  return (
    <Link
      href="/vender"
      className="inline-flex h-11 shrink-0 items-center rounded-[14px] px-3 text-[13px] font-semibold text-link no-underline hover:bg-fill"
    >
      Alterar
    </Link>
  );
}
