import { applyDecorators, NotImplementedException } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger';
import { z } from 'zod';
import { responseSchemas } from './contract-schemas.js';

const requestIdHeader = {
  'X-Request-Id': { description: 'Identificador da requisição.', schema: { type: 'string' } },
};

const responseSchemaNames = new Map<z.ZodType, string>(
  Object.entries(responseSchemas).map(([name, schema]) => [schema, name]),
);

const errors: Record<number, string> = {
  400: 'Dados inválidos (validation_failed).',
  401: 'Sessão ausente ou expirada (unauthenticated).',
  403: 'Acesso negado (forbidden).',
  404: 'Recurso não encontrado (not_found).',
  409: 'Conflito com o estado atual (invalid_state).',
  429: 'Limite de requisições excedido (rate_limited).',
  500: 'Erro interno (internal_error).',
  501: 'Rota disponível como esboço (not_implemented).',
};

export function openApiSchema(schema: z.ZodType): SchemaObject {
  return z.toJSONSchema(schema, { target: 'openapi-3.0' }) as SchemaObject;
}

function documentedResponse(schema: z.ZodType) {
  const name = responseSchemaNames.get(schema);
  return name ? { $ref: getSchemaPath(name) } : openApiSchema(schema);
}

export function jsonResponse(status: number, schema: z.ZodType, description: string) {
  return ApiResponse({
    status,
    description,
    headers: requestIdHeader,
    content: { 'application/json': { schema: openApiSchema(schema) } },
  });
}

interface ContractOptions {
  access: 'public' | 'session' | 'dev' | 'owner' | 'author';
  status?: 200 | 201 | 204;
  response?: z.ZodType;
  errors?: Partial<Record<number, string>> | readonly number[];
  cookie?: 'set' | 'clear';
  implemented?: boolean;
}

const accessDescription = {
  public: 'Pública.',
  session: 'Requer sessão.',
  dev: 'Requer sessão com papel dev.',
  owner: 'Requer sessão do dono do recurso.',
  author: 'Requer sessão do autor.',
};

export function ApiContract(options: ContractOptions) {
  const { access, status = 200, response, cookie, implemented = false } = options;
  const responseHeaders = {
    ...requestIdHeader,
    ...(cookie && {
      'Set-Cookie': {
        description:
          cookie === 'set'
            ? 'session (HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=3600).'
            : 'Expira o cookie session.',
        schema: { type: 'string' },
      },
    }),
  };
  const failures = new Map<number, string>([
    [403, errors[403]],
    [429, errors[429]],
    [500, errors[500]],
  ]);
  if (!implemented) failures.set(501, errors[501]);
  if (access !== 'public') failures.set(401, errors[401]);
  for (const failure of Object.entries(options.errors ?? {})) {
    const status = typeof failure[1] === 'number' ? failure[1] : Number(failure[0]);
    failures.set(status, typeof failure[1] === 'string' ? failure[1] : errors[status]);
  }

  return applyDecorators(
    ApiOperation({ description: accessDescription[access] }),
    ...(access === 'public' ? [] : [ApiCookieAuth('session')]),
    ApiResponse({
      status,
      description: status === 204 ? 'Sem conteúdo.' : 'Resposta prevista pelo contrato.',
      headers: responseHeaders,
      ...(response && {
        content: { 'application/json': { schema: documentedResponse(response) } },
      }),
    }),
    ...Array.from(failures, ([status, description]) =>
      ApiResponse({
        status,
        description,
        headers: requestIdHeader,
        content: {
          'application/problem+json': { schema: { $ref: getSchemaPath('Problem') } },
        },
      }),
    ),
  );
}

export function contractStub(): never {
  throw new NotImplementedException();
}
