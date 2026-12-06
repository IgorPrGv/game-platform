# game-platform

Plataforma Distribuída de Jogos, projeto de Desenvolvimento de Aplicações Distribuídas.

Desenvolvedores publicam jogos; jogadores montam a biblioteca, reagem e comentam; ofertas de jogos vêm de uma API externa. Roda na AWS (CloudFront, S3, EC2, Lambda, DynamoDB, SQS), provisionada com Terraform.

## Estrutura

| Pasta        | Conteúdo                                     |
| ------------ | -------------------------------------------- |
| `api/`       | NestJS (TypeScript)                          |
| `web/`       | React + Vite                                 |
| `functions/` | Lambdas `offers-ingest` e `media-processing` |
| `infra/`     | Terraform                                    |
| `docs/`      | Arquitetura, requisitos e contratos          |
| `scripts/`   | Scripts operacionais                         |

## Começando

```
npm ci
```

## Ambiente local

Precisa de Docker com Compose. Sobe o MongoDB e os emuladores da AWS:

```
cp .env.example .env
npm run local:up
```

| Serviço    | Emula                | Endereço                |
| ---------- | -------------------- | ----------------------- |
| `mongo`    | MongoDB 8.0          | `localhost:27017`       |
| `s3`       | S3 (SeaweedFS)       | `http://localhost:8333` |
| `dynamodb` | DynamoDB Local       | `http://localhost:8000` |
| `sqs`      | SQS (ElasticMQ)      | `http://localhost:9324` |
| `init`     | Cria bucket e tabela | roda uma vez e sai      |

O serviço `init` cria o bucket `app-data` com CORS para `http://localhost:5173` e a tabela `offers` com o índice `feed-rating` e TTL em `expiresAt`. As filas `moderation-results`, `moderation-results-dlq` (após 3 recebimentos) e `media-processing-dlq` vêm de `infra/local/elasticmq.conf`. Os endereços e credenciais estão no `.env.example`.

| Comando               | Efeito                                |
| --------------------- | ------------------------------------- |
| `npm run local:up`    | Sobe e espera todos ficarem saudáveis |
| `npm run local:down`  | Para, mantendo os dados               |
| `npm run local:reset` | Para e apaga os dados (volumes)       |
| `npm run local:logs`  | Acompanha os logs                     |

Os dados ficam em volumes nomeados e as portas abrem só em `127.0.0.1`.

## Front sem a API

O `web/` roda com as respostas da API simuladas no navegador (MSW), sem Docker nem back-end:

```
npm --prefix web run dev:mock
```

| Conta      | Senha            | Papel         |
| ---------- | ---------------- | ------------- |
| `nina`     | `jogadora-teste` | jogador       |
| `cajueiro` | `dev-teste-123`  | desenvolvedor |

As contas e as ofertas simuladas estão em `web/src/mocks/data.ts`. A sessão simulada fica no armazenamento do navegador. Com a API local rodando na porta 3000, `npm --prefix web run dev` usa a API de verdade.

Os tipos do cliente vêm de `api/openapi.json`. Depois de mudar o contrato, rode `npm --prefix web run api:types`; o CI confere se estão em dia.

## Dados de demonstração local

Com Node 24, o Compose e a API em execução, rode a partir da raiz:

```bash
npm --prefix functions ci
npm --prefix functions run build:media
node --env-file=.env scripts/seed-demo.mjs
```

O seed publica **Estação Aurora** com uma capa, um ZIP de demonstração e uma entrada na biblioteca da conta jogadora. Uma segunda execução com as mesmas credenciais reaproveita as contas e o jogo.

| Conta                | Papel         |
| -------------------- | ------------- |
| `demo_aurora_dev`    | Desenvolvedor |
| `demo_aurora_player` | Jogador       |

A senha padrão das duas contas é `aurora-local-demo-2026`. Para uma instalação nova, `DEMO_PASSWORD` permite escolher outra senha. O script usa `http://127.0.0.1:3000` e aceita outro endereço de loopback em `DEMO_API_URL`. Mantenha o consumidor SQS da API ativo durante a execução.
