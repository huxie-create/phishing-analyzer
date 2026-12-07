import { test } from "node:test";
import assert from "node:assert/strict";
import { analyze, report } from "./analyzer.js";
import { suspicious } from "./samples.js";

const headers =
  "From: contato@empresa.example\nAuthentication-Results: mx.example; spf=pass; dkim=pass; dmarc=pass\n";
const htmlMail = (html) =>
  headers + "Content-Type: text/html; charset=utf-8\n\n" + html;
const alternatives = (plain, html) =>
  headers +
  "MIME-Version: 1.0\nContent-Type: multipart/alternative; boundary=x\n\n--x\nContent-Type: text/plain; charset=utf-8\n\n" +
  plain +
  "\n--x\nContent-Type: text/html; charset=utf-8\n\n" +
  html +
  "\n--x--";

test("HTML com entidades e tags inline mantém os sinais do texto visível", async () => {
  for (const html of [
    "<p>Urgente: informe sua senha.</p>",
    "<p>Urg&#101;nte: informe sua s&#101;nha.</p>",
    "<p>Ur<strong>gen</strong>te: informe sua se<span>nh</span>a.</p>",
  ]) {
    assert.equal((await analyze(htmlMail(html))).score, 4);
  }
});

test("multipart examina texto e HTML sem duplicar a pontuação", async () => {
  for (const [plain, html] of [
    ["Olá.", "<p>Urgente: informe sua senha.</p>"],
    ["Urgente: informe sua senha.", "<p>Olá.</p>"],
    ["Urgente: informe sua senha.", "<p>Urgente: informe sua senha.</p>"],
  ]) {
    const result = await analyze(alternatives(plain, html));
    assert.equal(result.score, 4);
    assert.equal(result.evidence.length, 2);
  }
});

test("multipart divergente registra quais representações foram examinadas", async () => {
  const result = await analyze(
    alternatives("Olá.", "<p>Urgente: informe sua senha.</p>"),
  );
  assert.deepEqual(result.representations, ["texto simples", "HTML"]);
  assert.ok(result.notes.some((note) => note.includes("diferem")));
});

test("ARC e cabeçalhos adicionais não escondem From nem autenticação", async () => {
  for (const prefix of [
    "ARC-Seal: i=1; d=example.com; b=teste\n",
    "List-Unsubscribe: <mailto:sair@empresa.example>\n",
    "Qualquer-Campo-Valido: valor\n",
  ]) {
    const result = await analyze(prefix + suspicious);
    assert.equal(result.score, 10);
    assert.equal(result.sender, "notificacoes@empresa-exemplo.example");
  }
});

test("linhas vazias antes de um e-mail colado não apagam seus cabeçalhos", async () => {
  assert.equal((await analyze("\n\n" + suspicious)).score, 10);
});

test("texto com dois-pontos e cabeçalhos citados no corpo não vira autenticação", async () => {
  const result = await analyze(
    "Aviso: veja abaixo\n\nFrom: atacante@empresa.example\nAuthentication-Results: spf=fail\nOlá.",
  );
  assert.equal(result.sender, "");
  assert.deepEqual(result.auth.spf, []);
  assert.equal(result.score, 0);
});

test("HTML preserva espaços de blocos e ignora script, CSS e comentários", async () => {
  const result = await analyze(
    htmlMail(
      "<script>urgente senha</script><style>.senha{}</style><!-- senha urgente --><p>se</p><p>nha</p>",
    ),
  );
  assert.equal(result.score, 0);
});

test("links HTML têm entidades decodificadas, sem executar ou abrir destinos", async () => {
  const result = await analyze(
    htmlMail(
      '<a href="https://empresa.example/?a=1&amp;b=2">Acessar</a><img src="https://pixel.example/i" onerror="alert(1)"><a href="javascript:alert(1)">X</a>',
    ),
  );
  assert.ok(result.links.includes("https://empresa.example/?a=1&b=2"));
  assert.ok(
    !result.links.some(
      (link) => link.includes("&amp;") || link.startsWith("javascript:"),
    ),
  );
});

test("bytes de EML ISO-8859-1 preservam assunto e nome do anexo", async () => {
  const raw = Buffer.from(
    "From: a@empresa.example\nSubject: Atualização\nContent-Type: text/plain; charset=iso-8859-1\nContent-Transfer-Encoding: 8bit\n\nAnexo: atualização.exe",
    "latin1",
  );
  const result = await analyze(raw, { mode: "eml" });
  assert.equal(result.subject, "Atualização");
  assert.deepEqual(result.mentions, ["atualização.exe"]);
  assert.equal(result.score, 2);
});

test("ArrayBuffer e texto UTF-8 produzem a mesma análise", async () => {
  const result = await analyze(new TextEncoder().encode(suspicious).buffer, {
    mode: "eml",
  });
  assert.equal(result.score, 10);
  assert.equal(result.sender, "notificacoes@empresa-exemplo.example");
});

test("autenticação vazia ou parcial é sinalizada como informação incompleta", async () => {
  for (const value of ["", "mx.example; none", "mx.example; spf=pass"]) {
    const result = await analyze(
      "From: a@empresa.example\nAuthentication-Results: " + value + "\n\nOlá.",
    );
    assert.ok(
      result.missing.some((item) => /autentica|DKIM|DMARC/i.test(item)),
    );
    assert.equal(result.score, 0);
  }
});

test("relatório inclui assunto, anexos, autenticação e versão das regras", async () => {
  const raw =
    headers +
    'Subject: Reunião\nMIME-Version: 1.0\nContent-Type: multipart/mixed; boundary=x\n\n--x\nContent-Type: text/plain\n\nOlá.\n--x\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="documento.pdf"\nContent-Transfer-Encoding: base64\n\ndGVzdGU=\n--x--';
  const text = report(await analyze(raw));
  assert.match(text, /Reunião/);
  assert.match(text, /documento\.pdf/);
  assert.match(text, /spf=pass/i);
  assert.match(text, /Versão das regras/);
});

test("relatório distingue anexos MIME de nomes apenas mencionados", async () => {
  const text = report(await analyze(suspicious));
  assert.match(text, /## Anexos MIME\n\nNenhum/);
  assert.match(text, /## Nomes mencionados no texto/);
  assert.match(text, /atualizacao.*seguranca/);
});
