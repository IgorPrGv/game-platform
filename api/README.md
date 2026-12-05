# API local

Com Node 24 e o MongoDB do Compose em execução, defina um segredo de assinatura local e inicie a API a partir da raiz:

```bash
export JWT_SECRET="$(node -p "require('node:crypto').randomBytes(32).toString('hex')")"
npm --prefix api ci
npm --prefix api run dev
```

Para manter as sessões válidas após reiniciar a API, guarde o valor no `.env` local ignorado pelo Git. Na AWS, use o segredo de assinatura do SSM. A API exige pelo menos 32 caracteres e um valor sem espaços.

O cookie `session` vale uma hora, usa `HttpOnly`, `Secure`, `SameSite=Strict` e fica restrito a `/api`. Para um teste com `curl` em HTTP local, copie explicitamente o par `session=...` de `Set-Cookie` para o cabeçalho `Cookie`. O logout expira o cookie do navegador. O JWT é stateless e mantém a validade original para quem já possuir uma cópia.

## Testes de autenticação

`npm --prefix api test` executa a suíte HTTP com o repositório em memória. Para exercitar também a persistência e os índices únicos, execute a suíte com a URL do MongoDB do Compose:

```bash
node --env-file=.env --input-type=module -e '
  process.env.TEST_AUTH_MONGO_URL = process.env.MONGO_URL;
  const { spawnSync } = await import("node:child_process");
  process.exitCode = spawnSync("npm", ["--prefix", "api", "test"], { stdio: "inherit" }).status ?? 1;
'
```

O teste usa um banco temporário com nome próprio e o apaga ao terminar.

## Upload de mídia

O Compose fornece `S3_ENDPOINT`, `S3_BUCKET`, `S3_FORCE_PATH_STYLE`, `SQS_ENDPOINT` e `SQS_QUEUE_URL` no `.env`. Na AWS, configure o bucket e a URL da fila e deixe os endpoints do SDK no padrão. A API consome a fila por long polling e marca uploads pendentes há 15 minutos como indisponíveis. Use `MEDIA_WORKER_ENABLED=false` para desativar o consumidor e a expiração nessa instância. O consumidor inicia desativado em `NODE_ENV=test`, salvo configuração explícita.

O cliente chama `POST /api/v1/media/uploads` com a sessão e envia o formulário multipart para a URL retornada. Acrescente o arquivo depois dos campos assinados. Consulte `GET /api/v1/media/{id}` para acompanhar o estado. Para selecionar um avatar aprovado, envie `{ "avatarMediaId": "..." }` a `PATCH /api/v1/me`.

Para rodar o teste de integração com MongoDB, SeaweedFS, ElasticMQ e a Lambda, suba o Compose e execute na raiz:

```bash
npm --prefix functions ci
npm --prefix functions run build:media
npm --prefix api run build
TEST_MEDIA_COMPOSE=true node --env-file=.env --test api/test/media.test.mjs
```

## Jogos e builds

Contas com papel `dev` podem criar um jogo, pedir um ticket de build e concluir a versão após enviar o ZIP ou APK diretamente ao S3. A API verifica o tamanho do objeto na conclusão. O jogo entra no catálogo depois que a capa, as imagens anexadas e pelo menos um build estiverem prontos.

O download requer uma entrada na coleção `library` e devolve uma URL de cinco minutos. Na AWS, o papel da API precisa de `s3:GetObjectVersion` para baixar a versão verificada do objeto e de `s3:ListBucket` para distinguir builds ausentes de erros de permissão.

Para testar o fluxo com o MongoDB e o SeaweedFS do Compose:

```bash
npm --prefix api run build
TEST_GAMES_COMPOSE=true node --env-file=.env --test api/test/games.test.mjs
```

## Suíte de integração no Compose

O job **API integration (Compose)** executa a suíte da API com MongoDB, DynamoDB Local, SeaweedFS, ElasticMQ e o bundle da Lambda de mídia. Para repetir o job na raiz do repositório com Node 24 e as portas padrão do Compose:

```bash
cp -n .env.example .env
npm --prefix api ci
npm --prefix functions ci
npm --prefix functions run build:media
npm run local:up
npm --prefix api run test:integration
```
