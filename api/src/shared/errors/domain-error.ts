export type DomainErrorKind =
  'NotFound' | 'Conflict' | 'Forbidden' | 'Unauthorized' | 'Invalid' | 'Unavailable';

export class DomainError extends Error {
  constructor(
    readonly kind: DomainErrorKind,
    readonly code?: string,
  ) {
    super(kind);
  }
}
