/**
 * Which screen the station shows: sign-in, choosing the station of this device, or the station
 * at the door. The simulator's panel floats over all of them while there is no real camera.
 */
import { useCallback, useState } from 'react';
import type { StationRef, StationSession } from '@/application/ports';
import { LoginScreen } from './screens/LoginScreen';
import { SimulatorPanel } from './screens/SimulatorPanel';
import { StationScreen } from './screens/StationScreen';
import { StationSetupScreen } from './screens/StationSetupScreen';
import { useStation } from './hooks/station-context';

export function App() {
  const { station, simulator } = useStation();
  const [session, setSession] = useState<StationSession | null>(() => station.session.current());
  const [stationRef, setStationRef] = useState<StationRef | null>(() => station.setup.current());

  const signOut = useCallback(() => {
    setSession(null);
    void station.session.signOut();
  }, [station]);

  const changeStation = useCallback(() => {
    station.setup.reset();
    setStationRef(null);
  }, [station]);

  let screen;
  if (!session) screen = <LoginScreen onSignedIn={setSession} />;
  else if (!stationRef)
    screen = <StationSetupScreen session={session} onChosen={setStationRef} onSignOut={signOut} />;
  else
    screen = (
      <StationScreen stationRef={stationRef} onSignOut={signOut} onChangeStation={changeStation} />
    );

  return (
    <>
      {screen}
      {simulator && session && stationRef ? <SimulatorPanel controls={simulator} /> : null}
    </>
  );
}
