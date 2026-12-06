# Figurinhas Sonoras — site de criar e votar

O público cola um link (TikTok, Reels, Shorts) ou sobe um vídeo, escolhe o trecho (até 10 s) e o enquadramento quadrado, dá um título e uma categoria e envia pra votação. A votação dura 48 horas. Você usa o **Painel do dono** (`/admin.html`), baixa as mais votadas e posta no canal. Depois de marcadas como postadas, elas ficam na **Galeria**.

## O que tem

| Página | O que faz |
|---|---|
| `/` (Galeria) | Números reais do site (publicadas, votos, vezes ouvidas, em votação) e as figurinhas já postadas, com busca, categoria e ordenação (mais votadas, recentes, ouvidas) |
| `/votar.html` | Figurinhas em votação (48 h). Um voto por pessoa por figurinha |
| `/criar.html` | Colar link ou subir vídeo, escolher o trecho (até 10 s), enquadrar (**Foco automático**, **Preencher** ou **Vídeo inteiro**, com zoom e arrastar a imagem), titular e enviar. Tudo automático, sem o dono baixar nada |
| `/admin.html` | Painel com senha: baixar, marcar como postada, editar título/categoria, ocultar, excluir |

Para cada figurinha o servidor gera um **vídeo quadrado 512×512 com som** (.mp4), um **WebP animado sem som** (até 500 KB, quando possível) e uma capa.

## Personalizar

Edite `public/config.js`: nome, frase de apresentação, link do canal do WhatsApp e seu Instagram.

## Rodar no seu computador (teste)

Precisa de Node.js 22.13 ou mais novo, ffmpeg e yt-dlp instalados.

```bash
npm install
ADMIN_PASSWORD=suasenha npm start
```

Abra http://localhost:3000. O painel fica em http://localhost:3000/admin.html.

## Colocar no ar (Render)

Este projeto precisa rodar como **Docker** (o `Dockerfile` já instala ffmpeg e yt-dlp). Se você já tem um serviço no Render que roda Node direto, ele **não** vai ter ffmpeg. Crie um serviço novo escolhendo Docker, ou troque o tipo do existente.

1. Suba os arquivos desta pasta no seu repositório do GitHub (substituindo os antigos).
2. No Render, crie um **Web Service** apontando pro repositório, com ambiente **Docker**.
3. Em *Environment*, crie a variável **`ADMIN_PASSWORD`** com uma senha forte.
4. Para **não perder as figurinhas e os votos**, adicione um **Disk** (disco persistente) montado em **`/data`**.

### Atenção: plano gratuito do Render

Segundo a documentação do Render, no plano gratuito os arquivos locais são apagados a cada reinício ou quando o serviço "dorme" (isso acontece depois de 15 minutos sem visitas), e disco persistente só existe em planos pagos. Neste projeto isso significa que **no plano gratuito as figurinhas e os votos somem**. Serve pra testar, mas não pra uso de verdade. Opções:

- Plano pago do Render com Disk em `/data`.
- Outro serviço que ofereça disco persistente (um VPS, por exemplo).

Confira os preços e limites atuais no site de cada plataforma. Além disso, converter vídeo exige CPU e memória, então planos muito pequenos podem ficar lentos.

## Limites e cuidados

- **Download por link:** usa o yt-dlp, que depende do TikTok/Instagram/YouTube. Eles mudam as regras com frequência e às vezes bloqueiam servidores. Se um link falhar, a pessoa pode subir o arquivo do vídeo. Reconstruir a imagem do Docker traz o yt-dlp mais novo.
- **Votos:** cada navegador vota uma vez por figurinha (cookie). Dá pra burlar limpando cookies ou usando aba anônima.
- **Números da página inicial:** são somados direto do banco de dados e começam em zero. Não existe nenhum número de exemplo no código.
- **Plays:** contados uma vez por visita à página, por figurinha. É uma estimativa.
- **Foco automático:** escolhe a janela com mais movimento e detalhe no trecho. Não reconhece rostos, então pode errar; é só trocar pra **Preencher** e ajustar.
- **Postar no canal é manual:** o WhatsApp não deixa o site postar sozinho. O painel te dá o arquivo pronto.
- **Formato da figurinha com som:** o painel entrega o vídeo quadrado com som e o WebP. Confira no seu WhatsApp qual formato ele aceita ao postar.
- **Limites por IP** (envios, votos, tentativas de senha) estão em `server.js`.
- Se `ADMIN_PASSWORD` não for definida, o servidor gera uma senha temporária e mostra no log a cada início.

## Ainda não incluído

- Fila prioritária paga (Pix)
- Moderação antes de entrar na votação
- Páginas de guias para o Google
