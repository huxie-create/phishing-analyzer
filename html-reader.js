import { Parser } from "htmlparser2";

const blockTags = new Set([
  "p",
  "div",
  "br",
  "hr",
  "li",
  "ul",
  "ol",
  "table",
  "tr",
  "td",
  "th",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "section",
  "article",
  "address",
  "pre",
  "blockquote",
  "dl",
  "dt",
  "dd",
  "header",
  "footer",
  "nav",
  "main",
  "form",
  "figure",
  "figcaption",
]);
const ignoredTags = new Set(["script", "style", "head", "template"]);

// Lê HTML como dados. Não cria DOM, executa scripts nem carrega imagens.
export function readHtml(html = "") {
  const chunks = [];
  const links = [];
  const navigationLinks = [];
  const mismatches = [];
  const anchors = [];
  const unsupportedLinks = [];
  let anchor = null;
  let passwordFields = 0;
  let images = 0;
  let ignoredDepth = 0;
  let depth = 0;
  let tokens = 0;
  function checkLimit() {
    if (++tokens > 100000 || depth > 512)
      throw new Error(
        "O HTML é complexo demais para esta análise. Use uma mensagem menor.",
      );
  }
  const parser = new Parser(
    {
      onopentag(name, attributes) {
        depth++;
        checkLimit();
        if (ignoredDepth || ignoredTags.has(name)) {
          ignoredDepth++;
          return;
        }
        if (blockTags.has(name)) chunks.push("\n");
        if (name === "img") {
          images++;
          if (anchor) anchor.images++;
        }
        if (name === "a") {
          anchor = { href: attributes.href || "", text: "", images: 0 };
          if (/^(?:data|javascript|file|vbscript):/i.test(anchor.href.trim()))
            unsupportedLinks.push(anchor.href.trim().split(':')[0].toLowerCase());
          if (/^https?:\/\//i.test(anchor.href.trim()))
            navigationLinks.push(anchor.href.trim());
        }
        if (name === "input" && attributes.type?.toLowerCase() === "password")
          passwordFields++;
        for (const field of ["href", "src"]) {
          const url = attributes[field]?.trim();
          if (url && /^https?:\/\//i.test(url)) links.push(url);
        }
      },
      ontext(text) {
        checkLimit();
        if (!ignoredDepth) chunks.push(text);
        if (!ignoredDepth && anchor) anchor.text += text;
      },
      onclosetag(name) {
        if (name === "a" && anchor) {
          anchors.push({href:anchor.href.trim(),text:anchor.text.trim(),images:anchor.images});
          const shown = anchor.text.trim();
          if (
            /^(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/:?#][^\s<>]*)?$/i.test(shown) &&
            /^https?:\/\//i.test(anchor.href)
          ) {
            try {
              const visibleHost = new URL(/^https?:/i.test(shown) ? shown : `https://${shown}`).hostname.replace(/^www\./, "");
              const destinationHost = new URL(anchor.href).hostname.replace(
                /^www\./,
                "",
              );
              if (visibleHost !== destinationHost)
                mismatches.push(`${visibleHost} → ${destinationHost}`);
            } catch {
              /* Texto que não é uma URL válida não entra na comparação. */
            }
          }
          anchor = null;
        }
        if (ignoredDepth) ignoredDepth--;
        else if (blockTags.has(name)) chunks.push("\n");
        depth = Math.max(0, depth - 1);
      },
    },
    { decodeEntities: true },
  );
  parser.end(html);
  return {
    text: chunks
      .join("")
      .replace(/\u00a0/g, " ")
      .replace(/[ \t\f\v]+/g, " ")
      .replace(/ *\n */g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
    links: [...new Set(links)],
    navigationLinks: [...new Set(navigationLinks)],
    mismatches: [...new Set(mismatches)],
    anchors,
    unsupportedLinks: [...new Set(unsupportedLinks)],
    passwordFields,
    images,
  };
}
