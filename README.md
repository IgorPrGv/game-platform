# CriarGamesCE

Plataforma de jogos na nuvem, feita para a disciplina de Desenvolvimento de Aplicações Distribuídas (UFC, 2026.2).

O CriarGamesCE junta duas ideias. Da Steam, uma vitrine de jogos para descobrir e baixar. Do Letterboxd, uma biblioteca pessoal onde cada pessoa marca o que quer jogar, o que já jogou e o que achou. A aplicação roda na AWS e usa máquinas virtuais, armazenamento de objetos e funções serverless.

## Sumário

- [O que dá para fazer](#o-que-dá-para-fazer)
- [Arquitetura](#arquitetura)
- [Tecnologias](#tecnologias)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Como rodar na sua máquina](#como-rodar-na-sua-máquina)
- [Como implantar na AWS](#como-implantar-na-aws)
- [Testes e integração contínua](#testes-e-integração-contínua)
- [Documentação](#documentação)
- [Autores](#autores)
- [Créditos e licença](#créditos-e-licença)

## O que dá para fazer

A plataforma tem duas vitrines.

- **Ofertas.** Promoções reais da Steam, com preço, desconto e nota. Uma função na nuvem busca essas ofertas a cada seis horas na API pública da [CheapShark](https://www.cheapshark.com).
- **Catálogo da comunidade.** Jogos publicados pelos próprios desenvolvedores cadastrados na plataforma.

Há dois perfis de uso, e uma mesma conta pode ter os dois.

| Perfil            | O que faz                                                                                                   |
| ----------------- | ----------------------------------------------------------------------------------------------------------- |
| **Jogador**       | Busca jogos, guarda na biblioteca (desejo, tenho, jogando, zerado), curte, comenta e baixa os jogos.        |
| **Desenvolvedor** | Publica jogos com capa, imagens e o arquivo do jogo, envia atualizações com notas e acompanha os downloads. |

Outras regras importantes:

- Toda imagem enviada passa por uma verificação antes de aparecer no site.
- O download usa um link temporário, e cada download é contado.
- Os comentários aceitam uma imagem e um nível de resposta.

As regras completas estão em [Requisitos](docs/01-requisitos.md).

## Arquitetura

![Arquitetura do CriarGamesCE na AWS](docs/imagens/arquitetura-aws.png)

O diagrama mostra o caminho das requisições, da esquerda para a direita.

**Porta de entrada.** O navegador fala só com um endereço, o do **CloudFront**, sempre com HTTPS. O CloudFront olha o caminho de cada requisição e encaminha para o lugar certo:

| Caminho    | Destino                                             |
| ---------- | --------------------------------------------------- |
| `/api/*`   | A API, numa máquina virtual (EC2)                   |
| `/media/*` | As imagens já aprovadas, no bucket `app-data` do S3 |
| o resto    | O site, que são arquivos estáticos no bucket `site` |

**Rede e máquinas virtuais.** Dentro da AWS existe uma rede privada, a VPC, dividida em duas partes. Na sub-rede pública roda a **API**, feita em NestJS dentro de um contêiner Docker. Na sub-rede privada roda o **MongoDB**, em outra EC2, sem acesso pela internet. O firewall do banco só aceita conexões vindas da API.

**Envio e download de arquivos.** Os arquivos não passam pela API. Ela só assina uma autorização temporária, e o navegador envia ou baixa o arquivo direto do **S3**. É a linha tracejada do diagrama. Assim a API não gasta memória nem banda com arquivos grandes.

**Processamento das imagens.** Quando uma imagem chega à pasta de quarentena do S3, ela dispara uma função **Lambda**. A Lambda confere se o arquivo é mesmo uma imagem, apaga os metadados (como a localização da foto) e gera uma miniatura. O resultado vai para uma fila **SQS**, e a API lê essa fila para marcar a imagem como pronta ou recusada. Desse jeito o trabalho pesado fica fora do servidor que atende o usuário, e se a API estiver fora do ar o resultado espera na fila.

**Ofertas.** O **EventBridge** chama outra Lambda a cada seis horas. Ela busca as 30 melhores ofertas da Steam na CheapShark e grava no **DynamoDB**. Cada oferta expira sozinha depois de 24 horas. A API só lê essa tabela.

**Operação.** A imagem Docker da API fica no **ECR**. As senhas ficam no **SSM Parameter Store**, e os logs, no **CloudWatch**. Toda a infraestrutura é descrita em **Terraform**, então dá para criar e apagar o ambiente inteiro com poucos comandos.

Os detalhes de cada parte estão em [Arquitetura de nuvem](docs/02-arquitetura-nuvem.md).

## Tecnologias

| Parte                     | Tecnologias                                                                             |
| ------------------------- | --------------------------------------------------------------------------------------- |
| Site (`web/`)             | React, TypeScript, Vite, Tailwind CSS, TanStack Query                                   |
| API (`api/`)              | Node.js 24, NestJS, MongoDB com Mongoose, AWS SDK                                       |
| Funções (`functions/`)    | AWS Lambda em Node.js, sharp para as imagens                                            |
| Infraestrutura (`infra/`) | Terraform, Docker                                                                       |
| Serviços da AWS           | CloudFront, S3, EC2, VPC, Lambda, SQS, DynamoDB, EventBridge, ECR, SSM, CloudWatch, IAM |
| Qualidade                 | GitHub Actions, Prettier, Commitlint                                                    |

## Estrutura do repositório

| Pasta        | O que tem                                                |
| ------------ | -------------------------------------------------------- |
| `web/`       | O site em React                                          |
| `api/`       | A API em NestJS                                          |
| `functions/` | As duas Lambdas: `media-processing` e `offers-ingest`    |
| `infra/`     | O Terraform da AWS e os emuladores para rodar localmente |
| `docs/`      | Requisitos, arquitetura, contratos e decisões            |
| `scripts/`   | Empacotamento das Lambdas e dados de demonstração        |

## Como rodar na sua máquina

### Pré-requisitos

- [Node.js](https://nodejs.org) 24 ou mais novo
- [Docker](https://www.docker.com) com Docker Compose, para o ambiente completo

Na raiz do repositório, instale as dependências:

```bash
npm ci
```

### Opção 1: só o site, sem back-end

É o jeito mais rápido de ver a interface. As respostas da API são simuladas no próprio navegador, sem Docker.

```bash
npm --prefix web ci
npm --prefix web run dev:mock
```

Abra o endereço que aparecer no terminal (normalmente `http://localhost:5173`) e entre com uma destas contas de teste:

| Conta      | Senha            | Perfil        |
| ---------- | ---------------- | ------------- |
| `nina`     | `jogadora-teste` | Jogador       |
| `cajueiro` | `dev-teste-123`  | Desenvolvedor |

### Opção 2: ambiente completo

Aqui rodam a API e o site de verdade. Os serviços da AWS são trocados por emuladores locais, então não é preciso ter conta na AWS.

1. Crie o arquivo de configuração e suba o banco e os emuladores:

   ```bash
   cp .env.example .env
   npm run local:up
   ```

   | Serviço    | O que emula              | Endereço                |
   | ---------- | ------------------------ | ----------------------- |
   | `mongo`    | MongoDB 8                | `localhost:27017`       |
   | `s3`       | S3 (SeaweedFS)           | `http://localhost:8333` |
   | `dynamodb` | DynamoDB Local           | `http://localhost:8000` |
   | `sqs`      | SQS (ElasticMQ)          | `http://localhost:9324` |
   | `init`     | Cria o bucket e a tabela | roda uma vez e sai      |

2. Em outro terminal, suba a API na porta 3000:

   ```bash
   npm --prefix api ci
   npm --prefix api run dev
   ```

3. Em mais um terminal, suba o site:

   ```bash
   npm --prefix web ci
   npm --prefix web run dev
   ```

4. Se quiser já começar com um jogo publicado, rode o script de demonstração com a API no ar:

   ```bash
   npm --prefix functions ci
   npm --prefix functions run build:media
   node --env-file=.env scripts/seed-demo.mjs
   ```

   Ele cria o jogo **Estação Aurora** e duas contas, `demo_aurora_dev` e `demo_aurora_player`, com a senha `aurora-local-demo-2026`.

Comandos úteis do ambiente local:

| Comando               | O que faz                       |
| --------------------- | ------------------------------- |
| `npm run local:up`    | Sobe tudo e espera ficar pronto |
| `npm run local:down`  | Para tudo e mantém os dados     |
| `npm run local:reset` | Para tudo e apaga os dados      |
| `npm run local:logs`  | Mostra os logs                  |

## Como implantar na AWS

A implantação precisa de uma conta na AWS, do [Terraform](https://developer.hashicorp.com/terraform) 1.10 ou mais novo e da AWS CLI. Em resumo:

1. Gerar os pacotes das Lambdas com `bash scripts/package-lambdas.sh`.
2. Criar a infraestrutura com `terraform apply`, dentro de `infra/`.
3. Publicar a imagem Docker da API no ECR e iniciar o contêiner na EC2.
4. Gerar o site com `npm run build` em `web/` e enviar para o bucket do site.
5. Abrir o endereço mostrado por `terraform output site_url`.

O passo a passo completo, com os comandos de cada etapa, está em [infra/README.md](infra/README.md).

> O arquivo `terraform.tfstate` guarda senhas geradas pelo Terraform. Ele fica fora do Git e não deve ser compartilhado.

## Testes e integração contínua

Cada parte tem os seus testes:

```bash
npm --prefix web test
npm --prefix api test
npm --prefix functions test
```

A cada Pull Request, o GitHub Actions confere a formatação, os títulos dos commits, o Terraform (`fmt` e `validate`) e roda os testes e o build do site, da API e das funções.

## Documentação

| Documento                                                  | Assunto                                          |
| ---------------------------------------------------------- | ------------------------------------------------ |
| [Requisitos](docs/01-requisitos.md)                        | O que o sistema faz, perfis e regras             |
| [Arquitetura de nuvem](docs/02-arquitetura-nuvem.md)       | Serviços da AWS, fluxos, segurança e implantação |
| [Arquitetura de software](docs/03-arquitetura-software.md) | Organização do código da API e do site           |
| [Contratos e dados](docs/04-contratos-e-dados.md)          | Rotas da API, modelo de dados e mensagens        |
| [Validações no ambiente](docs/validations.md)              | O que foi testado na AWS e os resultados         |
| [Como contribuir](docs/06-como-contribuir.md)              | Fluxo de Git, commits e Pull Requests            |

## Autores

- **Igor Pereira**: site, infraestrutura e operação na AWS
- **Luis Ferlim Lima**: API e funções Lambda

Projeto da disciplina de Desenvolvimento de Aplicações Distribuídas, Universidade Federal do Ceará, 2026.2. Professor Flávio Rubens Viana Sousa.

## Créditos e licença

Os dados de ofertas vêm da API pública da [CheapShark](https://www.cheapshark.com). Os ícones do diagrama são os [AWS Architecture Icons](https://aws.amazon.com/architecture/icons/).

Código sob a licença [MIT](LICENSE).
