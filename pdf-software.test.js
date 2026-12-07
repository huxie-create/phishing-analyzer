import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument, PDFName, PDFString, PDFHexString } from "pdf-lib";
import { analyze, report } from "./analyzer.js";
import { inspectPdf, PDF_LIMITS } from "./pdf-reader.js";

async function pdf({
  rect = [20, 20, 500, 780],
  uri = "https://destino.example/login",
  hex = false,
  pages = 1,
  crop,
  internal = false,
} = {}) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([600, 800]);
  const page = doc.getPages()[0];
  page.drawText("Documento de teste sem conteudo ativo.");
  if (crop) page.setCropBox(...crop);
  if (rect) {
    const annotation = doc.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: rect,
      A: internal
        ? { S: "GoTo", D: [page.ref, "Fit"] }
        : {
            S: "URI",
            URI: hex ? PDFHexString.fromText(uri) : PDFString.of(uri),
          },
    });
    page.node.set(
      PDFName.of("Annots"),
      doc.context.obj([doc.context.register(annotation)]),
    );
  }
  return doc.save();
}
function email(files) {
  return Buffer.from(
    "From: contato@empresa.example\r\nSubject: Documento\r\nAuthentication-Results: mx.example; spf=pass; dkim=pass; dmarc=pass\r\nMIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary=x\r\n\r\n--x\r\nContent-Type: text/plain; charset=utf-8\r\n\r\nSegue o documento combinado.\r\n" +
      files
        .map(
          (bytes, i) =>
            `--x\r\nContent-Type: application/pdf\r\nContent-Disposition: attachment; filename="documento-${i}.pdf"\r\nContent-Transfer-Encoding: base64\r\n\r\n${Buffer.from(bytes).toString("base64")}\r\n`,
        )
        .join("") +
      "--x--",
  );
}
test("PDF comum sem link e PDF com link pequeno não aumentam a pontuação", async () => {
  for (const options of [{ rect: null }, { rect: [20, 20, 180, 45] }]) {
    const r = await analyze(email([await pdf(options)]));
    assert.equal(r.score, 0);
    assert.equal(r.classification, "BAIXO RISCO");
    assert.equal(r.pdfChecks[0].status, "inspecionado");
  }
});
test("área clicável grande é detectada inclusive com URI hexadecimal e objetos comprimidos", async () => {
  for (const hex of [false, true]) {
    const r = await analyze(email([await pdf({ hex })]));
    assert.equal(r.score, 4);
    assert.equal(r.pdfChecks[0].largeLinks.length, 1);
    assert.ok(r.links.includes("https://destino.example/login"));
    assert.match(report(r), /Inspeção estrutural de PDF/);
    assert.match(report(r), /hxxps:\/\/destino/);
  }
});
test("PDF com navegação interna não é confundido com link externo", async () => {
  const r = await analyze(email([await pdf({ internal: true })]));
  assert.equal(r.score, 0);
  assert.deepEqual(r.pdfChecks[0].links, []);
});
test("retângulo externo à área visível não infla o tamanho do link", async () => {
  const r = await inspectPdf(
    await pdf({ rect: [-1000, -1000, 50, 50], crop: [0, 0, 600, 800] }),
    "recorte.pdf",
  );
  assert.equal(r.status, "inspecionado");
  assert.equal(r.largeLinks.length, 0);
});
test("PDF inválido torna resultado de poucos sinais inconclusivo", async () => {
  const r = await analyze(email([Buffer.from("arquivo invalido")]));
  assert.equal(r.score, 0);
  assert.equal(r.classification, "INCONCLUSIVO");
  assert.ok(r.missing.some((value) => value.includes("PDF inválido")));
});
test("limites de bytes, páginas e número de PDFs são explícitos", async () => {
  assert.match(
    (await inspectPdf(new Uint8Array(PDF_LIMITS.bytes + 1), "grande.pdf"))
      .error,
    /1 MiB/,
  );
  assert.match(
    (await inspectPdf(await pdf({ pages: 41 }), "longo.pdf")).error,
    /40 páginas/,
  );
  const blank = await pdf({ rect: null });
  const r = await analyze(email([blank, blank, blank, blank]));
  assert.equal(r.classification, "INCONCLUSIVO");
  assert.match(r.pdfChecks[3].error, /3 PDFs/);
});
const updateEmail = (sender, html) =>
  `From: updates@${sender}\nAuthentication-Results: mx.example; spf=pass; dkim=pass; dmarc=pass\nContent-Type: text/html; charset=utf-8\n\n${html}`;
test("atualização sob pressão com destino externo recebe alerta sem depender da marca", async () => {
  const r = await analyze(
    updateEmail(
      "aviso.example",
      '<p>Urgent: please install the application update.</p><a href="https://downloads.other.example/setup">Download</a>',
    ),
  );
  assert.equal(r.score, 4);
  assert.ok(r.evidence.some((e) => e.title.includes("Atualização")));
});
test("atualização legítima para subdomínio próprio e imagem CDN não recebe o novo alerta", async () => {
  const r = await analyze(
    updateEmail(
      "news.vendor.co.uk",
      '<p>Urgent: please install the application update.</p><a href="https://downloads.vendor.co.uk/latest">Download</a><img src="https://cdn.external.example/banner.png">',
    ),
  );
  assert.equal(r.score, 2);
  assert.ok(!r.evidence.some((e) => e.title.includes("Atualização")));
});
test("domínio que apenas contém o nome do remetente não é considerado da mesma organização", async () => {
  const r = await analyze(
    updateEmail(
      "vendor.example",
      '<p>Urgent: install the software update.</p><a href="https://vendor.example.coleta.example/setup">Download</a>',
    ),
  );
  assert.equal(r.score, 4);
});
test("link externo sem pressão ou sem pedido de executar software não aciona a combinação", async () => {
  for (const body of [
    "Please install the application update.",
    "Urgent: veja o horário da reunião.",
  ]) {
    const r = await analyze(
      updateEmail(
        "vendor.example",
        `${body}<a href="https://external.example">Saiba mais</a>`,
      ),
    );
    assert.ok(!r.evidence.some((e) => e.title.includes("Atualização")));
  }
});
