import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-pine-950 px-6 text-center">
      <svg viewBox="0 0 100 100" className="h-16 w-16" aria-hidden>
        <rect width="100" height="100" rx="22" fill="#16342B" />
        <path d="M28 62 L50 26 L72 62" fill="none" stroke="#D4AF37" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="50" cy="70" r="4.5" fill="#FAF8F3" />
      </svg>
      <p className="font-display text-7xl font-semibold text-brass-400">404</p>
      <p className="max-w-sm text-cream/70">Essa página se perdeu pelos jardins da pousada. Vamos voltar para o saguão?</p>
      <Link href="/" className="btn-brass mt-2">Voltar para o Painel</Link>
    </main>
  );
}
