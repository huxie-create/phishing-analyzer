# Phishing Analyzer

Aplicação educacional para explorar sinais de phishing em e-mails. Cole uma mensagem ou escolha um arquivo `.txt` ou `.eml` e veja a pontuação, os dados extraídos e a explicação de cada alerta.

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

Requisitos: Node.js 22.12+ e npm. Não precisa de banco de dados, conta ou chave de API.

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
| Domínios divergentes | Diferença entre From e Reply-To | 2 |
| Urgência | Pressão em português/inglês, prazos e ameaça de bloqueio | 2 |
| Credenciais | Menções a senha, verificação de conta ou código MFA | 2 |
| Pedido de segredo | Pedido de frase de recuperação ou campo de senha no HTML; substitui os 2 da categoria de credenciais | 4 |
| URL divergente | URL escrita no link e destino com hosts diferentes | 2 |
| Autenticação declarada | spf=fail, dkim=fail, dkim=none ou dmarc=fail | 2 |
| Arquivos | Extensões executáveis, compactados, HTML, SVG, imagens de disco e atalhos em anexos ou menções Anexo: | 2 |

Classificação: 0–2 pontos = baixo; 3–5 = médio; 6–10 = alto. A pontuação é uma regra didática, **não uma probabilidade de phishing**.

Links são extraídos para inspeção; sua simples presença não soma pontos. A comparação de URL só é feita quando o texto do link é uma URL explícita. Um link “Ler notícia” para um rastreador não aciona essa regra. Anexos MIME e nomes apenas mencionados no texto são apresentados separadamente.

## Privacidade e limites

- O código da aplicação processa a mensagem em memória no navegador, sem enviar seu conteúdo a APIs, gravar histórico ou usar armazenamento local.
- Os links extraídos não são abertos. HTML de e-mail não é renderizado e anexos não são executados.
- O HTML é lido por um parser que decodifica entidades e preserva texto entre tags inline. Scripts, estilos e comentários não entram no texto analisado. A extração não reproduz a aparência definida por CSS.
- A análise roda em um Web Worker, com cancelamento, limite de 8 segundos, limites de MIME e limites de complexidade de HTML. Se exceder um limite, mostra erro em vez de classificar uma análise incompleta como concluída.
- A aplicação **não valida SPF, DKIM ou DMARC**: interpreta valores declarados no arquivo. Eles podem ser forjados; `dkim=none` significa ausência de assinatura, não uma assinatura inválida.
- Não há consulta de reputação, DNS, antivírus ou investigação de infraestrutura.
- Baixo risco não garante segurança. Ausência de cabeçalhos é sinalizada como análise parcial.
- Regras por palavras geram falsos positivos e negativos. “Não compartilhe sua senha”, por exemplo, aciona a regra de credenciais.
- A normalização cobre entidades HTML, alguns caracteres invisíveis, acentos e largura cheia. Não cobre todo idioma, homóglifo, CSS, imagem ou QR code. URLs exibidas diferentes também podem ser redirecionamentos legítimos.
- Um PDF pode conter o ataque sem qualquer sinal no corpo. O aplicativo avisa quando existem anexos não examinados; não chama um PDF de malicioso apenas pela extensão.
- A extensão `.zip` sozinha não prova malware. Esta ferramenta não substitui investigação profissional.

## Estrutura

```text
app.jsx                Interface React
style.css              Aparência e layout responsivo
analyzer.js            Leitura MIME, regras e relatório
email-input.js         Entrada de texto, cabeçalhos e bytes de EML
html-reader.js         Extração de texto e URLs do HTML
content-signals.js     Expressões e normalização dos termos
analysis-worker.js     Execução da análise fora da interface
worker-client.js       Cancelamento e limite de tempo
samples.js             Duas mensagens fictícias
*.test.js              Testes de regras, regressões e robustez
evaluation/            Corpus sintético, fontes reais e avaliação reproduzível
python/                Versão inicial em Python e Tkinter
index.html             Entrada da página
package.json           Comandos e dependências
```

Os comentários no código resumem cada função. Os 47 testes automatizados da versão web cobrem pontuação, cabeçalhos genéricos e dobrados, entidades HTML, multipart divergente, bytes de EML, anexos, relatório completo, cancelamento, HTML malformado e os 12 casos sintéticos da avaliação. A versão Python mantém seus 7 testes.

O relatório inclui assunto, remetente, Reply-To, autenticação declarada, URLs, anexos MIME, nomes citados no corpo, informações ausentes e versão das regras. Links ficam desarmados no Markdown exportado.

## Avaliação com 20 mensagens

Em 07/12/2026 foram usados 8 e-mails reais do [Phishing Pot](https://github.com/rf-peixoto/phishing_pot), 8 ataques sintéticos e 4 controles legítimos sintéticos. O critério definido antes das alterações foi pontuação >= 3 para encaminhar um ataque à revisão e < 3 para os controles. Os IDs, fontes por commit e SHA-256 estão em `evaluation/sources.json`.

| Grupo | Versão 1.1 | Versão 1.2 |
| --- | --- | --- |
| Reais sinalizados | 1/8 | 6/8 |
| Ataques sintéticos sinalizados | 2/8 | 8/8 |
| Controles mantidos em baixo risco | 4/4 | 4/4 |

Dois falsos negativos permanecem: falsa atualização Ledger (R06, 2 pontos) e restituição fiscal com PDF (R08, 0 pontos). A seleção é pequena, manual e foi usada para ajustar as regras; **18/20 expectativas atendidas não representa 90% de acurácia no mundo real**, nem uma validação independente. Seria necessário outro conjunto, sem ajustes nas regras durante a avaliação, para medir generalização.

`npm test` verifica regressões de implementação e não substitui a medição dos falsos negativos. Para repetir os 20 casos:

```sh
npm run corpus:download
npm run test:corpus
```

O primeiro comando baixa apenas os oito EML fixados do GitHub para `evaluation/.cache/`, verifica seus hashes e não executa conteúdo nem acessa links das mensagens. O segundo salva `results.json` nessa pasta e mostra inclusive as falhas conhecidas; é um avaliador, não um teste de CI que declara todos os casos aprovados. Os corpos reais não são republicados neste projeto. O acervo de origem declara licença CC BY-NC 4.0; consulte a licença do Phishing Pot para reutilização das amostras.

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
