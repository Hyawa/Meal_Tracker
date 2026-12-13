import { Capacitor } from '@capacitor/core';
import type { Repositories } from '@/data/types';
import { createWebRepositories } from '@/data/web/repositories';
import { withTimeout } from '@/lib/async';

const SQLITE_TIMEOUT_MS = 12_000;

let cached: Repositories | null = null;
let pending: Promise<Repositories> | null = null;

async function createRepositories(): Promise<Repositories> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { createSqliteRepositories } = await import('@/data/sqlite/repositories');
      return await withTimeout(
        createSqliteRepositories(),
        SQLITE_TIMEOUT_MS,
        'O SQLite nativo não respondeu a tempo.',
      );
    } catch (error) {
      console.error('SQLite indisponível, usando armazenamento web como contingência.', error);
    }
  }
  return createWebRepositories();
}

export function getRepositories(): Promise<Repositories> {
  if (cached) return Promise.resolve(cached);
  if (!pending) {
    pending = createRepositories().then((repositories) => {
      cached = repositories;
      return repositories;
    });
  }
  return pending;
}

/** Usado apenas em testes. */
export function resetRepositoriesCache(): void {
  cached = null;
  pending = null;
}
