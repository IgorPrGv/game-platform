import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import type { Params } from 'nestjs-pino';
import type { SessionRequest } from '../auth/roles.guard.js';
import { ORIGIN_HEADER } from '../auth/origin.guard.js';

export const httpLogger: Params = {
  pinoHttp: {
    genReqId(request, response) {
      const cloudFrontId = request.headers['x-amz-cf-id'];
      const requestId =
        typeof cloudFrontId === 'string' && /^[\w+/=-]{1,256}$/.test(cloudFrontId)
          ? cloudFrontId
          : randomUUID();
      response.setHeader('X-Request-Id', requestId);
      return requestId;
    },
    customAttributeKeys: { reqId: 'requestId' },
    customProps(request) {
      return { requestId: request.id };
    },
    customSuccessObject(request, _response, value) {
      const { route, user } = request as SessionRequest;
      return { ...value, route: route?.path, userId: user?.id ?? null };
    },
    customErrorObject(request, _response, _error, value) {
      const { route, user } = request as SessionRequest;
      // The completion log contains the status and correlation ID without exception internals.
      return {
        res: value.res,
        responseTime: value.responseTime,
        route: route?.path,
        userId: user?.id ?? null,
      };
    },
    wrapSerializers: false,
    serializers: {
      req: (request: Request) => ({ method: request.method }),
      res: (response: { statusCode: number }) => ({ statusCode: response.statusCode }),
    },
    redact: [
      'req.headers.cookie',
      'req.headers.authorization',
      `req.headers["${ORIGIN_HEADER}"]`,
      'res.headers["set-cookie"]',
      'password',
      '*.password',
      'req.body.password',
    ],
  },
};
