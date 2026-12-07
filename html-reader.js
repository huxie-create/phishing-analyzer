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
        for (const field of ["href", "src"]) {
          const url = attributes[field]?.trim();
          if (url && /^https?:\/\//i.test(url)) links.push(url);
        }
      },
      ontext(text) {
        checkLimit();
        if (!ignoredDepth) chunks.push(text);
      },
      onclosetag(name) {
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
  };
}
