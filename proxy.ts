import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response; // sem env configurada: deixa a UI reagir

  const path = request.nextUrl.pathname;

  // Health check público para monitoramento/deploy — não expõe dados sensíveis
  if (path === "/api/health") return response;

  // Pré-check-in público (link mágico por reserva) — a própria página/API valida o token
  if (path.startsWith("/pre-checkin") || path.startsWith("/api/pre-checkin")) return response;

  // Reserva pública (site) + iCal de ocupação + checkout Pix — sem dados pessoais expostos
  if (path.startsWith("/reservar") || path.startsWith("/api/reservar") || path.startsWith("/api/ical") || path.startsWith("/api/pix")) return response;

  // Visão pública da camareira (celular próprio) — protegida por PIN compartilhado; sem dados de hóspedes
  if (path.startsWith("/limpeza")) return response;

  // NPS público pós-estadia (token da reserva) — sem login, sem dados de terceiros
  if (path.startsWith("/nps") || path.startsWith("/api/nps")) return response;

  // Assets PWA são públicos (não contêm dados); o app em si continua protegido pelo login.
  if (path === "/manifest.webmanifest" || path === "/sw.js") return response;

  // Política de Privacidade (LGPD) — texto público, sem dados de hóspedes
  if (path === "/privacidade") return response;

  // SEO: robots e sitemap precisam ser públicos (senão o proxy manda 307 para /login e o Google desiste)
  if (path === "/robots.txt" || path === "/sitemap.xml") return response;

  // Recuperação de senha: callback PKCE + página de nova senha precisam ser públicos.
  if (path.startsWith("/auth/callback") || path.startsWith("/redefinir-senha")) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isLogin = path.startsWith("/login");
  if (!user && !isLogin) {
    const redirect = NextResponse.redirect(new URL("/login", request.url));
    redirect.headers.set("X-Robots-Tag", "noindex");
    return redirect;
  }
  if (user && isLogin) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|favicon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
