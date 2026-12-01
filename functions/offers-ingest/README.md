# Importação de ofertas da Steam

A função busca até 30 ofertas na CheapShark a cada execução. Ela arquiva o corpo bruto no S3 e publica as ofertas e o item `META#steam` em uma transação DynamoDB. Uma falha na publicação mantém a execução anterior no DynamoDB. O índice `feed-rating` recebe as atualizações com consistência eventual.

## Executar localmente

Com Node 24, Docker Compose e o `.env` da raiz preenchido a partir de `.env.example`, execute os comandos a partir da raiz do repositório.

```bash
npm run local:up
npm --prefix functions ci
npm --prefix functions run typecheck
npm --prefix functions test
npm --prefix functions run invoke:offers
```

A invocação usa a CheapShark e os endpoints definidos no `.env`. O log informa o caminho do arquivo no bucket e quantas ofertas foram lidas e gravadas. A chave do arquivo tem resolução de um minuto em UTC. Uma nova captura no mesmo minuto usa a mesma chave.

Para empacotar a função, execute `npm --prefix functions run build`. O artefato é `offers-ingest/dist/index.cjs` dentro de `functions/`. O arquivo vai na raiz do ZIP da Lambda, com runtime `nodejs24.x` e handler `index.handler`. Na AWS, configure `S3_BUCKET` e `DYNAMODB_TABLE`. O runtime disponibiliza `AWS_REGION`, e o SDK usa as credenciais da função.
