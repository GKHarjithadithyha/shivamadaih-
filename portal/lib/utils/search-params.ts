type Params = Record<string, string | string[] | undefined>;

export function textParam(params: Params, key: string): string {
  const value = params[key];
  return typeof value === "string" ? value.trim().slice(0, 100) : "";
}

export function pageParam(params: Params): number {
  const page = Number(textParam(params, "page"));
  return Number.isInteger(page) && page > 0 && page < 100_000 ? page : 1;
}
