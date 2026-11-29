import { Controller, Get, HttpStatus, Res, VERSION_NEUTRAL } from '@nestjs/common';
import type { Response } from 'express';
import { CheckHealth } from '../application/check-health.js';

@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  constructor(private readonly checkHealth: CheckHealth) {}

  @Get()
  async getHealth(@Res({ passthrough: true }) response: Response) {
    if (await this.checkHealth.isHealthy()) {
      return { status: 'ok' };
    }

    response.status(HttpStatus.SERVICE_UNAVAILABLE);
    return { status: 'degraded', mongo: 'down' };
  }
}
