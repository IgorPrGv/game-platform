# Validações no ambiente AWS

Resultado das verificações da seção 10 da [Arquitetura de nuvem](02-arquitetura-nuvem.md), feitas com um recurso de cada tipo, apagado em seguida.

## Ambiente

| Item               | Valor                                                       |
| ------------------ | ----------------------------------------------------------- |
| Conta              | Própria, no plano gratuito, com crédito                     |
| Região             | us-east-1                                                   |
| Acesso             | Usuário IAM com MFA; terminal por `aws login`, sem chave    |
| Papéis IAM         | Podem ser criados: um por componente                        |
| Cota de EC2        | 5 vCPUs em instâncias padrão                                |
| Cota do Lambda     | 10 execuções simultâneas na conta                           |
| Instâncias aceitas | Entre outras, `t3.micro` e `t3.small`                       |
| Orçamento          | Mensal de US$ 20, sem contar créditos, avisos em 50% e 100% |

## Resultados

| #   | Verificação                                         | Resultado | Observação                                                                |
| --- | --------------------------------------------------- | --------- | ------------------------------------------------------------------------- |
| 1   | EC2 com perfil de instância e acesso por SSM        | Passou    | `t3.small` com Amazon Linux 2023; comandos por SSM, sem SSH               |
| 2   | Bucket com OAC, CloudFront e função de visualização | Passou    | Rota do SPA devolve `index.html`; acesso direto ao S3 devolve 403         |
| 3   | DNS do Elastic IP como origem HTTP na porta 80      | Passou    | O cabeçalho secreto chega à origem                                        |
| 4   | Elastic IP após parar e iniciar                     | Passou    | Mesmo endereço; o serviço volta sozinho                                   |
| 5   | Lambda com papel próprio e gatilho do S3            | Passou    | `POST` pré-assinado aciona a função. Ver ressalva abaixo                  |
| 6   | SQS com DLQ                                         | Passou    | A mensagem vai à DLQ depois de 3 recebimentos                             |
| 7   | DynamoDB com índice e TTL                           | Passou    | Consulta pelo índice `feed-rating`                                        |
| 8   | EventBridge                                         | Passou    | O agendamento executa a função; `rate(6 hours)` aceito                    |
| 9   | SNS com e-mail confirmado                           | Pendente  | A assinatura foi criada; falta confirmar o e-mail                         |
| 10  | NAT temporário e endpoint de gateway do S3          | Passou    | Sem o NAT, a sub-rede privada fica sem internet e continua acessando o S3 |
| 11  | ECR: `push` e `pull`                                | Passou    | Ver ressalva abaixo                                                       |
| 12  | SSM `SecureString`                                  | Passou    | Lido pela instância com o perfil                                          |
| 13  | Região                                              | Passou    | 6 zonas de disponibilidade                                                |
| 14  | `sharp` na Lambda                                   | Passou    | Pacote linux-x64 em `nodejs24.x`                                          |
| 15  | Cookie de sessão pelo CloudFront                    | Passou    | A API recebe o cookie; o 404 da API chega ao navegador sem ser trocado    |

Também passaram: regra do grupo de segurança com a lista de prefixos do CloudFront (o acesso direto ao Elastic IP fica bloqueado), alarme com recuperação automática da instância, `content-length-range` do `POST` pré-assinado (arquivo acima do limite recebe 400) e chamada à CheapShark a partir de uma Lambda fora da VPC.

## Restrições encontradas

| Restrição                                                                                                                       | Tratamento                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| A conta não permite reservar concorrência: com o limite total de 10, a reserva deixaria menos que o mínimo de 10 não reservadas | A `offers-ingest` não reserva concorrência. Ela roda a cada 6 horas e só move o ponteiro depois de gravar todos os itens                       |
| A cota de 5 vCPUs comporta a API e o Mongo em `t3.small` (4 vCPUs), mas não mais instâncias da API                              | A evolução com balanceador e várias instâncias exige pedir aumento de cota antes                                                               |
| No Windows, o `docker login` no ECR falha ao guardar o token no cofre de credenciais                                            | Fazer o `push` com um `DOCKER_CONFIG` temporário, que guarda o token em arquivo e é apagado em seguida. O script de implantação precisa disso  |
| Um envio feito poucos minutos depois de criar o gatilho do S3 não gerou evento; os envios seguintes geraram                     | Depois de um `apply` que cria ou muda o gatilho, esperar alguns minutos antes de testar. Envio sem resposta cai no tratamento de mídia vencida |
