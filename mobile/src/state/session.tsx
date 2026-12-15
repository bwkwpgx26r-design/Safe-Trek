import { createContext, useContext, useState, type ReactNode } from 'react';
import type { DailyCheckInput, UserProfile } from '../domain/types';

/** Flüchtiger Zustand zwischen Screens. Dauerhaft gespeichert wird nur in SQLite. */
interface Session {
  draftProfile: UserProfile;
  setDraftProfile: (p: UserProfile) => void;
  check: DailyCheckInput | null;
  checkId: number | null;
  setCheck: (c: DailyCheckInput, id: number | null) => void;
}

export const emptyProfile: UserProfile = {
  comfortWalkMinutes: null, maxAscentMeters: null, maxInclinePercent: null, pauseEveryMinutes: null, pauseDurationMinutes: null,
  needsSeating: null, needsToilet: null, heatSensitivity: null, exitDistancePreference: null, companionMode: null, emergencyContacts: [],
};

const Ctx = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [draftProfile, setDraftProfile] = useState<UserProfile>(emptyProfile);
  const [check, setCheckState] = useState<DailyCheckInput | null>(null);
  const [checkId, setCheckId] = useState<number | null>(null);
  return (
    <Ctx.Provider value={{ draftProfile, setDraftProfile, check, checkId, setCheck: (c, id) => { setCheckState(c); setCheckId(id); } }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error('SessionProvider fehlt');
  return s;
}
