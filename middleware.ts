import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const secretKey = new TextEncoder().encode(process.env.JWT_SECRET || "askit-secret");

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("askit_session")?.value;

  let role: string | null = null;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, secretKey);
      role = payload.role as string;
    } catch (err) {
      console.log("❌ Middleware jwtVerify échoué :", err);
      role = null;
    }
  } else {
    console.log("❌ Middleware : aucun cookie askit_session trouvé");
  }

  // Redirection depuis la racine "/"
  if (pathname === "/") {
    if (!role) return NextResponse.redirect(new URL("/login", request.url));
    return NextResponse.redirect(new URL(role === "ELEVE" ? "/eleve" : "/admin", request.url));
  }

  // Protection de l'espace Admin / Prof
  if (pathname.startsWith("/admin")) {
    if (!role) return NextResponse.redirect(new URL("/login", request.url));
    if (role === "ELEVE") return NextResponse.redirect(new URL("/eleve", request.url));
  }

  // Protection de l'espace Élève
  if (pathname.startsWith("/eleve")) {
    if (!role) return NextResponse.redirect(new URL("/login", request.url));
    if (role !== "ELEVE") return NextResponse.redirect(new URL("/admin", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/admin/:path*", "/eleve/:path*"],
};
