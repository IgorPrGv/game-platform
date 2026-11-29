import { Controller, Get, HttpStatus, Res, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import { jsonResponse } from '../../../shared/http/api-contract.js';
import { CheckHealth } from '../application/check-health.js';

@ApiTags('health')
@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  constructor(private readonly checkHealth: CheckHealth) {}

  @Get()
  @jsonResponse(200, z.strictObject({ status: z.literal('ok') }), 'MongoDB disponível.')
  @jsonResponse(
    503,
    z.strictObject({ status: z.literal('degraded'), mongo: z.literal('down') }),
    'MongoDB indisponível.',
  )
  async getHealth(@Res({ passthrough: true }) response: Response) {
    if (await this.checkHealth.isHealthy()) {
      return { status: 'ok' };
    }

    response.status(HttpStatus.SERVICE_UNAVAILABLE);
    return { status: 'degraded', mongo: 'down' };
  }
}
