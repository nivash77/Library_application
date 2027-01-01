import { config } from '../config';
import { ApiLibraryRepository } from './apiRepository';

/**
 * The frontend talks only to the Java backend API (which reads/writes
 * MongoDB). Static seed/mock data has been removed.
 */
export function createRepository() {
  return new ApiLibraryRepository(config.apiBaseUrl);
}

export { LibraryError, SESSION_USER_ID_KEY, SESSION_ROLE_KEY } from './libraryRepository';
