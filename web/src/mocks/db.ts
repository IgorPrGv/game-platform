import type { SessionUser } from '@/shared/api/client';
import { seedAccounts, seedOffers, type MockAccount } from './data';

const SESSION_KEY = 'mock-session';

/** Lê e grava no navegador sem quebrar quando o armazenamento estiver bloqueado. */
const storage = {
  get(): string | null {
    try {
      return globalThis.localStorage?.getItem(SESSION_KEY) ?? null;
    } catch {
      return null;
    }
  },
  set(value: string | null) {
    try {
      if (value === null) globalThis.localStorage?.removeItem(SESSION_KEY);
      else globalThis.localStorage?.setItem(SESSION_KEY, value);
    } catch {
      // Sem armazenamento, a sessão simulada dura só até recarregar a página.
    }
  },
};

function toSessionUser({ id, username, displayName, roles, avatarUrl }: MockAccount): SessionUser {
  return { id, username, displayName, roles, ...(avatarUrl && { avatarUrl }) };
}

/** Estado em memória das simulações: contas, sessão atual (o "cookie") e ofertas. */
export const mockDb = {
  accounts: structuredClone(seedAccounts),
  offers: structuredClone(seedOffers),
  sessionId: storage.get(),
  offersAvailable: true,

  reset() {
    this.accounts = structuredClone(seedAccounts);
    this.offers = structuredClone(seedOffers);
    this.offersAvailable = true;
    this.signOut();
  },

  currentUser(): SessionUser | null {
    const account = this.accounts.find(({ id }) => id === this.sessionId);
    return account ? toSessionUser(account) : null;
  },

  signIn(username: string) {
    const account = this.accounts.find((item) => item.username === username);
    if (!account) throw new Error(`Conta simulada inexistente: ${username}`);
    this.sessionId = account.id;
    storage.set(account.id);
    return toSessionUser(account);
  },

  signOut() {
    this.sessionId = null;
    storage.set(null);
  },

  findByLogin(login: string) {
    const value = login.trim().toLowerCase();
    return this.accounts.find(({ username, email }) => username === value || email === value);
  },

  register(account: Omit<MockAccount, 'id' | 'displayName' | 'roles'> & { asDev?: boolean }) {
    const created: MockAccount = {
      id: crypto.randomUUID().replaceAll('-', '').slice(0, 24),
      username: account.username.toLowerCase(),
      displayName: account.username.toLowerCase(),
      email: account.email.toLowerCase(),
      password: account.password,
      roles: account.asDev ? ['player', 'dev'] : ['player'],
    };
    this.accounts.push(created);
    return this.signIn(created.username);
  },
};
