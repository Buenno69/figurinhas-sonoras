# Figurinhas Sonoras — site de verdade, para hospedar

Site público de figurinhas com som para WhatsApp, igual ao modelo do
`luizflb.com.br/figurinhas/`: qualquer pessoa entra, ouve as figurinhas,
vota nas próximas e cria a sua. O dono aprova (ou reprova) no Painel.

**Não é um link do Muse e não é uma página estática:** este é um servidor
de verdade (Node.js + Express + SQLite), com banco de dados compartilhado.
O envio de um visitante aparece para o dono e para os outros visitantes.

## O que mudou no redesign

- A página inicial agora tem cara de canal de figurinhas: hero com o
  alto-falante verde, botões do canal e do Instagram, e estatísticas
  (publicadas, votos, plays, em votação).
- Seções na ordem: **Mais compartilhadas** (top 6), **Galeria** com
  chips de categoria, **Em votação agora** na home (com botão de votar),
  **Como funciona** e **Criar figurinha**.
- A figurinha de exemplo “Arreia a mão na minha cara” agora vem **com
  o vídeo incluso** e toca de verdade na galeria.
- Figurinha publicada sem vídeo **não aparece** na galeria — nada de
  card com “Ver link original” no lugar do vídeo. Em votação, sem
  vídeo, aparece só um placeholder “Vídeo em breve” com o link
  original em texto pequeno.

## Enquadramento visual e fila prioritária em destaque

- **Enquadramento:** no formulário de criar, em vez de uma lista
  suspensa, há 3 cartões visuais para tocar e escolher —
  **Quadrado** (1:1, o formato clássico da figurinha), **Vertical**
  (9:16, vídeo de celular em pé) e **Original** (mantém o formato
  do vídeo). O cartão escolhido fica com borda verde e um ✓. O
  formato escolhido aparece no card da figurinha em português.
- **Fila prioritária:** agora ela aparece em destaque dentro do
  formulário de criar, numa caixa amarela/verde com o preço
  (**R$ 1,99 via Pix**), a explicação (“não quer esperar a votação
  de 48h? Sai no canal no mesmo dia, sem depender dos votos”), os
  passos 1-2-3 (pague o Pix, marque a opção, o dono confirma e
  publica), a chave Pix com botão de copiar e um botão grande
  **“Quero a fila prioritária”** — nada de checkbox pequeno no fim
  do formulário. A aba “Fila prioritária” tem a mesma explicação,
  os passos, a chave Pix e a lista de quem está na fila agora.

## Abrir essa figurinha no canal

Cada figurinha publicada mostra no card a data de publicação
(DD/MM HH:MM), a duração do trecho (ex.: 2,0 s), os
compartilhamentos (↗ 24,4 mil), os votos (♥ 7,4 mil) e os plays —
e, quando o dono já ligou a postagem, um botão verde
**“Abrir essa figurinha no canal”**, que abre aquela postagem
específica dentro do canal do WhatsApp. Sem link, o card mostra
só “Ainda não postada no canal” — nunca um botão que não leva a
lugar nenhum. Há também um botão **“Compartilhar no WhatsApp”**,
que abre o WhatsApp com a figurinha pronta para mandar e conta
+1 no contador de compartilhamentos.

**Importante: não existe postagem automática no canal.** O
WhatsApp não tem uma API oficial para um site postar num canal.
O fluxo é manual, igual ao do site de referência:

1. Aprove a figurinha no **Painel do dono** (botão Publicar).
2. Abra o WhatsApp no celular e **poste o vídeo no canal**
   (é só mandar o vídeo lá, com o som e o @ de quem criou).
3. Na postagem que acabou de sair no canal, toque em
   **Compartilhar / Copiar link** e copie o link daquela postagem
   (ele começa com `https://whatsapp.com/channel/...`).
4. Volte no site, entre no **Painel do dono**, encontre a
   figurinha e cole esse link no campo
   **“Link da postagem no canal”** e clique em **Salvar link**.
5. Pronto: o botão “Abrir essa figurinha no canal” aparece no
   card dela e abre direto aquela postagem no WhatsApp.

## O que o site faz

- **Galeria:** figurinhas publicadas, com busca, chips de categoria
  em português (Meme, Bordão, Novela, Anime, Futebol, Bicho, Trend,
  Outro), ordenação (mais votadas / mais recentes / mais ouvidas) e
  toque no botão de play para ouvir o trecho. Cada card mostra
  data de publicação, duração, compartilhamentos, votos e plays,
  o botão “Abrir essa figurinha no canal” (quando o dono ligou a
  postagem) e o botão “Compartilhar no WhatsApp”. Só aparece na
  galeria figurinha com vídeo tocável — publicada sem vídeo não aparece.
- **Mais compartilhadas:** no topo da página, as 6 figurinhas mais
  votadas e ouvidas, com selo de posição (#1, #2, #3...).
- **Em votação agora:** na página inicial, com contagem regressiva de
  48h e botão de votar direto, sem precisar abrir outra aba.
- **Criar figurinha:** a pessoa cola o link do vídeo (TikTok, Instagram
  Reels ou YouTube Shorts) **ou** envia o arquivo de vídeo, coloca título,
  @, categoria, trecho de início/fim (máximo 10 segundos) e enquadramento
  (quadrado / vertical / original). O envio vai para a **votação por 48h**,
  não direto para a galeria.
- **Votação:** lista de figurinhas em votação, um voto por pessoa por
  figurinha, ranking e contagem regressiva de 48h.
- **Fila prioritária (opcional, paga):** R$ 1,99 via Pix. A chave Pix
  aparece no site com botão de copiar. O pedido fica “pendente” até o
  dono confirmar o pagamento no Painel.
- **Painel do dono:** login com PIN, aprovar/publicar na galeria,
  rejeitar, excluir, confirmar pagamento da fila prioritária, anexar
  vídeo a uma figurinha enviada só com link, colar o link da postagem
  no canal (“Abrir essa figurinha no canal”), e editar as
  configurações (link do canal do WhatsApp, Instagram, preço da
  prioritária, chave Pix).

Configuração inicial já embutida:

- Canal do WhatsApp: https://whatsapp.com/channel/0029Vb9WRbGFCCoSPksdaJ28
- Instagram: @mattheus_bueno
- Fila prioritária: R$ 1,99
- Chave Pix (pública, para receber os pagamentos): charutinhoxd6@gmail.com

## Rodar no seu computador (teste)

Pré-requisito: Node.js 22 ou mais novo.

```bash
cd figurinhas-sonoras-site
npm install
npm start
```

Abra http://localhost:3000

- O banco SQLite é criado em `data/figurinhas.db` (primeira execução).
- Os vídeos enviados ficam em `public/uploads/`.
- PIN do dono: defina o seu com a variável `OWNER_PIN` antes de rodar:
  `OWNER_PIN=meu-pin-novo npm start`
  (no Windows PowerShell: `$env:OWNER_PIN="meu-pin-novo"; npm start`)

## Primeira figurinha de exemplo

O site já vem com a figurinha **“Arreia a mão na minha cara”** publicada
como exemplo, **com o arquivo de vídeo incluído**:
`public/uploads/arreia-a-mao-na-minha-cara.mp4` (9,6 segundos, vai para
o Git junto com o código). Ela já toca na galeria e aparece em
“Mais compartilhadas”.

Se o seu site no ar foi criado antes dessa versão, não precisa fazer
nada: ao reiniciar, o servidor liga sozinho esse arquivo à figurinha
que estava sem vídeo (migração automática na inicialização).

## Publicar na internet de graça (Render)

Você vai precisar de: uma conta no GitHub (grátis) e uma conta no
Render (grátis, https://render.com).

### 1. Colocar o código no GitHub

1. No GitHub, crie um repositório novo (ex.: `figurinhas-sonoras`), vazio.
2. No seu computador, dentro da pasta `figurinhas-sonoras-site`, rode:
   ```bash
   git init
   git add .
   git commit -m "Figurinhas Sonoras — primeira versão"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/figurinhas-sonoras.git
   git push -u origin main
   ```
   (Troque `SEU-USUARIO` pelo seu usuário do GitHub.)

### 2. Criar o serviço no Render

1. No Render, clique em **New + → Web Service**.
2. Escolha **Build and deploy from a Git repository** e conecte o
   repositório `figurinhas-sonoras`.
3. O arquivo `render.yaml` desta pasta já deixa tudo configurado:
   nome `figurinhas-sonoras`, ambiente Node, `npm install` para instalar
   e `npm start` para rodar.
4. Em **Environment Variables**, adicione:
   - `OWNER_PIN` = um PIN só seu — **não deixe o PIN padrão**
   - `NODE_ENV` = `production`
5. Clique em **Create Web Service** e aguarde o deploy terminar.
6. O Render vai te dar um endereço público, parecido com
   `https://figurinhas-sonoras.onrender.com` — esse é o link do seu site.
   É esse link que você coloca na bio do Instagram e posta no canal.

> Atenção: no plano gratuito do Render, os arquivos enviados (vídeos) e
> o banco ficam no disco do servidor e **podem ser apagados quando o
> serviço reinicia ou é atualizado**, e o serviço “dorme” após um tempo
> sem acesso (a primeira visita depois disso demora alguns segundos).
> Para um projeto que vai crescer, o ideal depois é um disco persistente
> no Render (plano pago) ou guardar os vídeos num serviço de arquivos
> (ex.: Cloudflare R2 / S3). Para começar e testar com o público, o
> plano gratuito já funciona.

### 3. Depois de publicar

1. Abra o endereço público, entre no **Painel do dono** com o PIN que
   você definiu no Render.
2. Confira as configurações (canal, Instagram, preço R$ 1,99, Pix).
3. Confira se a figurinha “Arreia a mão na minha cara” está tocando na
   galeria (o vídeo já vem junto com o código).
4. Coloque o endereço público na bio do Instagram (@mattheus_bueno) e
   poste o link no canal do WhatsApp.

## Atualizar o site que já está no ar (nova versão)

Quando receber uma versão nova do código (um zip novo), é só repetir o
que você já fez no GitHub Desktop — o Render atualiza sozinho:

1. Baixe o zip novo e extraia (vai aparecer uma pasta
   `figurinhas-sonoras-site`).
2. No GitHub Desktop, clique em **Show in Explorer** para abrir a pasta
   do repositório clonado.
3. Copie **todos** os arquivos da pasta extraída (inclusive a pasta
   `public/uploads`, com o vídeo da figurinha de exemplo) para dentro
   da pasta do repositório, substituindo os antigos.
4. No GitHub Desktop, escreva um resumo (ex.: “Novo visual e vídeo da
   figurinha Arreia”), clique em **Commit to main** e depois em
   **Push origin**.
5. O Render detecta o push e faz o deploy sozinho em poucos minutos —
   não precisa criar o serviço de novo. Abra o endereço público e
   confira o novo visual.

> O vídeo `public/uploads/arreia-a-mao-na-minha-cara.mp4` é exceção no
> `.gitignore`: ele vai para o GitHub de propósito, para a figurinha
> tocar no site. Outros vídeos enviados pelos visitantes continuam
> fora do Git (são guardados só no servidor).

## Alternativa: Docker

Se preferir rodar com Docker:

```bash
docker build -t figurinhas-sonoras .
docker run -p 3000:3000 -e OWNER_PIN=meu-pin-novo -v $(pwd)/data:/app/data -v $(pwd)/public/uploads:/app/public/uploads figurinhas-sonoras
```

## Estrutura das pastas

```
figurinhas-sonoras-site/
├── server.js            # servidor Express + SQLite + uploads + API
├── package.json
├── render.yaml          # deploy no Render
├── Dockerfile
├── .env.example         # variáveis de ambiente
├── public/
│   ├── index.html       # página do site
│   ├── app.js           # galeria, votação, criar, painel
│   ├── style.css
│   └── uploads/         # vídeos enviados (não vão para o Git,
│                        # exceto arreia-a-mao-na-minha-cara.mp4, o
│                        # vídeo da figurinha de exemplo)
└── data/
    └── figurinhas.db    # banco SQLite (criado na 1ª execução)
```

## API (resumo)

- `GET /api/settings` — configurações públicas
- `GET /api/stickers?status=published|voting&sort=votes|recent|plays`
- `POST /api/stickers` — multipart: `title, creatorHandle, category, framing, sourceUrl, startSec, endSec, priority, video` (arquivo)
- `POST /api/stickers/:id/vote` — `{ voterKey }`
- `POST /api/stickers/:id/play` — conta uma audição
- `POST /api/stickers/:id/share` — conta um compartilhamento no WhatsApp e devolve a figurinha
- `POST /api/stickers/:id/request-priority`
- `POST /api/owner/login` — `{ pin }` → `{ token }`
- `GET /api/owner/stickers` — header `x-owner-token`
- `POST /api/owner/stickers/:id/moderate` — `{ decision: publicar | rejeitar | confirmarPrioridade | excluir }` (publicar registra a data de publicação)
- `POST /api/owner/stickers/:id/channel-link` — header `x-owner-token`, `{ channelPostUrl }` (link da postagem no canal do WhatsApp)
- `POST /api/owner/stickers/:id/attach` — multipart com `video`
- `POST /api/owner/settings` — `{ channelUrl, instagramHandle, priorityPrice, pixKey, siteName }`
