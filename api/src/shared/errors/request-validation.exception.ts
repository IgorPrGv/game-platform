import { BadRequestException } from '@nestjs/common';

export class RequestValidationException extends BadRequestException {
  constructor(readonly errors: ReadonlyArray<{ path: string; message: string }>) {
    super();
  }
}
