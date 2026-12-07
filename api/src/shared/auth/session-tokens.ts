import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { CookieOptions } from 'express';
import { z } from 'zod';

export const SESSION_SECONDS = 3600;
export const SESSION_COOKIE = 'session';

export const sessionCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  path: '/api',
};

const role = z.enum(['player', 'dev']);
export const sessionClaims = z.object({
  sub: z.string().regex(/^[a-f\d]{24}$/i),
  roles: z.array(role).nonempty(),
  exp: z.number().int(),
});

export type SessionRole = z.infer<typeof role>;

@Injectable()
export class SessionTokens {
  constructor(private readonly jwt: JwtService) {}

  issue(id: string, roles: SessionRole[]) {
    return this.jwt.signAsync({ sub: id, roles });
  }

  async verify(token: string) {
    try {
      const payload: unknown = await this.jwt.verifyAsync(token);
      const parsed = sessionClaims.safeParse(payload);
      return parsed.success ? { id: parsed.data.sub, roles: parsed.data.roles } : undefined;
    } catch {
      return undefined;
    }
  }
}
