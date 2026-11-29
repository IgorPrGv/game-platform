import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiContract, contractStub } from '../../../shared/http/api-contract.js';
import * as s from '../../../shared/http/contract-schemas.js';

const offersQuery = s.pagination.extend({ sort: z.enum(['rating', 'discount']).default('rating') });
const steamAppParams = z.strictObject({ steamAppID: s.steamAppID });

@ApiTags('offers')
@Controller()
export class OffersController {
  @Get('offers')
  @ApiContract({
    access: 'public',
    response: s.offersPage,
    errors: {
      400: 'Dados inválidos (validation_failed).',
      503: 'Ofertas indisponíveis (offers_unavailable).',
    },
  })
  listOffers(@Query({ schema: offersQuery }) _query: z.infer<typeof offersQuery>) {
    return contractStub();
  }

  @Get('offers/:steamAppID')
  @ApiContract({ access: 'public', response: s.offer, errors: [400, 404] })
  getOffer(@Param({ schema: steamAppParams }) _param: z.infer<typeof steamAppParams>) {
    return contractStub();
  }
}
