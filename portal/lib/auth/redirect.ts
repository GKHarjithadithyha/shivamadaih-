/** Only paths inside the admin panel are accepted, so sign-in cannot redirect elsewhere. */
export function safeAdminPath(value: unknown): string {
  if (typeof value !== "string" || !/^\/admin\/[\w\-/]*(\?[\w\-=&%.]*)?$/.test(value)) {
    return "/admin/dashboard";
  }
  return value.includes("//") ? "/admin/dashboard" : value;
}
