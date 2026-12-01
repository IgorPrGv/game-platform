import { ArgumentsHost, Catch, HttpException, type ExceptionFilter } from '@nestjs/common';
import type { Request, Response } from 'express';
import { DomainError } from './domain-error.js';
import { RequestValidationException } from './request-validation.exception.js';

const domainStatus = {
  NotFound: 404,
  Conflict: 409,
  Forbidden: 403,
  Unauthorized: 401,
  Invalid: 400,
  Unavailable: 503,
};

const problems: Record<number, [code: string, title: string, detail: string]> = {
  400: ['validation_failed', 'Validation failed', 'Um ou mais campos são inválidos.'],
  401: ['unauthenticated', 'Unauthorized', 'A sessão é inválida ou expirou.'],
  403: ['forbidden', 'Forbidden', 'Acesso negado.'],
  404: ['not_found', 'Not found', 'Recurso não encontrado.'],
  409: ['invalid_state', 'Conflict', 'Operação incompatível com o estado atual.'],
  429: ['rate_limited', 'Too many requests', 'Limite de requisições excedido.'],
  503: ['offers_unavailable', 'Service unavailable', 'O feed de ofertas está indisponível.'],
  501: ['not_implemented', 'Not implemented', 'Esta rota ainda não foi implementada.'],
  500: ['internal_error', 'Internal server error', 'Ocorreu um erro interno.'],
};

const detailsByCode: Record<string, string> = {
  invalid_credentials: 'Usuário, e-mail ou senha inválidos.',
  username_taken: 'O nome de usuário já está em uso.',
  email_taken: 'O e-mail já está em uso.',
};

@Catch()
export class ProblemFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    if (response.headersSent) {
      response.end();
      return;
    }

    const domainError = exception instanceof DomainError ? exception : undefined;
    const status = domainError
      ? domainStatus[domainError.kind]
      : exception instanceof HttpException
        ? exception.getStatus()
        : 500;
    const [code, title, detail] =
      problems[status] ??
      (status >= 500
        ? problems[500]
        : ['request_failed', 'Request failed', 'Não foi possível concluir a solicitação.']);

    response
      .status(status)
      .type('application/problem+json')
      .json({
        type: 'about:blank',
        title,
        status,
        code: domainError?.code ?? code,
        detail: detailsByCode[domainError?.code ?? code] ?? detail,
        requestId: request.id,
        ...(exception instanceof RequestValidationException && { errors: exception.errors }),
      });
  }
}
