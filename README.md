# Tecnologia — Cena Blumenau

Canivete suíço de ferramentas para dev, em `tecnologia.cenablumenau.com.br`.
Site estático, sem backend, sem custo: tudo roda no navegador do visitante,
nada é enviado para nenhum servidor.

## Ferramentas (v1 + Fase 2 = 15)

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

A home (`index.html`) tem busca com atalho `/`, chips de categoria, favoritos salvos em localStorage e contador de resultados.

## Testar localmente

```bash
cd ~/workspace/tecnologia-cenablumenau
python3 -m http.server 8000
# abrir http://localhost:8000/
```

Ou, sem servidor: abrir `index.html` direto no navegador (os caminhos são
relativos; o SHA-256 do gerador precisa de HTTPS ou localhost para funcionar,
o MD5 funciona em qualquer contexto).

Testes das funções puras:

```bash
node --check assets/json.js assets/jwt.js assets/gerador.js assets/timestamp.js assets/sql.js assets/regex.js assets/diff.js assets/jsoncsv.js assets/cron.js assets/whatsapp.js assets/url.js assets/case.js assets/markdown.js assets/sqlinsert.js assets/qrcode-tool.js
node /tmp/teste-hub-fase2.js   # harness de testes da Fase 2
```

## Publicar no GitHub Pages (subdomínio)

Ainda **não está no ar** — estes são os passos, sem inventar que já foi feito:

1. Criar um repositório novo no GitHub (ex.: `schmidtdeko/tecnologia-cenablumenau`)
   e subir o conteúdo desta pasta na branch `main`.
2. Em Settings → Pages, ativar o GitHub Pages a partir da branch `main` (root).
3. Criar o arquivo `CNAME` na raiz do repo com exatamente:
   ```
   tecnologia.cenablumenau.com.br
   ```
4. No Registro.br, no DNS de `cenablumenau.com.br`, adicionar:
   ```
   CNAME  tecnologia  →  schmidtdeko.github.io
   ```
   (o domínio principal já usa os 4 registros A do GitHub Pages; o
   subdomínio usa só esse CNAME.)
5. Aguardar a propagação do DNS e ativar o HTTPS em Settings → Pages
   (o GitHub emite o certificado sozinho, grátis).
6. Conferir `https://tecnologia.cenablumenau.com.br/` e cada ferramenta.

## Segurança / privacidade

- Nenhuma ferramenta envia dados para fora: JSON, JWT, senhas e hashes são
  processados 100% no navegador.
- JWT: só decodificação — a assinatura **não** é verificada aqui e o segredo
  nunca deve ser colado.
- MD5: só para checagem legada. Para senha, use bcrypt/argon2 no servidor.
- QR Code: biblioteca `qrcode-generator` (MIT, kazuhikoarase) vendida localmente em `assets/qrcode.min.js` — funciona offline, sem CDN.
- Design: referências IT-Tools, ToolCove, CyberChef, DevToys e fjordtools (ver `50-ferramentas.md`).
