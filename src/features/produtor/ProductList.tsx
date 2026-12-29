"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Search } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Button, ButtonLink, EmptyState, IconLink, Notice, Select, Skeleton, Switch, useToast } from "@/components/ui";
import { BoxIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/lib/errors";
import { formatKz, formatUnit } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { countWord, foldText, formatStock } from "./format";
import { ProductThumb } from "./ProductThumb";
import { fetchMyProducts, producerKeys, productCounts, type MyProduct } from "./queries";
import { unreachableMessage, type FulfillmentProfile } from "./schemas";

type Props = {
  producer: { id: string } & FulfillmentProfile;
  /** Lista lida no servidor para a primeira pintura (null se falhou: o cliente lê). */
  initial: MyProduct[] | null;
};

type PgError = Parameters<typeof errorMessage>[0];

/** 12 (telemóvel) e w09 (web). */
export function ProductList({ producer, initial }: Props) {
  const qc = useQueryClient();
  const toast = useToast();
  const searchId = useId();
    const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  const query = useQuery({
    queryKey: producerKeys.products,
    queryFn: () => fetchMyProducts(createClient(), producer.id),
    initialData: initial ?? undefined,
  });
  const products = useMemo(() => query.data ?? [], [query.data]);

  // Interruptor «no catálogo»: muda logo no ecrã e volta atrás se a base recusar.
  const toggle = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await createClient().from("products").update({ is_active }).eq("id", id);
      if (error) throw error;
    },
    onMutate: async ({ id, is_active }) => {
      await qc.cancelQueries({ queryKey: producerKeys.products, exact: true });
      qc.setQueryData<MyProduct[]>(producerKeys.products, (old) => old?.map((p) => (p.id === id ? { ...p, is_active } : p)));
    },
    onError: (error, { id, is_active }) => {
      qc.setQueryData<MyProduct[]>(producerKeys.products, (old) => old?.map((p) => (p.id === id ? { ...p, is_active: !is_active } : p)));
      toast.error(errorMessage(error as PgError).message);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: producerKeys.products }),
  });

  function setActive(p: MyProduct, next: boolean) {
    // Ligar é publicar: a mesma regra do formulário.
    const problem = next ? unreachableMessage(producer, p.delivery_available) : null;
    if (problem) {
      toast.error(problem);
      return;
    }
    toggle.mutate({ id: p.id, is_active: next });
  }

  const counts = productCounts(products);
  const categories = useMemo(
    () => [...new Set(products.map((p) => p.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt")),
    [products],
  );
  const term = foldText(search);
  const filtered = products.filter((p) => (!category || p.category === category) && (!term || foldText(p.name).includes(term)));
  const soldOut = countWord(counts.soldOut, "esgotado", "esgotados");

  return (
    <div className="flex flex-col lg:gap-5">
      {/* Telemóvel (12) */}
      <header className="flex items-start justify-between gap-2.5 px-5 pt-[22px] pb-4 lg:hidden">
        <div>
          <h1 className="m-0 text-[26px] leading-8 font-semibold tracking-[-0.02em]">Os meus produtos</h1>
          {query.data && (
            <p className="m-0 mt-1 text-[13px] text-ink3">
              {countWord(counts.active, "disponível", "disponíveis")}, {soldOut}
            </p>
          )}
        </div>
        <IconLink href="/painel/produtos/novo" label="Novo produto" variant="primary" className="size-12 rounded-2xl">
          <Plus size={24} aria-hidden />
        </IconLink>
      </header>

      {/* Web (w09) */}
      <div className="hidden flex-wrap items-center justify-between gap-3 lg:flex">
        <div>
          <h1 className="m-0 text-[34px] leading-[1.22] font-semibold tracking-[-0.025em]">Os meus produtos</h1>
          {query.data && (
            <p className="m-0 text-[15px] leading-[1.55] text-ink3">
              {countWord(counts.active, "visível no catálogo", "visíveis no catálogo")}, {soldOut}
            </p>
          )}
        </div>
        <ButtonLink href="/painel/produtos/novo" icon={<Plus size={18} aria-hidden />} className="min-h-[50px] px-[22px]">
          Novo produto
        </ButtonLink>
      </div>

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError && !query.data ? (
        <div className="flex flex-col items-start gap-3 px-5 lg:px-0">
          <Notice tone="danger" role="alert">
            Não foi possível carregar os produtos. Verifique a ligação.
          </Notice>
          <Button variant="soft" size="sm" onClick={() => query.refetch()}>
            Tentar outra vez
          </Button>
        </div>
      ) : products.length === 0 ? (
        <div className="px-5 pt-1 lg:px-0">
          <EmptyState
            icon={<BoxIcon size={28} />}
            title="Ainda não publicou produtos"
            action={
              <ButtonLink href="/painel/produtos/novo" icon={<Plus size={18} aria-hidden />}>
                Publicar produto
              </ButtonLink>
            }
          >
            Os produtos que publicar aparecem aqui e no catálogo.
          </EmptyState>
        </div>
      ) : (
        <>
          {/* Lista do telemóvel */}
          <div className="px-3.5 lg:hidden">
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {products.map((p) => {
                const dim = !p.is_active || p.stock === 0;
                return (
                  <li key={p.id} className="flex items-center gap-3 rounded-[22px] bg-surface py-2.5 pr-2 pl-2.5">
                    <ProductThumb path={p.image} size={68} dim={dim} />
                    <div className="min-w-0 flex-1">
                      <h2 className="m-0 text-[14px] leading-[19px] font-semibold">{p.name}</h2>
                      {p.stock === 0 ? (
                        <div className="text-[12px] font-semibold text-bad-ink">Esgotado, {formatStock(0, p.unit)}</div>
                      ) : (
                        <>
                          <div className="text-[12px] text-ink2">
                            {formatKz(p.price)}
                            {formatUnit(p.unit)}
                          </div>
                          <div className="text-[12px] text-ink3">{formatStock(p.stock, p.unit)}</div>
                        </>
                      )}
                    </div>
                    <Switch checked={p.is_active} onChange={(on) => setActive(p, on)} label={`Disponível: ${p.name}`} />
                    <IconLink href={`/painel/produtos/${p.id}`} label={`Editar ${p.name}`} className="-ml-3 text-ink3">
                      <Pencil size={18} aria-hidden />
                    </IconLink>
                  </li>
                );
              })}
            </ul>
            <p className="m-0 px-2.5 py-3.5 text-[12px] leading-[18px] text-ink3">Desligue um produto para o esconder do catálogo sem o apagar.</p>
          </div>

          {/* Tabela do web */}
          <div className="hidden flex-wrap items-end gap-2.5 lg:flex">
            <div className="flex h-[52px] flex-[1_1_280px] items-center gap-2.5 rounded-[17px] bg-surface px-4 text-ink3 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ring">
              <Search size={20} aria-hidden />
              <label htmlFor={searchId} className="sr-only">
                Pesquisar nos meus produtos
              </label>
              <input
                id={searchId}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pesquisar produto"
                className="min-w-0 flex-1 border-0 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink3"
              />
            </div>
            <Select
              label="Categoria"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={[{ value: "", label: "Todas as categorias" }, ...categories.map((c) => ({ value: c, label: c }))]}
              wrapperClassName="w-60"
            />
          </div>
          <section aria-label="Lista de produtos" className="hidden min-w-0 flex-col rounded-[26px] bg-surface p-[18px] lg:flex">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-[13px]">
                <thead>
                  <tr className="text-left text-ink3">
                    {["Produto", "Categoria", "Preço", "Stock", "No catálogo"].map((h) => (
                      <th key={h} scope="col" className={TH}>
                        {h}
                      </th>
                    ))}
                    <th scope="col" className={TH}>
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => (
                    <tr key={p.id}>
                      <td className={TD}>
                        <span className="flex items-center gap-3.5">
                          <ProductThumb path={p.image} size={56} dim={!p.is_active || p.stock === 0} />
                          <span>
                            <strong className="block font-bold">{p.name}</strong>
                            {p.stock === 0 && <span className="block text-[12px] text-bad-ink">Esgotado</span>}
                          </span>
                        </span>
                      </td>
                      <td className={TD}>{p.category}</td>
                      <td className={cn(TD, "font-semibold whitespace-nowrap")}>
                        {formatKz(p.price)}
                        {formatUnit(p.unit)}
                      </td>
                      <td className={cn(TD, "whitespace-nowrap")}>{p.stock === 0 ? "0" : formatStock(p.stock, p.unit)}</td>
                      <td className={cn(TD, "py-2")}>
                        <Switch checked={p.is_active} onChange={(on) => setActive(p, on)} label={`${p.name} no catálogo`} />
                      </td>
                      <td className={cn(TD, "py-2 text-right")}>
                        <IconLink href={`/painel/produtos/${p.id}`} label={`Editar ${p.name}`} variant="soft">
                          <Pencil size={18} aria-hidden />
                        </IconLink>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={6} className={cn(TD, "py-6 text-center text-ink3")}>
                        Nenhum produto encontrado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
          <p className="m-0 hidden text-[12px] leading-[1.55] text-ink3 lg:block">Desligue um produto para o esconder do catálogo sem o apagar.</p>
        </>
      )}
    </div>
  );
}

const TH = "px-2.5 pt-2 pb-3 text-[12px] font-medium whitespace-nowrap";
const TD = "border-t border-line px-2.5 py-3.5 align-middle";

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-2 px-3.5 lg:rounded-[26px] lg:bg-surface lg:p-[18px]">
      <span role="status" className="sr-only">
        A carregar os produtos…
      </span>
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-[88px] w-full rounded-[22px]" />
      ))}
    </div>
  );
}
