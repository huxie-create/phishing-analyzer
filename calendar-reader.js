// Convites são texto: lê campos úteis, sem adicionar eventos ou abrir os destinos.
export function inspectCalendar(content, filename) {
  try {
    const bytes = content instanceof Uint8Array ? content : new Uint8Array(content);
    if (bytes.length > 262144) throw new Error("limite de 256 KiB por convite");
    const raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/\r?\n[ \t]/g, "");
    if (!/^BEGIN:VCALENDAR\s*$/m.test(raw)) throw new Error("calendário inválido");
    const text = raw.split(/\r?\n/).filter(line => /^(SUMMARY|DESCRIPTION|LOCATION|URL)(?:;[^:]*)?:/i.test(line))
      .map(line => line.slice(line.indexOf(":") + 1).replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1")).join("\n");
    return { filename, status: "inspecionado", text, links: text.match(/https?:\/\/[^\s<>"']+/gi) || [] };
  } catch (error) {
    return { filename, status: "não analisado", text: "", links: [], error: error.message };
  }
}
