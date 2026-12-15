import type { Tour } from '../domain/types';
import seed from './seed/pilotTours.json';

// MVP: Touren kommen gebündelt mit der App. Später: Sync aus Supabase in den lokalen Cache.
export const pilotTours: Tour[] = seed.tours as unknown as Tour[];
