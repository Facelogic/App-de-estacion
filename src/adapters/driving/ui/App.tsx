/**
 * Which screen the station shows: sign-in, choosing the station of this device, its menu, or
 * the station at the door. The simulator's panel floats over all of them while there is no real camera.
 */
import { useCallback, useState } from 'react';
import type { StationRef, StationSession } from '@/application/ports';
import type { StationService } from '@/domain/station/station-service';
import { LoginScreen } from './screens/LoginScreen';
import { SimulatorPanel } from './screens/SimulatorPanel';
import { StationMenuScreen } from './screens/StationMenuScreen';
import { StationScreen, type DoorStart } from './screens/StationScreen';
import { StationSetupScreen } from './screens/StationSetupScreen';
import { useStation } from './hooks/station-context';

export function App() {
  const { station, simulator } = useStation();
  const [session, setSession] = useState<StationSession | null>(() => station.session.current());
  const [stationRef, setStationRef] = useState<StationRef | null>(() => station.setup.current());

  // A device that restarts by itself goes on with its service; otherwise, the menu.
  const [service, setService] = useState<StationService | null>(() => station.service.current());
  const [start, setStart] = useState<DoorStart | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const forgetService = useCallback(() => {
    setService(null);
    setStart(null);
    setMenuOpen(false);
  }, []);

  const signedIn = useCallback(
    (next: StationSession) => {
      forgetService();
      setSession(next);
    },
    [forgetService],
  );

  const signOut = useCallback(() => {
    forgetService();
    setSession(null);
    void station.session.signOut();
  }, [station, forgetService]);

  const changeStation = useCallback(() => {
    station.setup.reset();
    forgetService();
    setStationRef(null);
  }, [station, forgetService]);

  const chooseService = useCallback(
    (next: StationService, first: DoorStart | null = null) => {
      station.service.choose(next);
      setService(next);
      setStart(first);
      setMenuOpen(false);
    },
    [station],
  );

  const backToDoor = useCallback(() => {
    setStart(null);
    setMenuOpen(false);
  }, []);

  let screen;
  if (!session) screen = <LoginScreen onSignedIn={signedIn} />;
  else if (!stationRef)
    screen = <StationSetupScreen session={session} onChosen={setStationRef} onSignOut={signOut} />;
  else if (!service || menuOpen)
    screen = (
      <StationMenuScreen
        stationRef={stationRef}
        current={service}
        onService={chooseService}
        onBack={service ? backToDoor : null}
        onChangeStation={changeStation}
        onSignOut={signOut}
      />
    );
  else
    screen = (
      <StationScreen
        stationRef={stationRef}
        service={service}
        start={start}
        onMenu={() => setMenuOpen(true)}
        onSignOut={signOut}
      />
    );

  return (
    <>
      {screen}
      {simulator && session && stationRef ? <SimulatorPanel controls={simulator} /> : null}
    </>
  );
}
