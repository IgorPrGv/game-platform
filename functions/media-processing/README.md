# Processamento de imagens

A Lambda recebe notificações S3 `ObjectCreated:Post` para `quarantine/{purpose}/{mediaId}`. Ela aceita JPEG e PNG de até 5 MiB, até 10.000 pixels por lado e até 16 megapixels. A imagem mantém o formato e é gravada na orientação correta, sem metadados. A miniatura é JPEG e cabe em 320 × 320 pixels sem ampliar a imagem.

O resultado `ready` ou `rejected` é validado antes de seguir para `moderation-results`. A função grava uma cópia privada do resultado em `quarantine/results/{purpose}/{mediaId}.json` antes de remover o upload. Se o envio ao SQS falhar, a próxima execução pode reenviar o mesmo resultado sem processar a imagem outra vez. O resultado privado segue a regra de expiração de `quarantine/`, de um dia na AWS. A função usa a ETag do evento, quando presente, para detectar substituições do objeto de origem.

## Testar

Na raiz do repositório, com Node 24:

```bash
npm --prefix functions ci
npm --prefix functions run typecheck
npm --prefix functions test
npm --prefix functions run build:media
```

O comando de testes também valida as mensagens contra `docs/contracts/media-result.schema.json`. Para executar apenas essa verificação, use `npm --prefix functions run test:media-contract`.

A função exporta `handler` em `functions/media-processing/dist/index.cjs`. Para uma invocação manual no Compose, suba os emuladores, envie um JPEG ou PNG para a chave de quarentena no bucket local e chame o handler com um evento sintético:

```bash
node --env-file=.env --input-type=module <<'JS'
import { handler } from './functions/media-processing/dist/index.cjs';

await handler({
  Records: [{
    eventName: 'ObjectCreated:Post',
    s3: {
      bucket: { name: process.env.S3_BUCKET },
      object: { key: 'quarantine/avatar/6730c0a1f0d898f00ceae98d' },
    },
  }],
});
JS
```

No caso válido, confira a imagem e a miniatura no S3 e a mensagem `ready` no SQS. Use um novo `mediaId` para testar outro upload.

## Empacotar para AWS

O build usa o runtime `nodejs24.x` e o artefato `index.cjs` com handler `index.handler`. Inclua o Sharp e as suas dependências nativas no ZIP, instaladas para Linux x64 com glibc:

```bash
npm --prefix functions run build:media
stage=$(mktemp -d)
cp functions/package.json functions/package-lock.json "$stage/"
cp functions/media-processing/dist/index.cjs "$stage/"
npm --prefix "$stage" ci --omit=dev --os=linux --cpu=x64 --libc=glibc
(cd "$stage" && zip -qr media-processing.zip index.cjs node_modules)
printf '%s\n' "$stage/media-processing.zip"
```

Configure `S3_BUCKET` e `SQS_QUEUE_URL` na Lambda. O papel precisa de `s3:GetObject` e `s3:DeleteObject` para os uploads em quarentena, `s3:PutObject` para `quarantine/results/*` e `media/*`, e permissão `s3:ListBucket` no bucket para distinguir chaves ausentes de erros de autorização. A fila requer `sqs:SendMessage`. A integração com Rekognition fica para a tarefa de moderação opcional.
