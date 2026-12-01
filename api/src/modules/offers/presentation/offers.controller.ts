import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiContract } from '../../../shared/http/api-contract.js';
import * as s from '../../../shared/http/contract-schemas.js';

import { OffersService } from '../application/offers.service.js';

const offersQuery = s.pagination.extend({ sort: z.enum(['rating', 'discount']).default('rating') });
const steamAppParams = z.strictObject({ steamAppID: s.steamAppID });

@ApiTags('offers')
@Controller()
export class OffersController {
  constructor(private readonly offers: OffersService) {}

  @Get('offers')
  @ApiContract({
    access: 'public',
    response: s.offersPage,
    implemented: true,
    errors: {
      400: 'Dados inválidos (validation_failed).',
      503: 'Ofertas indisponíveis (offers_unavailable).',
    },
  })
  listOffers(@Query({ schema: offersQuery }) query: z.infer<typeof offersQuery>) {
    return this.offers.list(query);
  }

  @Get('offers/:steamAppID')
  @ApiContract({ access: 'public', response: s.offer, errors: [400, 404], implemented: true })
  getOffer(@Param({ schema: steamAppParams }) { steamAppID }: z.infer<typeof steamAppParams>) {
    return this.offers.get(steamAppID);
  }
}
