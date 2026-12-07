import { extractPdfText } from "./pdf-text.js";
export const PDF_LIMITS = {
  bytes: 1024 * 1024,
  pages: 40,
  annotations: 1000,
  files: 3,
};

// Lê texto e estrutura de links. Não renderiza, abre destinos ou executa ações.
export async function inspectPdf(content, filename) {
  const result = {
    filename,
    status: "inspecionado",
    pages: 0,
    links: [],
    largeLinks: [],
    text: "",
    limitations:
      "Texto e links; sem OCR, reputação ou execução de ações.",
  };
  try {
    const bytes =
      content instanceof Uint8Array ? content : new Uint8Array(content);
    if (bytes.byteLength > PDF_LIMITS.bytes)
      throw new Error("limite de 1 MiB por PDF");
    // O parser é carregado apenas quando há PDF; mensagens comuns não pagam esse custo.
    const {
      PDFDocument,
      PDFDict,
      PDFName,
      PDFArray,
      PDFString,
      PDFHexString,
      PDFNumber,
    } = await import("pdf-lib");
    const name = (value) => PDFName.of(value);
    const document = await PDFDocument.load(bytes, {
      ignoreEncryption: false,
      throwOnInvalidObject: true,
      updateMetadata: false,
      parseSpeed: 100,
    });
    if (document.getPageCount() > PDF_LIMITS.pages)
      throw new Error("limite de 40 páginas");
    let count = 0;
    const links = new Set();
    for (const [pageIndex, page] of document.getPages().entries()) {
      result.pages++;
      const box = page.getCropBox();
      if (
        ![box.x, box.y, box.width, box.height].every(Number.isFinite) ||
        box.width <= 0 ||
        box.height <= 0
      )
        throw new Error("dimensões de página inválidas");
      const annotations = page.node.Annots();
      if (!annotations) continue;
      for (let i = 0; i < annotations.size(); i++) {
        if (++count > PDF_LIMITS.annotations)
          throw new Error("limite de 1000 anotações");
        const annotation = annotations.lookup(i, PDFDict);
        if (annotation.lookup(name("Subtype"))?.toString() !== "/Link")
          continue;
        const action = annotation.lookupMaybe(name("A"), PDFDict);
        if (action?.lookup(name("S"))?.toString() !== "/URI") continue;
        const value = action.lookup(name("URI"));
        if (!(value instanceof PDFString || value instanceof PDFHexString))
          continue;
        const uri = value.decodeText().trim();
        let url;
        try {
          url = new URL(uri);
        } catch {
          continue;
        }
        if (!/^https?:$/.test(url.protocol)) continue;
        links.add(url.href);
        const rect = annotation.lookupMaybe(name("Rect"), PDFArray);
        if (!rect || rect.size() !== 4) continue;
        const coordinates = [0, 1, 2, 3].map((n) =>
          rect.lookup(n, PDFNumber).asNumber(),
        );
        if (!coordinates.every(Number.isFinite)) continue;
        const [x1, y1, x2, y2] = coordinates;
        // Mede a interseção com a página visível; coordenadas fora dela não inflam a área.
        const width = Math.max(
          0,
          Math.min(Math.max(x1, x2), box.x + box.width) -
            Math.max(Math.min(x1, x2), box.x),
        );
        const height = Math.max(
          0,
          Math.min(Math.max(y1, y2), box.y + box.height) -
            Math.max(Math.min(y1, y2), box.y),
        );
        const fraction = (width * height) / (box.width * box.height);
        if (fraction >= 0.5)
          result.largeLinks.push({
            page: pageIndex + 1,
            coverage: Math.round(fraction * 100),
            url: url.href,
          });
      }
    }
    result.links = [...links];
    try {
      result.text = await extractPdfText(bytes);
      if (result.text.trim().length < 20) result.textError = "PDF sem texto suficiente; imagens e QR codes não são lidos";
    } catch {
      result.textError = "Não foi possível extrair o texto do PDF";
    }
  } catch (error) {
    result.status = "não analisado";
    result.error = /encrypted/i.test(error.message)
      ? "PDF protegido por senha"
      : /^limite |dimensões/.test(error.message)
        ? error.message
        : "PDF inválido ou estrutura não suportada";
    // Um exame incompleto não é apresentado como ausência de sinais.
    result.links = [];
    result.largeLinks = [];
  }
  return result;
}
