# Tecnologia — Cena Blumenau

Canivete suíço de ferramentas para dev, em `tecnologia.cenablumenau.com.br`.
Site estático, sem backend, sem custo: tudo roda no navegador do visitante,
nada é enviado para nenhum servidor.

## Ferramentas (15 iniciais + 7 extras = 22)

| Ferramenta | Página | O que faz |
|---|---|---|
| Formatador de JSON | `tools/json.html` | Formata, minifica e valida JSON, com mensagem de erro |
| Decodificador JWT e Base64 | `tools/jwt.html` | Decodifica header/payload do JWT (com `exp`), Base64 encode/decode |
| Gerador UUID, senha e hash | `tools/gerador.html` | UUID v4, senha forte configurável, SHA-256 e MD5 |
| Conversor de timestamp | `tools/timestamp.html` | Epoch ↔ data, em America/Sao_Paulo e UTC |
| Formatador de SQL | `tools/sql.html` | Palavras-chave em maiúsculas + indentação (Postgres / SQL Server) |
| Testador de Regex | `tools/regex.html` | Live highlight, grupos, flags, explicação em PT |
| Comparador de texto | `tools/diff.html` | Diff por linha, lado a lado |
| JSON ↔ CSV | `tools/jsoncsv.html` | Converte nos dois sentidos, com download |
| Parser de Cron | `tools/cron.html` | Explica em PT, próximas 5 execuções |
| Gerador de link de WhatsApp | `tools/whatsapp.html` | wa.me com mensagem pronta |
| URL encode/decode | `tools/url.html` | Encode/decode + quebra de query |
| Conversor de case | `tools/case.html` | camel, Pascal, snake, kebab, UPPER_SNAKE, Title |
| Markdown preview | `tools/markdown.html` | Renderiza Markdown ao vivo, copia HTML |
| JSON → SQL INSERT | `tools/sqlinsert.html` | Gera INSERTs com escape |
| Gerador de QR Code | `tools/qrcode.html` | QR offline, baixa PNG (lib MIT local) |
| Mural privado | `mural.html` | Recado ou desenho cifrado no link, sem conta e sem servidor |
| Biblioteca de prompts | `tools/prompts.html` | Prompts pessoais, abertos, sem senha e sem servidor |
| Papel de parede ASCII | `tools/ascii-wallpaper.html` | Matrix, ondas, estrelas e ruído em caracteres, em tela cheia ou PNG |
| Cartão de escambo | `tools/escambo.html` | Protótipo de cartão de troca direta em link ou QR, com cifra opcional |
| Validador de CPF e CNPJ | `tools/cpf-cnpj.html` | Confere dígitos verificadores de CPF/CNPJ e gera números só para teste |
| JSON → TypeScript e Python | `tools/json-tipos.html` | Gera interface TypeScript e TypedDict Python a partir de um JSON |
| Gerador de Pix (BR Code) | `tools/pix.html` | Monta o Pix copia-e-cola (chave, nome, cidade, valor, descrição) com CRC16 correto |

A home (`index.html`) tem busca com atalho `/`, chips de categoria, favoritos salvos em localStorage e contador de resultados.

## Mural privado (`mural.html`)

Recado cifrado no link, sem conta e sem servidor. O texto e o desenho são
cifrados no navegador (AES-GCM 256 + PBKDF2-SHA-256) e viajam no fragmento do
link, que o navegador não envia ao servidor. Ninguém vê o recado nem liga o
recado a quem escreveu. As decisões e os limites estão em `MURAL.md`.

## Testar localmente

```bash
cd tecnologia-cenablumenau
python3 -m http.server 8000
# abrir http://localhost:8000/
```

Ou, sem servidor: abrir `index.html` direto no navegador (os caminhos são
relativos; o SHA-256 do gerador precisa de HTTPS ou localhost para funcionar,
o MD5 funciona em qualquer contexto).

Testes das funções puras (requer Node.js):

```bash
node tests/run.js
```

Opcional, para checar a sintaxe dos scripts:

```bash
node --check assets/json.js assets/jwt.js assets/gerador.js assets/timestamp.js assets/sql.js assets/regex.js assets/diff.js assets/jsoncsv.js assets/cron.js assets/whatsapp.js assets/url.js assets/case.js assets/markdown.js assets/sqlinsert.js assets/qrcode-tool.js assets/cpfcnpj.js assets/favs.js assets/jsontipos.js assets/pix.js
```

## Sitemap

`sitemap.xml` é mantido à mão: tem a home (`/`), `mural.html` e todas as
`tools/*.html`. Ao criar uma ferramenta nova em `tools/`, acrescente a linha
`<url><loc>https://tecnologia.cenablumenau.com.br/tools/<arquivo>.html</loc></url>`
no sitemap; `404.html` fica fora.

`node tests/run.js` confere que o sitemap bate com os arquivos (`tests/sitemap.test.js`):
ferramenta sem sitemap ou URL no sitemap sem arquivo faz o teste falhar.

## Publicar no GitHub Pages (subdomínio)

No ar em `https://tecnologia.cenablumenau.com.br/`, servido pelo GitHub Pages a
partir da branch `main` (root) do repositório
`<usuario>/tecnologia-cenablumenau`.

- Domínio: arquivo `CNAME` na raiz com `tecnologia.cenablumenau.com.br`.
- DNS: no Registro.br, `CNAME  tecnologia  →  <usuario>.github.io`.
- Para publicar uma mudança: commit e push na `main`; o Pages reconstrói sozinho.
- Conferir `https://tecnologia.cenablumenau.com.br/`, `/mural.html` e cada ferramenta.

## Segurança / privacidade

- Nenhuma ferramenta envia dados para fora: JSON, JWT, senhas e hashes são
  processados 100% no navegador.
- JWT: só decodificação — a assinatura **não** é verificada aqui e o segredo
  nunca deve ser colado.
- MD5: só para checagem legada. Para senha, use bcrypt/argon2 no servidor.
- QR Code: biblioteca `qrcode-generator` (MIT, kazuhikoarase) vendida localmente em `assets/qrcode.min.js` — funciona offline, sem CDN.
- Pix (BR Code): o payload é montado no navegador com CRC16; nada sai da máquina. Nome e cidade saem sem acento, truncados em 25 e 15 caracteres (descrição em 40). Confira o recebedor no app do banco antes de pagar.
- Design: referências IT-Tools, ToolCove, CyberChef, DevToys e fjordtools (ver `50-ferramentas.md`).
