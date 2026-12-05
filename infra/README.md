# Infraestrutura

Terraform da plataforma na AWS. O desenho está na [Arquitetura de nuvem](../docs/02-arquitetura-nuvem.md).

## Preparação

- Terraform 1.10 ou mais novo e AWS CLI.
- Entrar na conta com `aws login --profile game-platform` (outro nome de perfil: `-var aws_profile=...`).

## Pacotes das Lambdas

Na raiz do repositório, com Node 24 e `zip`, gere os dois pacotes antes do primeiro `terraform plan` e após mudanças nas funções:

```bash
bash scripts/package-lambdas.sh
```

O Terraform lê os ZIPs de `functions/dist/lambda/` por padrão. Para usar pacotes de outro diretório, passe `-var lambda_packages_dir=/caminho/dos/zips`. O pacote de mídia inclui o Sharp para Linux x64 com glibc.

A configuração agenda a ingestão de ofertas a cada seis horas e envia os eventos `ObjectCreated:Post` de `quarantine/` para a Lambda de mídia. Um teste de plano com o provedor simulado pode ser executado com `terraform -chdir=infra test -filter=tests/serverless.tftest.hcl`, a partir da raiz, depois de gerar os ZIPs e inicializar os provedores. O teste de `compute` e `edge` (`tests/compute-edge.tftest.hcl`) não precisa dos ZIPs.

## Uso (dentro de `infra/`)

```
terraform init
terraform plan
terraform apply
terraform destroy
```

O NAT Gateway fica desligado. Para instalar ou manter o MongoDB: `terraform apply -var enable_nat=true`, e depois `terraform apply` para removê-lo.

## Primeira subida

1. `terraform apply -var enable_nat=true`. Na primeira partida, a instância do Mongo baixa o Docker e a imagem pela internet.
2. Publicar a imagem da API no ECR, a partir da raiz, no Git Bash. O token vai para um `DOCKER_CONFIG` temporário, porque no Windows o `docker login` falha ao gravar no cofre de credenciais:

   ```bash
   REPO=$(terraform -chdir=infra output -raw ecr_repository_url)
   docker build -t "$REPO:latest" api
   export DOCKER_CONFIG=$(mktemp -d)
   AUTH=$(printf 'AWS:%s' "$(aws ecr get-login-password --profile game-platform)" | base64 -w0)
   printf '{"auths":{"%s":{"auth":"%s"}}}' "${REPO%%/*}" "$AUTH" > "$DOCKER_CONFIG/config.json"
   docker push "$REPO:latest"
   rm -rf "$DOCKER_CONFIG"; unset DOCKER_CONFIG AUTH
   ```

3. Iniciar a API pela instância: `aws ssm send-command --document-name AWS-RunShellScript --instance-ids <api> --parameters 'commands=["plataforma-api"]'`, com o ID de `terraform output instance_ids`. O mesmo comando troca o contêiner depois de cada nova imagem (`plataforma-api <etiqueta>` usa outra etiqueta).
4. Publicar o front: `npm run build` em `web/`, `aws s3 sync web/dist s3://<site_bucket> --delete` e `aws cloudfront create-invalidation --distribution-id <cloudfront_distribution_id> --paths "/*"`.
5. Disparar a primeira ingestão de ofertas: `aws lambda invoke --function-name plataforma-offers-ingest --cli-binary-format raw-in-base64-out --payload '{"trigger":"manual"}' saida.json`.
6. `terraform apply` para remover o NAT.

O sistema fica em `terraform output site_url`.

## Estado

O estado é local (`terraform.tfstate`), fica fora do repositório e contém os segredos gerados: não compartilhe. Quem mantém o estado é quem executa o `apply` e o `destroy`. Quem não o tem escreve o módulo e o confere com:

```
terraform fmt -recursive
terraform init -backend=false
terraform validate
```

## Módulos

| Módulo       | Arquivo na raiz | Cria                                                                                 |
| ------------ | --------------- | ------------------------------------------------------------------------------------ |
| `network`    | `network.tf`    | VPC, sub-redes, rotas, endpoints de S3 e DynamoDB, grupos de segurança, NAT opcional |
| `data`       | `data.tf`       | Buckets, tabela `offers`, filas e DLQs, segredos no SSM, repositório ECR, Elastic IP |
| `serverless` | `serverless.tf` | Lambdas, papéis IAM, gatilhos EventBridge e S3, logs de execução                     |
| `compute`    | `compute.tf`    | EC2 da API e do MongoDB, disco de dados, papéis, backup noturno, grupo de logs       |
| `edge`       | `edge.tf`       | CloudFront, função de reescrita do SPA, OAC, políticas de leitura e CORS dos buckets |

Cada módulo novo entra em `modules/` com um arquivo de mesmo nome na raiz.
