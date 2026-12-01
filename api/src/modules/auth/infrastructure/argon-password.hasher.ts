import { Injectable } from '@nestjs/common';
import { Algorithm, hash, verify } from '@node-rs/argon2';
import type { PasswordHasher } from '../domain/user.js';

const options = { algorithm: Algorithm.Argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 };
// Use the same Argon2 cost for unknown accounts so the missing-user path still does comparable work.
const dummyHash =
  '$argon2id$v=19$m=19456,t=2,p=1$YqV+g3PaF0NMlDzfA7H4eQ$jzEmrBNwbwrR8g5kwHzuEl1+iVVpvfbML7OSD7WyGXA';

@Injectable()
export class ArgonPasswordHasher implements PasswordHasher {
  hash(password: string) {
    return hash(password, options);
  }

  verify(password: string, passwordHash = dummyHash) {
    return verify(passwordHash, password);
  }
}
