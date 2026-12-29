"use client";

import { create } from "zustand";
import type { CartNotice } from "./snapshot";

type NoticesState = {
  /** O que mudou em cada artigo na última revalidação (preço novo, stock menor). Não fica em localStorage. */
  notices: Record<string, CartNotice[]>;
  merge: (notices: Record<string, CartNotice[]>) => void;
  dismiss: (productId: string) => void;
};

export const useCartNotices = create<NoticesState>()((set) => ({
  notices: {},
  merge: (notices) => set((s) => (Object.keys(notices).length ? { notices: { ...s.notices, ...notices } } : s)),
  dismiss: (productId) =>
    set((s) => {
      if (!s.notices[productId]) return s;
      const { [productId]: _gone, ...rest } = s.notices;
      void _gone;
      return { notices: rest };
    }),
}));
