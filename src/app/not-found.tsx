import Link from "next/link";
import { BrandLogo } from "@/components/ui/brand-logo";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-app)]">
      <header className="px-6 py-5 sm:px-10">
        <Link href="/">
          <BrandLogo />
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-5 pb-14">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 text-center shadow-xs">
          <h1 className="text-lg font-bold text-[var(--text-primary)]">
            Página não encontrada
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            O endereço acessado não existe ou foi removido.
          </p>
          <div className="mt-6">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
            >
              Ir para o início
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
