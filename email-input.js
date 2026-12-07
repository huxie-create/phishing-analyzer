export const MAX_BYTES = 2 * 1024 * 1024;

const mailFields = new Set([
  "from",
  "de",
  "to",
  "cc",
  "bcc",
  "sender",
  "date",
  "message-id",
  "subject",
  "assunto",
  "reply-to",
  "return-path",
  "received",
  "delivered-to",
  "mime-version",
  "content-type",
  "authentication-results",
]);

// Reconhece o bloco inteiro, permitindo campos desconhecidos antes do From.
function isMailHeader(block) {
  let foundField = false;
  let foundMailField = false;
  for (const line of block.split("\n")) {
    if (/^[ \t]/.test(line) && foundField) continue;
    const match = line.match(/^([\x21-\x39\x3b-\x7e]+):/);
    if (!match) return false;
    foundField = true;
    if (mailFields.has(match[1].toLowerCase())) foundMailField = true;
  }
  return foundMailField;
}

export function prepareMessage(input, { mode = "auto" } = {}) {
  if (input instanceof ArrayBuffer || ArrayBuffer.isView(input)) {
    const bytes =
      input instanceof ArrayBuffer
        ? new Uint8Array(input)
        : new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    if (!bytes.length)
      throw new Error("Cole um e-mail ou escolha um arquivo para começar.");
    if (bytes.length > MAX_BYTES) throw new Error("Use um e-mail de até 2 MB.");
    // Os bytes originais permitem ao parser respeitar o charset de cada parte.
    return bytes;
  }
  if (typeof input !== "string" || !input.trim())
    throw new Error("Cole um e-mail ou escolha um arquivo para começar.");
  if (new TextEncoder().encode(input).length > MAX_BYTES)
    throw new Error("Use um e-mail de até 2 MB.");
  const raw = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (mode === "eml") return raw;
  const candidate = raw.replace(/^(?:[ \t]*\n)+/, "");
  const split = candidate.indexOf("\n\n");
  const head = split < 0 ? candidate : candidate.slice(0, split);
  if (isMailHeader(head)) {
    const translated = head
      .replace(/^De:/gim, "From:")
      .replace(/^Assunto:/gim, "Subject:");
    return translated + (split < 0 ? "\n\n" : candidate.slice(split));
  }
  return "Content-Type: text/plain; charset=utf-8\n\n" + raw;
}

// A prévia é editável; a análise do arquivo usa os bytes, não esta prévia.
export function previewEmail(bytes) {
  const headerPreview = new TextDecoder("latin1")
    .decode(bytes)
    .split(/\r?\n\r?\n/, 1)[0]
    .replace(/\r?\n[ \t]+/g, " ");
  const contentType =
    headerPreview.match(/^Content-Type:([^\r\n]*)/im)?.[1] || "";
  const charset =
    contentType.match(/\bcharset\s*=\s*["']?([^\s;"']+)/i)?.[1] || "utf-8";
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}
