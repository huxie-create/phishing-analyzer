import { test } from "node:test";
import assert from "node:assert/strict";
import { analyze } from "./analyzer.js";
import { readHtml } from "./html-reader.js";
import { synthetic } from "./evaluation/synthetic.js";

for (const item of synthetic)
  test(`${item.id}: ${item.name}`, async () => {
    const result = await analyze(Buffer.from(item.raw), { mode: "eml" });
    if (item.expected === "review")
      assert.ok(result.score >= 3, `Esperada revisão; recebeu ${result.score}`);
    else
      assert.ok(result.score < 3, `Falso alarme no controle: ${result.score}`);
  });
test("campo de senha no HTML merece revisão mesmo sem palavras de alerta", async () => {
  const r = await analyze(
    'From: a@empresa.example\nContent-Type: text/html\n\n<form><input type="password" name="access"></form>',
  );
  assert.equal(r.score, 4);
  assert.match(r.evidence[0].detail, /campo de senha/);
});
test("comparação de URL usa host e não alerta só por texto genérico ou caminho diferente", () => {
  const r = readHtml(
    '<a href="https://portal.example/b">https://portal.example/a</a><a href="https://tracking.example/c">Ler notícia</a><a href="https://other.example/x">https://portal.example/login</a>',
  );
  assert.deepEqual(r.mismatches, ["portal.example → other.example"]);
});
test("normalização trata caracteres de largura cheia sem confundir substrings", async () => {
  assert.equal(
    (await analyze("Ｕｒｇｅｎｔｅ: informe sua ｓｅｎｈａ.")).score,
    4,
  );
  assert.equal(
    (await analyze("Relatório urgenteiro sobre desenho e credenciaisteste."))
      .score,
    0,
  );
});
test("pontuação limitada a dez explica a soma e mantém inventário do anexo", async () => {
  const r = await analyze(
    'From: a@empresa.example\nReply-To: b@outra.example\nAuthentication-Results: mx.example; spf=fail\nContent-Type: text/html\n\nUrgente: enter your seed phrase.<a href="https://coleta.example">https://portal.example</a><p>Anexo: documento.exe</p>',
  );
  assert.equal(r.rawScore, 14);
  assert.equal(r.score, 10);
  assert.ok(r.notes.some((n) => n.includes("14")));
});
