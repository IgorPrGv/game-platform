import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { format, resolveConfig } from 'prettier';
import { z } from 'zod';
import { openApiSchema } from '../shared/http/api-contract.js';
import { responseSchemas } from '../shared/http/contract-schemas.js';
import { mediaResult } from './media-result.js';

const check = process.argv.includes('--check');

async function writeContract(path: string, document: object, formatted = false) {
  const file = new URL(path, import.meta.url);
  const rawJson = `${JSON.stringify(document, null, 2)}\n`;
  const filepath = fileURLToPath(file);
  const json = formatted
    ? await format(rawJson, { ...(await resolveConfig(filepath)), filepath })
    : rawJson;

  if (!check) {
    await writeFile(file, json);
    return;
  }

  if ((await readFile(file, 'utf8')) !== json) {
    throw new Error(`Contrato desatualizado em ${path}. Execute npm run contracts:generate.`);
  }
}

// The contract generator creates the real app without opening a socket or connecting to MongoDB.
Object.assign(process.env, {
  NODE_ENV: 'test',
  API_HOST: '127.0.0.1',
  API_PORT: '3000',
  MONGO_URL: 'mongodb://127.0.0.1/game_platform',
  JWT_SECRET: 'local-contract-signing-key-not-for-production',
  ORIGIN_SECRET: 'contract-generation',
});
const { createApp } = await import('../create-app.js');
const app = await createApp({ logging: false });

try {
  const config = new DocumentBuilder()
    .setTitle('Plataforma Distribuída de Jogos')
    .setVersion('1.0.0')
    .addCookieAuth('session', { type: 'apiKey' }, 'session')
    .build();
  const document = SwaggerModule.createDocument(app, config, {
    operationIdFactory: (_controller, method) => method,
  });
  document.components = {
    ...document.components,
    schemas: {
      ...document.components?.schemas,
      ...Object.fromEntries(
        Object.entries(responseSchemas).map(([name, schema]) => [name, openApiSchema(schema)]),
      ),
    },
  };
  await writeContract('../../openapi.json', document);
  await writeContract(
    '../../../docs/contracts/media-result.schema.json',
    z.toJSONSchema(mediaResult, { target: 'draft-2020-12' }),
    true,
  );
} finally {
  await app.close();
}
