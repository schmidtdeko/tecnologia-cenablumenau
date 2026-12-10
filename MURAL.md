# Mural privado — decisões de projeto

Página: `mural.html` · Código: `assets/mural.js`

O pedido: um quadro secreto onde o grupo deixa recados e desenhos, e ninguém
consegue descobrir quem escreveu. Privacidade é o requisito principal; todo o
resto é consequência dele.

## A decisão

O recado **não existe em servidor**. Ele é cifrado no navegador e viaja no
fragmento do link (`mural.html#r=...`).

Por que o fragmento: o navegador não envia o fragmento na requisição HTTP. O
servidor recebe só um pedido para `/mural.html`. Não recebe o recado, nem o
tamanho dele, nem um identificador de sala.

Isso resolve o problema mais difícil de um quadro anônimo. Todo mural com banco
de dados vê o IP, o horário e o padrão de acesso de cada pessoa. Com o recado no
link, não há nada para ver.

## Como a cifra funciona

1. O recado (`texto`, `desenho`, `para quem`, `horário`) vira JSON.
2. O JSON é comprimido com gzip, quando o navegador tem `CompressionStream`.
3. Uma chave AES-GCM de 256 bits vem da senha com PBKDF2-SHA-256 e 250.000
   iterações e um salt aleatório de 16 bytes.
4. O texto cifrado, o salt, o IV e um byte de formato formam o token.
5. O token vai para o link em Base64URL: `#r=v1.<token>`.

A senha nunca é guardada, nem enviada, nem usada como semente de nada
recuperável. Ela não aparece no link.

## O que está garantido

- Sem conta, sem login, sem nome, sem e-mail. Não há campo de identidade.
- O recado e o desenho não chegam a servidor nenhum.
- O servidor não registra IP junto do recado, porque não recebe o recado.
- AES-GCM autentica a cifra: se alguém alterar um byte do link, a abertura falha.
- Senha errada e link alterado dão a mesma mensagem, sem indicar qual dos dois.
- Nada é guardado no navegador. O recado vive só no link; o link fica no histórico até você usar “Apagar o link do histórico”.

## O que não está garantido

- **Quem tem link e senha lê.** Isso é o funcionamento normal, não um defeito.
- **Metadados de rede.** O provedor e o GitHub veem que alguém abriu
  `/mural.html`, mas não veem o conteúdo nem uma sala. O `Referer` está cortado
  com `no-referrer`.
- **Captura de tela.** Nenhum site impede fotografia da tela.
- **Anonimato contra o próprio grupo.** Se só duas pessoas têm a senha, um
  recado ofensivo tem dois suspeitos. Nenhuma cifra resolve isso.
- **Tamanho do desenho.** O desenho vai no link como lista de traços, não como
  imagem: um PNG de 900 px passaria de 20.000 caracteres. Ainda assim, um
  desenho cheio de traço pode passar de 1.500 caracteres. Nesse caso o desenho
  sai do link e fica só no arquivo baixado. O link fica com o texto.

## Três jeitos de mandar o recado

- **Link.** Por volta de 300 caracteres, até ~1.500 com desenho leve. Cabe no
  WhatsApp. A senha vai por outro caminho.
- **QR.** Gerado do link, com nível de correção L acima de 400 caracteres.
  Abre o bloco e rola até ele. Serve para mostrar na tela, sem digitar nada.
- **Arquivo.** O botão “Baixar recado” grava um `.html` com o recado ainda
  cifrado, inclusive o desenho grande que não coube no link. Abre sem internet,
  pede a senha e não passa por servidor nenhum.

## Por que não um mural com banco de dados agora

Um banco de dados dá um mural fixo: todos abrem a mesma página e veem a lista.
Mas cria exatamente o registro que o pedido quer evitar. Qualquer servidor
(Cloudflare, Supabase, Firebase) guarda IP, horário e ordem de acesso. Mesmo com
cifra de ponta a ponta no conteúdo, o **padrão de horários** liga pessoas a
recados: "às 23h14 alguém postou, e só o João estava online".

Se o grupo um dia quiser o mural fixo, o caminho com menos vazamento é:

- Cloudflare Pages + D1, com cifra no navegador e uma chave de sala.
- Sem logs de acesso, sem contador de visitas, sem analytics.
- Prazo de validade nos recados, para reduzir a janela de correlação.
- Aviso claro de que o servidor ainda vê horários.

Isso é uma decisão do grupo, não uma decisão técnica. Fica documentada aqui.

## Uso

1. Abra `mural.html`.
2. Escreva, desenhe e escolha uma senha longa do grupo.
3. Copie o link e mande. Mande a senha por outro caminho.
4. Para ler, abra o link e digite a senha.
5. O botão "Apagar o link do histórico" limpa o fragmento da barra de endereço.

## Testes

```bash
node --check assets/mural.js
node /tmp/teste-mural.js   # ida e volta da cifra, senha errada, link alterado
```
