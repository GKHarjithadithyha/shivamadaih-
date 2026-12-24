/** A PostgREST `or` filter matching any column that contains the text, taken literally. */
export function containsAny(columns: readonly string[], text: string): string {
  const literal = text.replace(/[\\%_*]/g, (char) => (char === "*" ? "_" : `\\${char}`));
  const quoted = `"%${literal.replace(/[\\"]/g, "\\$&")}%"`;
  return columns.map((column) => `${column}.ilike.${quoted}`).join(",");
}
