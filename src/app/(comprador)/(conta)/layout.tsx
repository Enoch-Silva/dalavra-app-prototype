import { ProfileWebNav } from "@/features/conta/ProfileWebNav";

/** /perfil, /perfil/moradas e /vender: no web partilham a coluna esquerda do w06. */
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-6">
      <ProfileWebNav />
      <div className="flex min-w-0 flex-1 flex-col gap-4">{children}</div>
    </div>
  );
}
