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

Cada categoria ativada soma 2 pontos, uma única vez:

| Categoria | O que procura |
| --- | --- |
| Domínios divergentes | Diferença entre os domínios de From e Reply-To |
| Urgência | Termos como “urgente”, “imediatamente” e “24 horas” |
| Credenciais | Menções a senha, password, credenciais ou confirmação de dados |
| Autenticação declarada | spf=fail, dkim=fail, dkim=none ou dmarc=fail nos cabeçalhos |
| Arquivos | Extensões .zip, .rar, .exe, .js, .vbs e .docm em anexos MIME ou menções Anexo: |

Classificação: 0–2 pontos = baixo; 3–5 = médio; 6–10 = alto. A pontuação é uma regra didática, **não uma probabilidade de phishing**.

Links são extraídos para inspeção, mas sua presença não soma pontos. Anexos MIME e nomes apenas mencionados no texto são apresentados separadamente.

## Privacidade e limites

- O código da aplicação processa a mensagem em memória no navegador, sem enviar seu conteúdo a APIs, gravar histórico ou usar armazenamento local.
- Os links extraídos não são abertos. HTML de e-mail não é renderizado e anexos não são executados.
- O HTML é lido por um parser que decodifica entidades e preserva texto entre tags inline. Scripts, estilos e comentários não entram no texto analisado. A extração não reproduz a aparência definida por CSS.
- A análise roda em um Web Worker, com cancelamento, limite de 8 segundos, limites de MIME e limites de complexidade de HTML. Se exceder um limite, mostra erro em vez de classificar uma análise incompleta como concluída.
- A aplicação **não valida SPF, DKIM ou DMARC**: interpreta valores declarados no arquivo. Eles podem ser forjados; `dkim=none` significa ausência de assinatura, não uma assinatura inválida.
- Não há consulta de reputação, DNS, antivírus ou investigação de infraestrutura.
- Baixo risco não garante segurança. Ausência de cabeçalhos é sinalizada como análise parcial.
- Regras por palavras geram falsos positivos e negativos. “Não compartilhe sua senha”, por exemplo, aciona a regra de credenciais.
- A extensão `.zip` sozinha não prova malware. Esta ferramenta não substitui investigação profissional.

## Estrutura

```text
app.jsx                Interface React
style.css              Aparência e layout responsivo
analyzer.js            Leitura MIME, regras e relatório
email-input.js         Entrada de texto, cabeçalhos e bytes de EML
html-reader.js         Extração de texto e URLs do HTML
analysis-worker.js     Execução da análise fora da interface
worker-client.js       Cancelamento e limite de tempo
samples.js             Duas mensagens fictícias
*.test.js              Testes de regras, regressões e robustez
python/                Versão inicial em Python e Tkinter
index.html             Entrada da página
package.json           Comandos e dependências
```

Os comentários no código resumem cada função. Os 31 testes automatizados da versão web cobrem pontuação, cabeçalhos genéricos e dobrados, entidades HTML, multipart divergente, bytes de EML, anexos, relatório completo, cancelamento e processamento de HTML malformado. A versão Python mantém seus 7 testes.

O relatório inclui assunto, remetente, Reply-To, autenticação declarada, URLs, anexos MIME, nomes citados no corpo, informações ausentes e versão das regras. Links ficam desarmados no Markdown exportado.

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
