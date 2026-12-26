const AUTH_ROUTES = ["/login", "/forgot-password"] as const;

const PROTECTED_ROUTES = [
  "/character",
  "/dashboard",
  "/areas",
  "/vaultera",
  "/doit",
  "/wealthera",
  "/health",
  "/goals",
  "/achievements",
  "/journal",
  "/wishlist",
  "/archive",
  "/skills",
  "/settings",
  "/reset-password",
] as const;

function matchesRoute(pathname: string, route: string) {
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function isAuthRoute(pathname: string) {
  return AUTH_ROUTES.some((route) => matchesRoute(pathname, route));
}

export function isProtectedRoute(pathname: string) {
  return PROTECTED_ROUTES.some((route) => matchesRoute(pathname, route));
}

export function redirectPath(pathname: string, isAuthenticated: boolean) {
  if (!isAuthenticated && isProtectedRoute(pathname)) return "/login";
  if (isAuthenticated && isAuthRoute(pathname)) return "/dashboard";
  return null;
}
