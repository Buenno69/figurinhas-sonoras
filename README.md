# Figurinhas Sonoras — site de verdade, para hospedar

Site público de figurinhas com som para WhatsApp, igual ao modelo do
`luizflb.com.br/figurinhas/`: qualquer pessoa entra, ouve as figurinhas,
vota nas próximas e cria a sua. O dono aprova (ou reprova) no Painel.

**Não é um link do Muse e não é uma página estática:** este é um servidor
de verdade (Node.js + Express + SQLite), com banco de dados compartilhado.
O envio de um visitante aparece para o dono e para os outros visitantes.

## O que o site faz

- **Galeria:** figurinhas publicadas, com busca, categorias
  (meme, bordão, novela, anime, futebol, bicho, trend, outro), ordenação
  (mais votadas / mais recentes / mais ouvidas) e toque para ouvir o trecho.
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
  vídeo a uma figurinha enviada só com link, e editar as configurações
  (link do canal do WhatsApp, Instagram, preço da prioritária, chave Pix).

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
- PIN do dono: o padrão é `1234`. Para trocar, rode assim:
  `OWNER_PIN=meu-pin-novo npm start`
  (no Windows PowerShell: `$env:OWNER_PIN="meu-pin-novo"; npm start`)

## Primeira figurinha de exemplo

O site já vem com a figurinha **“Arreia a mão na minha cara”** publicada
como exemplo, mas **sem o arquivo de vídeo** — o arquivo não acompanha o
código por direitos do vídeo original.

Para colocar o vídeo dela:

1. Baixe o arquivo `Arreia a mão na minha cara.mp4` da coleção
   “Backup de memes em vídeos para edições de vídeos #1” no Archive.org:
   https://archive.org/details/Memes-Em-Videos-Para-Edicoes
   (na lista de arquivos, procure por “Arreia a mão na minha cara.mp4”;
   o link direto de download é
   `https://archive.org/download/Memes-Em-Videos-Para-Edicoes/Arreia%20a%20m%C3%A3o%20na%20minha%20cara.mp4`)
2. No site, entre no **Painel do dono** com o PIN, encontre a figurinha
   “Arreia a mão na minha cara” e use a opção de anexar o vídeo — ou
   simplesmente crie a figurinha de novo em **Criar figurinha** fazendo
   upload desse arquivo, e depois publique no Painel.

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
   - `OWNER_PIN` = um PIN só seu (ex.: `4821`) — **não deixe `1234`**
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
3. Publique a figurinha “Arreia a mão na minha cara” com o vídeo
   (passo “Primeira figurinha de exemplo” acima).
4. Coloque o endereço público na bio do Instagram (@mattheus_bueno) e
   poste o link no canal do WhatsApp.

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
│   └── uploads/         # vídeos enviados (não vai para o Git)
└── data/
    └── figurinhas.db    # banco SQLite (criado na 1ª execução)
```

## API (resumo)

- `GET /api/settings` — configurações públicas
- `GET /api/stickers?status=published|voting&sort=votes|recent|plays`
- `POST /api/stickers` — multipart: `title, creatorHandle, category, framing, sourceUrl, startSec, endSec, priority, video` (arquivo)
- `POST /api/stickers/:id/vote` — `{ voterKey }`
- `POST /api/stickers/:id/play` — conta uma audição
- `POST /api/stickers/:id/request-priority`
- `POST /api/owner/login` — `{ pin }` → `{ token }`
- `GET /api/owner/stickers` — header `x-owner-token`
- `POST /api/owner/stickers/:id/moderate` — `{ decision: publicar | rejeitar | confirmarPrioridade | excluir }`
- `POST /api/owner/stickers/:id/attach` — multipart com `video`
- `POST /api/owner/settings` — `{ channelUrl, instagramHandle, priorityPrice, pixKey, siteName }`
