export function csvCell(value: string | null) {
  const text = value ?? "";
  const prefix = /^(?:\s*[=+@\-＝＋－＠]|[\t\r\n])/.test(text) ? "'" : "";
  return '"' + prefix + text.replaceAll('"', '""') + '"';
}
