export function isPublicShareRoute(pathname, search = "") {
  const params = new URLSearchParams(search);
  return (
    (pathname === "/dashboard/chat" && Boolean(params.get("room"))) ||
    (pathname === "/dashboard/secrets" && Boolean(params.get("secret")))
  );
}
