// O PDF é entregue como bytes; fontes, imagens e links externos não são carregados.
export async function extractPdfText(bytes) {
  if (typeof globalThis.DOMMatrix === "undefined") {
    globalThis.DOMMatrix = (await import("@thednp/dommatrix")).default;
  }
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  let worker;
  let port;
  if (typeof Worker !== "undefined") {
    port = new Worker(new URL("./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs", import.meta.url), { type: "module" });
    worker = new pdfjs.PDFWorker({ port });
  }
  const task = pdfjs.getDocument({
    data: bytes.slice(), worker, verbosity: 0, isEvalSupported: false, useWorkerFetch: false,
    disableFontFace: true, useSystemFonts: false, enableXfa: false, stopAtErrors: true,
    disableAutoFetch: true, disableStream: true,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 40) throw new Error("limite de 40 páginas");
    const pages = [];
    let chars = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const text = content.items.map(item => item.str || "").join(" ");
      chars += text.length;
      if (chars > 200000) throw new Error("limite de 200 mil caracteres no PDF");
      pages.push(text);
      page.cleanup();
    }
    return pages.join("\n");
  } finally {
    await task.destroy();
    worker?.destroy();
    port?.terminate();
  }
}
