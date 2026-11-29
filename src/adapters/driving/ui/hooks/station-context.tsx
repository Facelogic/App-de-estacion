/** The station's use cases (and the simulator's controls) for the screens, via React context. */
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { Station } from '@/application/create-station';
import type { Instant } from '@/domain/time/time';
import type { SimulatorControls } from '@/composition/station';

interface StationContextValue {
  readonly station: Station;
  readonly simulator: SimulatorControls | null;
}

const StationContext = createContext<StationContextValue | null>(null);

export function StationProvider({
  value,
  children,
}: {
  readonly value: StationContextValue;
  readonly children: ReactNode;
}) {
  return <StationContext value={value}>{children}</StationContext>;
}

export function useStation(): StationContextValue {
  const value = useContext(StationContext);
  if (!value) throw new Error('useStation is only available inside <StationProvider>.');
  return value;
}

/** The station's time, refreshed every second (and at once when the simulator moves it). */
export function useNow(): Instant {
  const { station, simulator } = useStation();
  const [now, setNow] = useState(() => station.clock.now());
  useEffect(() => {
    const tick = () => setNow(station.clock.now());
    const timer = setInterval(tick, 1000);
    const stop = simulator?.clock.subscribe(tick);
    return () => {
      clearInterval(timer);
      stop?.();
    };
  }, [station, simulator]);
  return now;
}

/** Whether the device is online. */
export function useOnline(): boolean {
  const { station } = useStation();
  return useSyncExternalStore(
    (listener) => station.connectivity.subscribe(listener),
    () => station.connectivity.isOnline(),
  );
}
