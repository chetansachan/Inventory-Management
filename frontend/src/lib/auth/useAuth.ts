import { useSyncExternalStore } from 'react';
import { getAuthSnapshot, subscribeAuth, type AuthSnapshot } from './auth';

export function useAuth(): AuthSnapshot {
  return useSyncExternalStore(subscribeAuth, getAuthSnapshot, getAuthSnapshot);
}
