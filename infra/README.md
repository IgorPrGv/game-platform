# Infraestrutura

Terraform da plataforma na AWS. O desenho está na [Arquitetura de nuvem](../docs/02-arquitetura-nuvem.md).

## Preparação

- Terraform 1.10 ou mais novo e AWS CLI.
- Entrar na conta com `aws login --profile game-platform` (outro nome de perfil: `-var aws_profile=...`).

## Uso (dentro de `infra/`)

```
terraform init
terraform plan
terraform apply
terraform destroy
```

O NAT Gateway fica desligado. Para instalar ou manter o MongoDB: `terraform apply -var enable_nat=true`, e depois `terraform apply` para removê-lo.

## Estado

O estado é local (`terraform.tfstate`), fica fora do repositório e contém os segredos gerados: não compartilhe. Quem mantém o estado é quem executa o `apply` e o `destroy`. Quem não o tem escreve o módulo e o confere com:

```
terraform fmt -recursive
terraform init -backend=false
terraform validate
```

## Módulos

| Módulo    | Arquivo na raiz | Cria                                                                                 |
| --------- | --------------- | ------------------------------------------------------------------------------------ |
| `network` | `network.tf`    | VPC, sub-redes, rotas, endpoints de S3 e DynamoDB, grupos de segurança, NAT opcional |
| `data`    | `data.tf`       | Buckets, tabela `offers`, filas e DLQs, segredos no SSM, repositório ECR, Elastic IP |

Cada módulo novo entra em `modules/` com um arquivo de mesmo nome na raiz.
