export { default } from "next-auth/middleware";

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/holdings/:path*",
    "/rebalance/:path*",
    "/profile/:path*",
    "/recommendations/:path*",
    "/news/:path*",
    "/settings/:path*",
    "/api/recommend/:path*",
    "/api/profile/interview/:path*",
    "/api/catalog/:path*",
  ],
};
