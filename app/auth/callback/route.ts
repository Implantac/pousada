import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

export const dynamic = "force-dynamic";

/**
 * Callback PKCE do Supabase Auth — destino do link de "Esqueci a senha".
 * Troca o `code` de um uso só por uma sessão e segue para `next` (padrão "/").
 * `next` só aceita caminhos relativos raiz ("/..."), nunca URLs absolutas.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const nextParam = url.searchParams.get("next") ?? "/";
  const safeNext = /^\/(?!\/)/.test(nextParam) ? nextParam : "/";
  const fail = (msg: string) =>
    NextResponse.redirect(new URL(`/login?erro=${encodeURIComponent(msg)}`, url.origin));

  if (!code) return fail("Link inválido ou expirado. Faça login ou solicite outro link.");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !key) return fail("Serviço de autenticação indisponível no momento.");

  const response = NextResponse.redirect(new URL(safeNext, url.origin));
  const supabase = createServerClient(supabaseUrl, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return fail("Link inválido ou expirado. Faça login ou solicite outro link.");
  return response;
}
