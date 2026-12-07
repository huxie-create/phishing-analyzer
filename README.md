# Phishing Analyzer

Aplicação educacional para explorar sinais de phishing em e-mails. Cole uma mensagem ou escolha um arquivo `.txt` ou `.eml` e veja a pontuação, os dados extraídos e a explicação de cada alerta.

**Esta aplicação faz triagem e não certifica que um e-mail é seguro.** Na versão 3, a interface distingue sinais de risco, ausência de sinais e análise incompleta. Zero pontos não recebe aprovação visual de segurança. Autenticação e identidade continuam não verificadas, mesmo quando o arquivo declara `pass`.

**[Abrir demonstração na Vercel](https://phishing-analyzer-alpha.vercel.app)** · **[Código no GitHub](https://github.com/huxie-create/phishing-analyzer)**

Projeto desenvolvido por Hugo Henrique Da Silva Silvério durante estudos de cibersegurança, com assistência de IA na implementação e revisão. A primeira versão foi construída em Python; esta interface web adapta as regras para JavaScript e executa a análise no navegador.

## Como usar

1. Clique em **Exemplo suspeito** ou **Exemplo comum** para testar.
2. Clique em **Analisar mensagem**.
3. Abra os alertas para entender as evidências.
4. Use **Baixar relatório .md** para guardar o resultado.

Também é possível colar uma mensagem ou carregar `.eml`/`.txt` de até 2 MB. Somente o conteúdo fornecido é analisado: colar apenas o corpo não inclui os cabeçalhos ausentes.

Arquivos `.eml` são analisados pelos bytes originais, respeitando o charset declarado. Ao editar a prévia, a análise passa a usar o texto editado. As partes de texto simples e HTML são examinadas juntas; uma diferença entre elas é informada, sem duplicar os pontos.

## Rodar localmente

Requisitos: Node.js 22.13+ ou 24+ e npm. Não precisa de banco de dados, conta ou chave de API.

```sh
npm ci
npm run dev
```

Abra o endereço mostrado no terminal. Para verificar e gerar a versão publicável:

```sh
npm test
npm run build
npm run preview
```

## Regras da análise

Cada categoria soma pontos uma única vez. As regras continuam didáticas e a soma exibida é limitada a 10; quando a soma bruta excede 10, o relatório explica o limite:

| Categoria | O que procura | Pontos |
| --- | --- | --- |
| Contato por imagem | Alerta de acesso combinado com botão/imagem que abre e-mail para outra organização, inclusive CC/BCC | 4 |
| Pesquisa premiada | Prêmio, escassez e botão de pesquisa externo; cobertura limitada de francês/português/inglês | 2 |
| Empréstimo e dados | Solicitação de identificador pessoal e renda por e-mail, inclusive em texto extraído de PDF | 4 |
| Cotação fora da área | Pedido de procurar produto fora da área do destinatário com Reply-To em outra organização | 2, além da divergência de resposta |
| Patrimônio de terceiro | Convite para ajudar terceiro confidencial a movimentar fundos milionários e pedido de resposta | 4 |
| Domínios divergentes | Diferença entre From e Reply-To | 2 |
| Urgência | Pressão em português/inglês, prazos e ameaça de bloqueio | 2 |
| Credenciais | Pedidos de senha, confirmação de acesso ou código MFA; citações educativas delimitadas e orientações negativas são desconsideradas | 2 |
| Pedido de segredo | Envio de senha/código de autenticação, frase de recuperação ou campo de senha no HTML; substitui os 2 da categoria de credenciais | 4 |
| URL divergente | URL escrita no link e destino com hosts diferentes | 2 |
| Autenticação declarada | spf=fail, dkim=fail ou dmarc=fail; ausência de assinatura não soma | 2 |
| Arquivos | Extensões executáveis, compactados, HTML, SVG, imagens de disco e atalhos em anexos ou menções Anexo: | 2 |
| Atualização externa | Pedido de software com destino externo e identidade divergente, host disfarçado ou varredura de segurança | 2 |
| PDF como isca visual | Menos de 60 caracteres extraíveis e link cobrindo pelo menos 50% da página para outra organização | 4 |
| Pagamento e investimento | Mudança de conta/PIX; taxa de entrega ou rendimento percentual com destino externo; herança/prêmio com transferência | 4 por categoria |
| Acesso externo | Confirmação de acesso com destino externo sem urgência, ou pedido sem remetente válido | 2 por categoria |
| Outros pedidos | Resgate de pontos com destino externo; alerta de acesso direcionando resposta a outra organização | 2 por categoria |
| Cartões-presente | Pedido de compra combinado ao envio dos códigos de resgate | 4 |
| Consentimento de aplicativo | Leitura ampla e acesso persistente à caixa postal para abrir documento/fatura/arquivo; permissões ou destino externo sozinhos geram nota sem pontos | 4 |
| Extorsão | Ameaça de exposição de material privado acompanhada de cobrança | 4 |
| Alerta de acesso externo | Relato de acesso, remoção de segundo fator ou cancelamento de transferência com link para outra organização | 2 |
| Aprovação de MFA | Pedido para aprovar autenticação que o destinatário não iniciou | 4 |
| Sincronização bancária | Token/banco, ameaça de bloqueio e atualização com destino externo | 4 |
| Mistura de alfabetos | Três ou mais palavras com mistura de letras latinas e gregas/cirílicas, acompanhadas de navegação externa | 2 |
| Varredura externa | Pedido de varredura do dispositivo, contexto de segurança e navegação externa | 4 |
| Suporte sem proteção | Pedido de desativar antivírus/firewall durante suporte ou instalação | 4 |
| Fundos ocultos | Transferência para conta pessoal combinada com ocultação de rastros ou falta de beneficiário | 4 |
| Carteira encontrada | Saldo em criptomoeda, acesso fornecido e convite para sacar fundos encontrados | 4 |
| Resgate com carteira | Airdrop/distribuição gratuita, pedido de resgate, conexão de carteira e navegação externa | 4 |
| Recrutamento e identidade | Envio de documento e selfie em contexto de vaga ou entrevista | 4 |
| Transferência sigilosa | Pedido monetário, segredo e orientação para não telefonar/contatar | 4 |
| Macros | Documento ou planilha com instrução para habilitar macros/conteúdo ativo | 4 |
| Processo e PIX | Encerramento condicionado a pagamento direto e comprovante em resposta | 4 |

Na versão 2.1, a cobrança de entrega exige pedido de pagamento ou taxa pendente; recibos e avisos de rastreamento sozinhos não acionam a regra. Pedidos de recuperação também reconhecem frases de 12/24 palavras e mnemônicas. As evidências são pedidos encontrados no texto, não uma confirmação de identidade, invasão ou fraude.

Na versão 2.2, pedidos de envio de códigos/senhas ganham peso próprio; a recuperação inclui “keystore phrase”. Os avisos de transação e segundo fator, prêmios numéricos e mistura de alfabetos têm regras adicionais. Permissões de caixa postal isoladas geram uma nota de atenção sem pontuar: nem toda integração é fraude. Alegações de autorização no texto não anulam outros sinais. Um pedido malicioso sem evidência adicional ainda pode passar; essas regras não verificam a autorização real.

Na versão 2.3, a análise combina ação, objeto e contexto em `request-signals.js`, incluindo verificação indireta de segredo e alteração de conta em espanhol. Consentimento amplo com link externo deixou de ser suficiente para pontuar: a finalidade declarada precisa ser incompatível com o acesso, como abrir um documento exigindo leitura persistente de toda a caixa postal. Não há exceção baseada em “aprovado pela TI”. Migrações legítimas deixam de receber esse alerta, mas pedidos maliciosos sem incompatibilidade explícita também podem passar. A nota de permissão sensível permanece.

Na versão 2.4, citar rendimento percentual deixou de bastar para ativar oferta de investimento: é necessário convite para agir. Pedidos de software respeitam negação. Instruções de varredura explicitamente local são examinadas separadamente de pedidos online; um link dentro da própria instrução ainda merece revisão. Foram incluídos conexão de carteira para resgate, mais formas de ameaça/cobrança, troca de beneficiário no pagamento e envio de fotos dos números de resgate de vouchers. As combinações permanecem heurísticas e podem gerar erros.

Na versão 2.5, a inscrição precisa ter investimento/rendimento como finalidade; inscrever-se em webinar sobre o assunto não basta. Divulgação de aula com cobrança não é tratada como ameaça de exposição de material privado. Pedidos de atualização cadastral, transferência sigilosa sem confirmação, habilitação de macros e encerramento de processo condicionado a PIX recebem sinais adicionais. O texto de PDFs participa das mesmas regras. Essas combinações pedem revisão, sem comprovar fraude ou execução de malware.

Classificação interna preservada por compatibilidade: 0–2 pontos = baixo; 3–5 = médio; 6–10 = alto. A pontuação é uma regra didática, **não uma probabilidade de phishing**. Desde a versão 3, a interface e o relatório mostram **SEM SINAIS SUFICIENTES**, **PRECISA DE REVISÃO** ou **SINAIS FORTES DE RISCO**. Se houver falta de cobertura e menos de 3 pontos, mostram **ANÁLISE INCOMPLETA**. Nenhum desses resultados verifica segurança.

Se PDF/ICS não puder ser lido, o PDF tiver menos de 20 caracteres extraíveis ou a mensagem tiver imagens com menos de 140 caracteres úteis no corpo, o resultado com menos de 3 pontos é **INCONCLUSIVO**. Isso também pode acontecer com mensagens legítimas: é falta de cobertura, não evidência de fraude.

Links são extraídos para inspeção; sua simples presença não soma pontos. A comparação aceita URL exibida com ou sem esquema HTTP(S). Um link “Ler notícia” para um rastreador não aciona essa regra. Anexos MIME e nomes apenas mencionados no texto são apresentados separadamente.

## Privacidade e limites

- O código da aplicação processa a mensagem em memória no navegador, sem enviar seu conteúdo a APIs, gravar histórico ou usar armazenamento local.
- Os links extraídos não são abertos. HTML de e-mail não é renderizado e anexos não são executados.
- O HTML é lido por um parser que decodifica entidades e preserva texto entre tags inline. Scripts, estilos e comentários não entram no texto analisado. A extração não reproduz a aparência definida por CSS.
- A análise roda em um Web Worker, com cancelamento e limite de 8 segundos. HTML/MIME excessivos geram erro; limites de PDF deixam aquele arquivo como não analisado. A biblioteca de PDF é carregada somente quando necessária, a partir da própria hospedagem, sem enviar o e-mail.
- A aplicação **não valida SPF, DKIM ou DMARC**: interpreta valores declarados no arquivo. Eles podem ser forjados; `dkim=none` significa ausência de assinatura, não uma assinatura inválida.
- Não há consulta de reputação, DNS, antivírus ou investigação de infraestrutura.
- Baixo risco não garante segurança. Ausência de cabeçalhos é sinalizada como análise parcial.
- As regras avaliam alguns contextos em português, inglês e espanhol, mas ainda geram falsos positivos e negativos. Não compreendem linguagem como um analista humano.
- A normalização cobre entidades HTML, alguns caracteres invisíveis, acentos e largura cheia. Não cobre todo idioma, homóglifo, CSS, imagem ou QR code. URLs exibidas diferentes também podem ser redirecionamentos legítimos.
- PDFs recebem extração de texto pelo PDF.js e inspeção de links pelo pdf-lib, com até 1 MiB por arquivo, 40 páginas, 200 mil caracteres, 1000 anotações e 3 PDFs por e-mail. Não há OCR, leitura de imagens, execução de JavaScript ou antivírus. Convites ICS UTF-8 têm campos SUMMARY, DESCRIPTION, LOCATION e URL lidos, até 256 KiB por arquivo. Outros tipos de anexo continuam sem exame interno.
- Um folheto legítimo pode ter grande área clicável. Uma atualização legítima pode usar hospedagem ou rastreamento de terceiros. As regras novas também podem gerar falsos positivos: geram revisão, não uma afirmação de fraude.
- A comparação de domínios usa a Public Suffix List, incluindo sufixos privados. Não valida a identidade real do remetente nem a propriedade dos destinos.
- A extensão `.zip` sozinha não prova malware. Esta ferramenta não substitui investigação profissional.

## Estrutura

```text
app.jsx                Interface React
style.css              Aparência e layout responsivo
analyzer.js            Leitura MIME e combinação das evidências
report.js              Relatório Markdown
email-input.js         Entrada de texto, cabeçalhos e bytes de EML
html-reader.js         Extração de texto e URLs do HTML
content-signals.js     Expressões e normalização dos termos
intent-signals.js      Pedidos sensíveis, cobrança, permissões e ameaças
request-signals.js     Combinações de ação, objeto e contexto da solicitação
software-signals.js    Pedidos de software e domínios dos destinos
linked-actions.js      Relação entre instruções, links e destinos
financial-context.js   Propostas financeiras e verificação coercitiva
assessment.js          Orientação de triagem e limites da análise
pdf-reader.js          Links e áreas clicáveis dos PDFs
pdf-text.js            Extração de texto do PDF em worker
calendar-reader.js     Campos textuais dos convites ICS
analysis-worker.js     Execução da análise fora da interface
worker-client.js       Cancelamento e limite de tempo
samples.js             Duas mensagens fictícias
*.test.js              Testes de regras, regressões e robustez
evaluation/            Corpus sintético, fontes reais e avaliação reproduzível
python/                Versão inicial em Python e Tkinter
index.html             Entrada da página
package.json           Comandos e dependências
```

Os comentários no código resumem cada função. Os testes automatizados cobrem regras, MIME/HTML, relatório, cancelamento, entradas malformadas e regressões de contexto, PDFs e calendários. A versão Python mantém seus 7 testes.

O relatório inclui assunto, remetente, Reply-To, autenticação declarada, URLs, anexos MIME, nomes citados no corpo, informações ausentes e versão das regras. Links ficam desarmados no Markdown exportado.

## Avaliações e limitações

A versão 3 amplia a avaliação para 100 inéditos, incluindo controles legítimos reais. O histórico de vinte mensagens por rodada é mantido abaixo. Inconclusivos continuam separados de acertos e de detecções.

### Rodada nova da versão 3.3 — 07/12/2026

Os seis ataques que passaram na rodada anterior agora são encaminhados à revisão: BR01, BR02, BR05, BR06, BR07 e BR09. A newsletter BL06 deixa de gerar falso alarme. As regras consideram links `mailto:` em imagens, pesquisa premiada com pressão, coleta de documento/renda em PDF, cotação fora da área e movimentação de patrimônio de terceiro. A regra de prêmio deixou de interpretar **“you won't”** como **“you won”** e passou a exigir valor e resgate próximos. Nenhum remetente foi colocado em lista de confiança.

**172 testes de implementação passaram.** Nos **300 e-mails conhecidos**, houve 163 ataques sinalizados, 127 legítimos sem alerta e 10 inconclusivos: 290 expectativas atendidas, sem falsos positivos/negativos conclusivos. Esses dados participaram do desenvolvimento e não medem generalização.

O motor foi congelado em `b554b47` antes de selecionar e pontuar **20 mensagens reais inéditas**. Os mesmos arquivos foram comparados com a versão 3.2:

| Grupo | Versão 3.2 | Versão 3.3 |
| --- | --- | --- |
| 10 ataques reais | 3 sinalizados, 7 não sinalizados | 3 sinalizados, 7 não sinalizados |
| 10 legítimos reais | 10 sem alerta, nenhum falso alarme | 10 sem alerta, nenhum falso alarme |

**13/20 acertos; detecção de ataques de apenas 30%. Não houve ganho demonstrado neste lote.** Os sete ataques não sinalizados foram CR01–CR06 e CR10: entrega, fatura de telefonia, sincronização bancária, staking, duas propostas de doação/herança e prêmio de computador. Não houve inconclusivos nem erro de execução nesta seleção. Zero falso alarme em dez controles não demonstra ausência desse problema em produção.

**Uso público: demonstração educacional de portfólio, sem confiabilidade para decidir se um e-mail é seguro.** A avaliação reprova o mínimo de detecção de 90% e não atende à amostra mínima de 20 ataques reais e 50 legítimos reais. Ausência de sinais não autoriza abrir links/anexos, pagar ou fornecer dados. As imagens não são interpretadas, os destinos não são visitados e a identidade não é validada.

Os ataques vêm do [Phishing Pot](https://github.com/rf-peixoto/phishing_pot), por commit fixo, e os controles do [corpus SpamAssassin](https://spamassassin.apache.org/old/publiccorpus/readme.html). Foram revisados candidatos 427–480 sem pontuação; publicidade ambígua, arquivos acima de 2 MiB e cópias próximas foram excluídos. Arquivos inéditos não garantem famílias inéditas. Seleção manual, histórica, pequena e não cega; rótulos não equivalem a perícia independente. Regras, amostras, limiar e rótulos permaneceram congelados após a avaliação.

Evidências: [protocolo e fontes](evaluation/holdout-v33/protocolo.json), [comparação por mensagem](evaluation/holdout-v33/comparacao-20.json), [regressão dos 300 conhecidos](evaluation/holdout-v33/regressao-300.json). Os corpos reais não são republicados no repositório. Toda análise permanece local ao navegador, sem IA remota ou envio do e-mail a serviços externos.

Para reproduzir nesta versão:

```sh
npm ci
npm test
node evaluation/holdout-v33/run.mjs --download
npm run test:reliability
```

O último comando retorna código 1 pela reprovação dos critérios de eficácia, não por erro de execução. Para reproduzir rodadas históricas, use o commit do motor indicado em cada protocolo.

Nota de reprodução: após a pontuação, foi corrigido somente um metadado de versão no lockfile, alterado por engano ao atualizar a versão do projeto. `dom-serializer` instalado, URL e integridade sempre corresponderam a 3.2.0. A [correção auditada](evaluation/holdout-v33/correcao-metadado-lockfile.json) preserva o hash original e o corrigido; o comando verifica essa diferença exata. Código do motor, dependências executadas, protocolo e resultados foram preservados.

As sete correções e os vinte inéditos foram conferidos na interface publicada, pelo seletor de arquivos e botão de análise. As [27 pontuações e rótulos observados](evaluation/holdout-v33/resultados-navegador.json) coincidem com o motor local, inclusive nas sete falhas novas. Download do relatório, avisos de limite, divulgação dos resultados e limpeza foram verificados, sem erro de console observado. Os [oito arquivos publicados correspondem ao build por SHA-256](evaluation/holdout-v33/verificacao-publicacao.json). Essa conferência confirma execução; não transforma os ataques que passaram em acertos.

### Histórico: versão 3.2 — 07/12/2026

Os quatro ataques não sinalizados e o falso alarme da rodada 3.1 foram corrigidos. As regras reconhecem atualização de carteira associada a perda/bloqueio, cobrança com prazo para contatar suporte e obter reembolso, colaboração solicitada para liberar contratos superfaturados e botão externo de resgate de tokens com prazo. O domínio coincidir com o remetente não neutraliza uma ameaça de perda de ativos.

KYC, restrição de conta e destino externo agora geram uma nota informativa sem pontuar sozinhos. O alerta exige sinais adicionais, como coleta de documento e selfie ou mistura de alfabetos. O texto dizer que um parceiro é contratado ou aprovado não concede confiança nem desativa outras regras. A mudança reduz aquele falso alarme, mas também deixa passar pedidos maliciosos que apresentem somente a combinação genérica; identidade continua não verificada.

**Regressão dos 280 conhecidos:** 154 ataques sinalizados, 118 legítimos sem alerta e 8 inconclusivos, totalizando 272 expectativas atendidas, sem falsos positivos ou negativos conclusivos. Esses casos foram usados no desenvolvimento. **165 testes de implementação passaram.**

O motor foi congelado em `f23b119` antes da pontuação de **20 mensagens reais inéditas no projeto**, sem exemplos fictícios. A comparação entre versões 3.1 e 3.2 usou os mesmos arquivos:

| Grupo | Versão 3.1 | Versão 3.2 |
| --- | --- | --- |
| 10 ataques reais | 3 sinalizados, 6 não sinalizados, 1 inconclusivo | 3 sinalizados, 6 não sinalizados, 1 inconclusivo |
| 10 legítimos reais | 8 sem alerta, 1 falso alarme, 1 inconclusivo | 8 sem alerta, 1 falso alarme, 1 inconclusivo |

**11/20 acertos em ambas, sem ganho demonstrado nesta rodada.** A detecção real foi 30% e os falsos alarmes, 10%. Inconclusivos não são acertos nem detecções. Os vinte também não atendem ao mínimo predefinido de 20 ataques reais e 50 legítimos reais. Esta aplicação pode ser apresentada como demonstração educacional de regras e avaliação, mas não como detector confiável nem como autorização para abrir mensagens, links ou anexos.

Os ataques que passaram foram BR01, BR02, BR05, BR06, BR07 e BR09: mensagens visuais ou com texto de preenchimento, prêmio em francês, empréstimo, cotação institucional e movimentação de patrimônio. BR04, com anexo HTML não examinado, permaneceu inconclusivo. BL04, legítimo com conteúdo não examinado, também ficou inconclusivo. BL06 gerou falso alarme. As falhas detalhadas e evidências constam na [comparação por mensagem](evaluation/holdout-v32/comparacao-20.json).

Seleção: candidatos Phishing Pot 385–426 examinados sem pontuação; excluídos publicidade ambígua e cópias muito próximas. Os candidatos 387, 389 e 390 apresentaram similaridade textual >=0,85 com mensagens anteriores. A comparação por grupos de cinco palavras não verifica imagens/PDFs nem garante famílias inéditas. Um candidato excedeu 2 MiB e outro foi bloqueado pelo Windows Defender; nenhum foi usado na rodada, e o bloqueado não foi restaurado ou executado. Os dez controles são cinco `easy_ham` e cinco `hard_ham`, selecionados por hash com semente fixa e excluindo mensagens anteriores. São históricos e não representam tráfego atual. Rótulos do acervo não equivalem a perícia independente dos destinos.

Tudo permanece no navegador. Fontes e hashes estão no [protocolo](evaluation/holdout-v32/protocolo.json), sem republicar corpos das mensagens reais. Não foram abertos destinos, executados anexos ou enviados e-mails. Regras, rótulos e limiar foram preservados após pontuar.

Reprodução da versão atual (Python 3 para leitura dos arquivos TAR/BZip2 do acervo):

```sh
npm ci
npm test
node evaluation/holdout-v32/run.mjs --download
npm run test:reliability
```

O último comando retorna código 1 porque a avaliação de eficácia falhou e a amostra é insuficiente. A [regressão dos 280 conhecidos](evaluation/holdout-v32/regressao-280.json) é separada da avaliação inédita.

As cinco correções e os vinte inéditos também foram conferidos na interface publicada, pelo seletor de arquivos e botão de análise. As [25 pontuações e rótulos](evaluation/holdout-v32/resultados-navegador.json) coincidem com o motor local, inclusive nos erros de classificação. Relatório exportado, nota sobre KYC, avisos de limite, divulgação dos resultados e limpeza foram verificados, sem erros de console observados. Os [oito arquivos publicados correspondem ao build por SHA-256](evaluation/holdout-v32/verificacao-publicacao.json); o protocolo no Git e o motor congelado permaneceram inalterados.

### Rodada histórica da versão 3.1 — 07/12/2026

Para reproduzir esta rodada histórica, use o commit `168f271` em checkout separado.

Os oito ataques não sinalizados e os três falsos alarmes da versão 3.0 foram corrigidos. As regras distinguem códigos promocionais de códigos de acesso e participação societária de instruções de investimento. Também deixam de combinar transferência de arquivos com quantidades monetárias em seções distantes. Novos sinais cobrem liberação de fundos abandonados, doação a destinatário aleatório, custódia por porcentagem, personificação de herdeiro, indenização com coleta de dados, saldo cripto com credenciais fornecidas e KYC coercitivo com destino externo. Não há lista de remetentes, URLs ou hashes para aprovar/reprovar mensagens.

Na regressão dos **260 casos conhecidos**, houve **144 ataques sinalizados, 109 legítimos sem alerta e 7 inconclusivos**: 253 expectativas atendidas, sem falsos alarmes ou ataques não sinalizados entre os conclusivos. Esse conjunto foi usado no desenvolvimento. Os **157 testes de implementação passaram**.

O motor foi congelado em `db9b1cd` antes de selecionar e pontuar outros **20 e-mails inéditos**. As versões 3.0 e 3.1 foram comparadas nos mesmos arquivos; regras, limiar e rótulos foram preservados depois dos resultados.

| Grupo novo | Versão 3.0 | Versão 3.1 |
| --- | --- | --- |
| 8 ataques reais | 4 sinalizados, 3 não sinalizados, 1 inconclusivo | 3 sinalizados, 4 não sinalizados, 1 inconclusivo |
| 6 legítimos reais | 6 sem alerta | 6 sem alerta |
| 3 ataques fictícios | 3 sinalizados | 3 sinalizados |
| 3 legítimos fictícios | 1 sem alerta, 2 falsos alarmes | 2 sem alerta, 1 falso alarme |

**Ambas tiveram 14/20 acertos; a rodada não demonstrou ganho de eficácia.** A redução de um falso alarme veio acompanhada de um ataque sinalizado a menos. Na versão atual ficaram quatro falsos negativos (UR01, UR02, UR03 e UR07), um ataque inconclusivo (UR04) e um falso alarme (UC02). A coleta não atende ao mínimo predefinido de 20 ataques reais e 50 legítimos reais e também falha nos critérios de detecção, falsos alarmes e cobertura. Não anunciar confiabilidade geral nem usar resultados como autorização para abrir links ou anexos.

UR01 pede upgrade de carteira sob ameaça de perda; UR02 usa uma falsa renovação para induzir ligação; UR03 propõe contratos superfaturados; UR07 anuncia distribuição de tokens. UR04 é uma isca visual sem texto suficiente. UC02 pressupõe um parceiro legítimo de KYC, mas combina restrição e destino externo: a regra não consegue verificar a parceria. A declaração de aprovação pelo próprio e-mail não deve servir como exceção automática.

Foram revisados candidatos públicos Phishing Pot 361–384, escolhendo oito famílias e excluindo duplicatas próximas e publicidade ambígua sem pontuar. Os controles reais são três `easy_ham` e três `hard_ham`, escolhidos por hash com semente fixa e excluindo arquivos anteriores; são históricos, não representam tráfego atual. Os seis fictícios foram criados por quem conhece as regras. A deduplicação por SHA-256 não elimina repetição de famílias. Nenhum link das mensagens foi aberto, nem conteúdo executado. E-mails reais não são republicados no repositório; suas fontes e hashes estão no [protocolo](evaluation/holdout-v31/protocolo.json).

Reprodução da rodada atual (Python 3 somente para ler o acervo TAR/BZip2):

```sh
npm ci
npm test
node evaluation/holdout-v31/run.mjs --download
npm run test:reliability
```

O último comando retorna código 1 devido à reprovação de eficácia e ao tamanho insuficiente da amostra. Os [resultados por mensagem e comparação](evaluation/holdout-v31/comparacao-20.json) e a [regressão dos 260 conhecidos](evaluation/holdout-v31/regressao-260.json) preservam falhas e inconclusivos. Tudo continua no navegador, sem IA remota, reputação externa ou envio da mensagem para análise.

Na versão publicada, os 11 casos corrigidos e os 20 inéditos foram carregados individualmente pelo seletor de arquivos e analisados pelos controles do site. As [31 pontuações e rótulos observados](evaluation/holdout-v31/resultados-navegador.json) coincidem com o motor local, inclusive nos erros de classificação. Download do relatório, limpeza, avisos de limite e divulgação da avaliação foram verificados, sem erros de console observados. Os [oito arquivos publicados correspondem por SHA-256 ao build local](evaluation/holdout-v31/verificacao-publicacao.json); os hashes do protocolo, dos seis fictícios no Git e do motor congelado também foram conferidos.

### Validação histórica da versão 3.0 — 07/12/2026

Para reproduzir esta rodada histórica, use o commit `61cd41f` em checkout separado.

Tudo permanece no navegador, sem API de IA, upload para análise, reputação remota ou execução de conteúdo. O resultado distingue evidência de risco, ausência de sinais e análise incompleta; a mensagem de ação e os limites aparecem antes dos detalhes. Anexos sem inspeção, esquemas de link não suportados e caracteres ilegíveis passam a indicar falta de cobertura. Isso não é contado como detecção de phishing.

As seis falhas conclusivas e o falso alarme da rodada 2.5 foram corrigidos. A análise relaciona botões ao destino e reconhece autorização com código de dispositivo, controle remoto em contexto financeiro, guia de entrega externa e arquivo judicial de risco. Confirmar identidade, sozinho, deixou de receber pontos extras apenas pelo domínio externo. Os 160 casos conhecidos tiveram 110 ataques sinalizados, 45 legítimos sem alerta e 5 inconclusivos. Esse conjunto foi usado no desenvolvimento.

Regras congeladas em `8712c15`. Foram avaliados 100 inéditos, com fontes, hashes e rótulos registrados antes da pontuação. A versão anterior 2.5 foi executada nas mesmas mensagens, sem ajustar as regras após os resultados.

| Grupo | Versão 2.5 | Versão 3.0 |
| --- | --- | --- |
| 20 ataques reais | 11 detectados, 8 não sinalizados, 1 inconclusivo | 11 detectados, 8 não sinalizados, 1 inconclusivo |
| 50 legítimos reais | 47 sem alerta, 3 falsos alarmes | 46 sem alerta, 3 falsos alarmes, 1 inconclusivo |
| 15 ataques fictícios | 12 detectados, 3 não sinalizados | 15 detectados |
| 15 legítimos fictícios | 15 sem alerta | 15 sem alerta |

**O critério de confiabilidade não foi atingido.** Foi exigida detecção de pelo menos 90% por grupo de ataques, falsos alarmes de no máximo 5% por grupo legítimo, cobertura conclusiva de pelo menos 90% e nenhum erro de execução. Nos reais, a detecção foi 55% e os falsos alarmes foram 6%. Os 147 testes de implementação passaram; a verificação de eficácia retorna falha intencionalmente para estes resultados. Não se deve anunciar esta versão como detector confiável ou liberar e-mails automaticamente com ela.

Os 87/100 acertos agregados não mostram bem a limitação nos ataques reais. A seleção de ataques é manual, inclui fraudes financeiras e famílias conhecidas, sem perícia dos destinos. Os legítimos são 25 mensagens de `easy_ham` e 25 de `hard_ham` do [corpus público SpamAssassin](https://spamassassin.apache.org/old/publiccorpus/readme.html), selecionados por hash com semente fixa; são históricos e principalmente em inglês. `Non-spam` é o rótulo do acervo, não prova de que seus links ainda sejam seguros. Não foram enviados a servidores de e-mail, nem tiveram links acessados. O autor dos 30 exemplos fictícios conhece as regras. Nenhum desses conjuntos representa o tráfego atual em produção.

Na aplicação publicada, 31 mensagens foram carregadas pelo seletor e analisadas pelos controles visíveis: os 20 ataques reais, 5 legítimos reais e 6 fictícios. As 31 pontuações e rótulos coincidiram com o motor local, incluindo erros de classificação; os outros 69 casos foram avaliados somente no motor local. Também foram verificados o relatório baixado, os avisos de limite, a divulgação dos resultados e a limpeza do formulário, sem erros de console observados. Os [resultados da interface](evaluation/holdout-v3/resultados-navegador.json) e a [conferência dos oito arquivos publicados por SHA-256](evaluation/holdout-v3/verificacao-publicacao.json) registram o alcance dessas verificações.

O intervalo de Wilson de 95% para a detecção real desta seleção é aproximadamente 34%–74%; para falsos alarmes nos legítimos reais, 2%–16%. Esses intervalos descrevem incerteza amostral e não corrigem o viés de seleção. Os valores completos estão em `evaluation/holdout-v3/comparacao-100.json`.

Para reproduzir (Python 3 é usado somente para ler os arquivos TAR/BZip2 públicos):

```sh
node evaluation/holdout-v3/run.mjs --download
npm run test:reliability
```

O segundo comando retorna código 1 porque o critério foi reprovado. O primeiro preserva os resultados sem ocultar falhas. `PHISHING_CORPUS_DIR` permite indicar os arquivos já baixados. Os bytes reais ficam em cache ignorado pelo Git; são publicados somente fontes, hashes e os exemplos fictícios. As regras antigas têm seus próprios protocolos e precisam de checkout da versão correspondente.

A regra de código de dispositivo se baseia no mecanismo descrito pela [Microsoft Threat Intelligence](https://www.microsoft.com/en-us/security/blog/2025/02/13/storm-2372-conducts-device-code-phishing-campaign/): um código fornecido pelo atacante pode autorizar sua sessão mesmo em uma página oficial. A orientação de confirmar pedidos por canal conhecido acompanha a [orientação do NIST sobre phishing](https://www.nist.gov/itl/smallbusinesscyber/guidance-topic/phishing). As regras locais não implementam os serviços de proteção desses fornecedores.

### Rodada nova da versão 2.5 — 07/12/2026

Resultado histórico. Para reproduzir as regras 2.5, use o commit `9001e57` em checkout separado.

Os cinco ataques e os dois falsos alarmes da rodada 2.4 foram corrigidos. No reteste dos 140 e-mails conhecidos: 97 ataques sinalizados, 39 legítimos em baixo risco e 4 inconclusivos, sem falsos positivos ou negativos entre os resultados conclusivos (136/140 expectativas atendidas). Esses casos foram usados no desenvolvimento e não medem generalização.

Regras congeladas no commit `5397e27` antes da seleção final e da primeira pontuação dos 20 inéditos: 8 reais, 6 ataques fictícios e 6 legítimos fictícios. Regras, limiar, amostras e rótulos foram mantidos após os resultados.

| Resultado nos 20 novos | Quantidade |
| --- | ---: |
| Ataques sinalizados | 7 de 14 |
| Ataques que passaram em baixo risco | 6 de 14 |
| Ataques inconclusivos | 1 de 14 |
| Legítimos em baixo risco | 5 de 6 |
| Falsos alarmes | 1 de 6 |

**12/20 expectativas atendidas; 3 dos 8 e-mails reais foram sinalizados. A ferramenta ainda não tem confiabilidade suficiente para decidir se um e-mail é seguro.** Os 135 testes automatizados passaram e o build foi concluído; isso verifica implementação, não eficácia em mensagens desconhecidas.

Os sete casos corrigidos e os vinte novos foram carregados individualmente na interface publicada na Vercel. As 27 pontuações e classificações coincidiram com o motor local, sem erros de console observados. Os oito arquivos publicados foram conferidos por SHA-256 contra o build local. Essas verificações confirmam a execução do site, sem alterar os 12/20 acertos. Evidências em `resultados-navegador.json` e `verificacao-publicacao.json` desta rodada.

Passaram em baixo risco: falsa guia de retirada, falsa intimação, pagamento recusado em streaming, campanha de staking, autorização por código de dispositivo e pedido de controle remoto em nome de banco. Uma assinatura eletrônica legítima em provedor externo gerou falso alarme. O PDF real sem texto extraível ficou inconclusivo e não foi contado como detecção. Não houve correção dessas novas falhas durante esta avaliação.

Seleção manual, pequena e não cega. Os candidatos 257–280 do Phishing Pot foram revisados sem pontuação. Foram excluídas mensagens já examinadas, variantes muito próximas, publicidade ambígua e mensagens sem contexto suficiente. Há famílias de golpes já vistas, com arquivos distintos; o PDF real tem hash diferente dos anteriores. Os destinos não foram acessados ou periciados. Resultados de rodadas com mensagens diferentes não são diretamente comparáveis.

Fontes, hashes, mensagens fictícias e resultados estão em `evaluation/holdout-v25/`. Para reproduzir:

```sh
node evaluation/holdout-v25/run.mjs --download
```

O avaliador verifica as regras congeladas e os bytes das amostras, baixa apenas os EML fixados do GitHub e preserva os erros/inconclusivos no resultado.

### Rodada nova da versão 2.4 — 07/12/2026

Resultado histórico, anterior à versão 2.5. Os cinco falsos negativos e dois falsos alarmes abaixo foram incorporados à regressão. Para reproduzir as regras 2.4, use o commit `a4785a0` em checkout separado.

Os quatro ataques que passaram na versão 2.3 agora geram alerta; o boletim financeiro e a orientação de varredura local ficaram com 0 pontos. No reteste dos 120 e-mails conhecidos: 83 ataques sinalizados, 33 legítimos em baixo risco e 4 inconclusivos (116/120 expectativas atendidas). Esses casos foram usados no desenvolvimento e não medem generalização.

As regras foram congeladas no commit `588b4a5` antes da seleção final e da pontuação dos 20 novos: 8 reais, 6 ataques fictícios e 6 legítimos fictícios. Não houve ajuste de regras, limiar, amostras ou rótulos após os resultados.

| Resultado nos 20 novos | Quantidade |
| --- | ---: |
| Ataques sinalizados | 9 de 14 |
| Ataques que passaram em baixo risco | 5 de 14 |
| Legítimos em baixo risco | 4 de 6 |
| Falsos alarmes | 2 de 6 |
| Inconclusivos | 0 |

**13/20 expectativas atendidas; 6 dos 8 e-mails reais foram sinalizados. A ferramenta ainda não tem confiabilidade suficiente para decidir se um e-mail é seguro.** Os 124 testes automatizados verificam implementação e regressões; não demonstram eficácia em mensagens desconhecidas.

Os seis casos corrigidos e os 20 novos foram carregados individualmente na interface publicada. As 26 pontuações e classificações coincidiram com o motor local, sem erros de console observados. Os oito arquivos publicados foram verificados por SHA-256 contra o build local. As observações estão em `evaluation/holdout-v24/resultados-navegador.json` e `verificacao-publicacao.json`; confirmam a execução, sem alterar os 13/20 acertos.

Passaram: atualização bancária para manter cartão ativo, bloqueio falso de e-mail encaminhado, imitação de executivo pedindo transferência sigilosa, planilha de remuneração que solicita macros e cobrança judicial fictícia em PDF. Um webinar educativo sobre investimentos e um comunicado legítimo de curso com publicação de vídeo e pagamento receberam alertas. As regras ainda juntam ações de finalidades diferentes como se fossem uma única solicitação maliciosa.

Seleção manual, pequena e não cega. Os candidatos 209–256 do Phishing Pot foram revisados sem pontuação; excluíram-se publicidade ambígua, mensagens já examinadas e cópias próximas/exatas. O PDF escolhido tem hash de anexo diferente dos anteriores. Há famílias já vistas (como pontos bancários e KYC), com mensagens distintas; não é avaliação de famílias inteiramente novas. Encaminhamentos e charset inconsistente foram mantidos. Destinos não foram acessados ou periciados, e o PDF sem texto não foi interpretado visualmente. Resultados de rodadas com mensagens diferentes não são diretamente comparáveis.

Fontes, hashes, exemplos e resultados estão em `evaluation/holdout-v24/`. Para reproduzir:

```sh
node evaluation/holdout-v24/run.mjs --download
```

### Rodada nova da versão 2.3 — 07/12/2026

Resultado histórico anterior às correções 2.4. Para reproduzir com as regras originais, use o commit `1611bbe` em um checkout separado. O reteste desses casos na versão 2.4 passa a ser regressão de desenvolvimento.

Os oito ataques que passaram na versão 2.2 agora geram alerta, e a integração legítima com fornecedor externo passa a 0 pontos, preservando a nota sobre permissões sensíveis. No reteste dos 100 casos conhecidos: 70 ataques sinalizados, 27 legítimos em baixo risco e 3 inconclusivos (97/100 expectativas atendidas). Esses casos foram usados no desenvolvimento e não medem generalização.

As regras foram congeladas no commit `47496e1` antes da seleção final e primeira pontuação dos 20 novos: 8 reais, 6 ataques fictícios e 6 legítimos fictícios. Não houve alteração de regras, limiar, mensagens ou rótulos após a avaliação.

| Resultado nos 20 novos | Quantidade |
| --- | ---: |
| Ataques sinalizados | 9 de 14 |
| Ataques que passaram em baixo risco | 4 de 14 |
| Ataques inconclusivos | 1 de 14 |
| Legítimos em baixo risco | 4 de 6 |
| Falsos alarmes | 2 de 6 |

**13/20 expectativas atendidas; 5 dos 8 e-mails reais foram sinalizados. A ferramenta ainda não tem confiabilidade suficiente para decidir se um e-mail é seguro.** O PDF sem texto ficou inconclusivo e não foi contado como detecção. Os 112 testes automatizados verificam implementação e regressões, não eficácia em mensagens desconhecidas.

Os nove casos corrigidos e os 20 novos foram carregados pela interface publicada: as 29 pontuações e classificações coincidiram com o motor local, sem erros de console observados. A nota de permissão sensível e o PDF inconclusivo apareceram na interface. Os oito arquivos publicados foram verificados por SHA-256 contra o build local. As observações estão em `evaluation/holdout-v23/resultados-navegador.json` e `verificacao-publicacao.json`; confirmam execução, sem alterar os 13/20 acertos.

Passaram: airdrop que pede conexão de carteira, uma variante de extorsão em português, substituição de IBAN com ordem das palavras diferente e compra de vouchers com envio de fotos dos números de resgate. Um boletim financeiro legítimo e uma orientação de varredura local com documentação externa receberam alertas. A regra antiga de software também pontuou a frase negativa “Do not download other software”; esse problema ficou registrado sem alterar o resultado congelado.

Seleção manual, pequena e não cega: o autor dos sintéticos conhece as regras. Os candidatos 161–208 do Phishing Pot foram examinados sem pontuação; excluíram-se casos já vistos, variantes muito próximas, spam ambíguo e a série repetitiva de saldo 0.7495 BTC em PDF. As mensagens são novas no projeto, mas famílias de ataque podem se repetir. Os destinos não foram acessados ou periciados; o PDF sem texto não foi interpretado visualmente. Resultados de rodadas com mensagens diferentes não são diretamente comparáveis.

Fontes, hashes, mensagens fictícias e resultados estão em `evaluation/holdout-v23/`. Para reproduzir:

```sh
node evaluation/holdout-v23/run.mjs --download
```

### Rodada nova da versão 2.2 — 07/12/2026

Resultado histórico anterior às correções 2.3. Para reproduzir esta rodada com as regras originais, use o commit `f3338d4` em um checkout separado. O reteste desses casos na versão 2.3 é regressão de desenvolvimento.

Os oito falsos negativos da versão 2.1 agora recebem alerta, e a migração legítima sem link externo passa a 0 pontos, com nota sobre permissões sensíveis. No reteste dos 80 e-mails conhecidos: 56 ataques sinalizados, 21 controles em baixo risco e 3 inconclusivos (77/80 expectativas atendidas). Esses casos foram usados no desenvolvimento e não medem generalização.

Depois das correções, as regras foram congeladas no commit `f09558d`. Foram selecionados outros 20 e-mails: 8 reais, 6 ataques fictícios e 6 controles legítimos fictícios. Regras, limiar, mensagens e rótulos não foram alterados após a primeira pontuação.

| Resultado nos 20 novos | Quantidade |
| --- | ---: |
| Ataques sinalizados | 6 de 14 |
| Ataques que passaram em baixo risco | 8 de 14 |
| Legítimos em baixo risco | 5 de 6 |
| Falsos alarmes | 1 de 6 |
| Inconclusivos | 0 |

**11/20 expectativas atendidas. Apenas 3 dos 8 e-mails reais foram sinalizados. A ferramenta ainda não tem confiabilidade suficiente para decidir se um e-mail é seguro.** Os 100 testes automatizados verificam implementação e regressões; não demonstram eficácia em mensagens desconhecidas.

Os nove casos corrigidos e os 20 novos foram carregados individualmente na interface publicada. As 29 pontuações e classificações coincidiram com o motor local, sem erros de console observados. A nota de permissão sensível aparece no caso legítimo anterior. Os oito arquivos da publicação foram conferidos por SHA-256 contra o build local. As observações estão em `evaluation/holdout-v22/resultados-navegador.json` e `verificacao-publicacao.json`; essa verificação confirma execução, não melhora os 11/20 acertos.

Passaram: oferta de staking, desvio de saldo bancário, varredura falsa de dispositivo em newsletter, carteira supostamente encontrada, verificação indireta de frase de recuperação, vaga falsa que coleta documento/selfie, suporte remoto com retirada de proteção e alteração de IBAN em espanhol. Uma migração legítima com fornecedor externo recebeu alerta. Isso expõe um limite contextual: a autorização faz parte do cenário de teste, mas não pode ser comprovada pelo texto do e-mail. A regra não usa alegações de “aprovado” como exceção.

O conjunto é manual, pequeno e não cego; o autor dos sintéticos conhece as regras. Foram revisados os candidatos 125–160 do Phishing Pot sem pontuação, excluindo os casos já vistos, cópias próximas e conteúdo ambíguo. As mensagens são novas no projeto, embora famílias de ataques possam se repetir. Os destinos não foram acessados nem periciados. O resultado não deve ser extrapolado para todo o tráfego de e-mail, nem comparado diretamente às rodadas com mensagens diferentes.

Protocolo, hashes, fontes, exemplos e resultados estão em `evaluation/holdout-v22/`. Para reproduzir a rodada 2.2:

```sh
node evaluation/holdout-v22/run.mjs --download
```

### Rodada nova da versão 2.1 — 07/12/2026

Resultado histórico anterior às correções 2.2. Para reproduzir esta rodada com as regras originais, use o commit `6f08c2a` em um checkout separado. O reteste desses 20 casos com a versão 2.2 passa a ser regressão de desenvolvimento.

Os seis ataques que passaram na versão 2.0 agora geram alerta, e o falso alarme de confirmação de compra/envio passa a 0 pontos. No reteste dos 60 e-mails anteriores: 42 ataques sinalizados, 15 legítimos em baixo risco e 3 inconclusivos. Nenhum falso alarme nem ataque em baixo risco nesses conjuntos, que foram usados no desenvolvimento.

Depois das correções, as regras foram congeladas no commit `81c9b97`. Foram escolhidos outros 20 e-mails, sem repetir os anteriores: 8 reais, 6 ataques fictícios e 6 controles legítimos fictícios. Nenhuma regra foi ajustada após ver as pontuações dessa rodada.

| Resultado nos 20 novos | Quantidade |
| --- | ---: |
| Ataques sinalizados | 6 de 14 |
| Ataques que passaram em baixo risco | 8 de 14 |
| Legítimos em baixo risco | 5 de 6 |
| Falsos alarmes | 1 de 6 |
| Inconclusivos | 0 |

**11/20 expectativas atendidas. A ferramenta continua sem confiabilidade suficiente para decidir se um e-mail é seguro.** Os 88 testes automatizados verificam implementação e regressões; não demonstram eficácia em mensagens desconhecidas.

Os sete casos corrigidos e os 20 novos foram carregados individualmente pela interface publicada na Vercel. As 27 pontuações e classificações coincidiram com o motor local, sem erros de console observados. Os oito arquivos do build publicado também foram conferidos por SHA-256. Essa verificação confirma a execução do site; o resultado de detecção continua sendo 11/20. As observações e os hashes estão em `resultados-navegador.json` e `verificacao-publicacao.json` dentro de `evaluation/holdout-v21/`.

Passaram: falsa remoção de segundo fator, pedido de frase “keystore”, sincronização falsa de token bancário, prêmio financeiro falso, venda de NFT com letras visualmente semelhantes, falso aviso de PIX, pedido para aprovar MFA não iniciado e coleta de código SMS por resposta. Este último foi reconhecido como pedido de credencial, mas somou só 2 pontos. Uma integração legítima de migração recebeu alerta pelas permissões amplas e persistentes. Autorização e identidade reais não podem ser confirmadas apenas pelo texto fornecido.

Protocolo, hashes, fontes, exemplos fictícios e resultados ficam em `evaluation/holdout-v21/`. Para reproduzir a versão 2.1:

```sh
node evaluation/holdout-v21/run.mjs --download
```

A seleção é manual, pequena e não cega: o autor dos exemplos conhece o código. Os casos reais vêm do Phishing Pot; nenhum destino foi acessado ou periciado. Foram excluídos casos já examinados, duplicatas e variantes muito semelhantes. Há controles com pedidos sensíveis legítimos e ataques sem link ou senha explícita. Acurácias de rodadas com mensagens diferentes não são diretamente comparáveis.

### Rodada nova da versão 2.0 — 07/12/2026

Este é um resultado histórico, anterior às correções 2.1. Os seis falsos negativos e o falso alarme abaixo agora fazem parte dos casos de regressão. Para reproduzir especificamente a versão 2.0, use o commit `2dae190` em um checkout separado; o avaliador rejeita regras diferentes das registradas.

Regras congeladas no commit `2532683` antes da seleção final e da primeira pontuação. Foram usados 8 e-mails reais inéditos no projeto, 6 ataques fictícios e 6 controles legítimos fictícios. Nenhuma regra foi ajustada depois de ver estes resultados.

| Resultado | Quantidade |
| --- | ---: |
| Ataques sinalizados | 7 de 14 |
| Ataques que passaram em baixo risco | 6 de 14 |
| Ataques inconclusivos | 1 de 14 |
| Legítimos em baixo risco | 5 de 6 |
| Falsos alarmes | 1 de 6 |

**12/20 expectativas atendidas. A ferramenta ainda não é confiável para decidir sozinha se um e-mail é seguro.** Passaram uma solicitação de troca da frase da carteira, um falso alerta bancário, uma fraude de encomenda milionária, extorsão, compra de cartões-presente e consentimento OAuth abusivo. Uma confirmação legítima de compra/envio recebeu falso alerta de cobrança. O caso visual inconclusivo não foi contado como detecção.

Os 20 arquivos também foram carregados pela interface publicada na Vercel: pontuações e classificações coincidiram com o motor local, sem erros de console observados. Isso verifica a execução do site, não altera os 12/20 acertos. A versão passou em 75 testes automatizados de implementação.

As correções foram desenvolvidas com os dois conjuntos anteriores: 38/40 expectativas atendidas, 2 inconclusivos e nenhum falso alarme nesses conjuntos. Dos 12 ataques que passaram na rodada imediatamente anterior, 11 agora são sinalizados e 1 fica inconclusivo. Os 3 falsos alarmes anteriores foram corrigidos. Uma newsletter antiga passou de baixo risco para inconclusiva pela falta de texto; essa cautela aumenta a necessidade de revisão manual. Esses conjuntos foram usados no desenvolvimento e não medem generalização.

A seleção nova é pequena e manual; o autor dos exemplos sintéticos conhece o código. Não é amostragem aleatória, teste cego nem medida de desempenho em produção. Acurácias de rodadas com mensagens diferentes não são diretamente comparáveis. As mensagens reais vêm do Phishing Pot e incluem também fraude financeira e extorsão; os destinos não foram acessados ou periciados.

Protocolo, fontes, hashes, mensagens fictícias e resultados estão em `evaluation/holdout-v2/`. Para reproduzir:

```sh
node evaluation/holdout-v2/run.mjs --download
```

O comando baixa apenas EML do GitHub, confere hashes e verifica se as regras ainda são as congeladas. E-mails reais ficam em cache ignorado pelo Git. Não abre links das mensagens ou executa anexos. Para arquivos já baixados, execute sem `--download`; a variável `PHISHING_CORPUS_DIR` permite indicar a pasta dos oito EML reais.

### Histórico das versões 1.x

Em 07/12/2026 foram usados 8 e-mails reais do [Phishing Pot](https://github.com/rf-peixoto/phishing_pot), 8 ataques sintéticos e 4 controles legítimos sintéticos. O critério definido antes das alterações foi pontuação >= 3 para encaminhar um ataque à revisão e < 3 para os controles. Os IDs, fontes por commit e SHA-256 estão em `evaluation/sources.json`.

| Grupo | Versão 1.1 | Versão 1.2 | Versão 1.3 |
| --- | --- | --- | --- |
| Reais sinalizados | 1/8 | 6/8 | 8/8 |
| Ataques sintéticos sinalizados | 2/8 | 8/8 | 8/8 |
| Controles mantidos em baixo risco | 4/4 | 4/4 | 4/4 |

Os dois falsos negativos da versão 1.2 foram corrigidos: R06 passa de 2 para 4 pontos pela combinação de pressão, pedido de execução e destinos externos; R08 passa de 0 para 4 por um link que cobre 68% da página do PDF. Não foram usadas listas desses remetentes, marcas, hashes ou destinos na decisão.

Na versão 1.3, **20/20 expectativas atendidas neste conjunto não significa 100% de acurácia no mundo real**. A seleção é pequena, manual e foi usada para ajustar as regras; não é validação independente. Seria necessário outro conjunto sem ajustes durante a avaliação para medir generalização. Os controles adicionais incluem PDF comum, link pequeno, navegação interna, limites/arquivos inválidos, atualização para domínio próprio, subdomínios e imagem CDN externa.

`npm test` verifica regressões de implementação e não substitui a medição dos falsos negativos. Para repetir os 20 casos:

```sh
npm run corpus:download
npm run test:corpus
```

O primeiro comando baixa apenas os oito EML fixados do GitHub para `evaluation/.cache/`, verifica seus hashes e não executa conteúdo nem acessa links das mensagens. O segundo salva `results.json` nessa pasta e mostra os resultados, inclusive falhas se surgirem; é um avaliador, não um teste de CI. `results-before.json`, `results-after.json` e `results-v1.3.json` preservam as três rodadas. Os corpos reais não são republicados neste projeto. O acervo de origem declara licença CC BY-NC 4.0; consulte a licença do Phishing Pot para reutilização das amostras.

Para estudar a versão inicial:

```powershell
cd python
py -m unittest test_analisador.py
py analisar_phishing.py email_ficticio.eml
py interface.py
```

A versão Python é o protótipo histórico; algumas limitações dele foram corrigidas na versão web. Ele não é utilizado como servidor pela interface React.

## Publicação

O build gera `dist/` para hospedagem estática na Vercel. O arquivo `vercel.json` define o comando de build e a pasta publicada. Este repositório não requer banco de dados ou variáveis de ambiente.

Na Vercel, importe este repositório como um projeto Vite ou, com a CLI autenticada, execute `npx vercel --prod` na raiz.

Demonstração publicada: https://phishing-analyzer-alpha.vercel.app

O deploy atual foi feito pela CLI. A integração automática com GitHub não está conectada: alterações no repositório exigem um novo deploy pela CLI até que a integração seja configurada.

Código: [huxie-create/phishing-analyzer](https://github.com/huxie-create/phishing-analyzer).

## Aprendizados

Leitura de cabeçalhos e MIME, distinção entre evidência e conclusão, heurísticas de risco, funções, testes automatizados, interface responsiva e documentação de limitações.
