'use client';

import { useEffect, useState } from 'react';
import type { DeparturesResponse, PayloadTypeKeys } from './lib/types';
import { PAYLOAD_CONFIGS, PayloadTypes } from './lib/types';
import DepartureList from './components/DepartureList';
import DepartureTypeDropdown from './components/DepartureTypeDropdown';
import Loading from './components/Loading';

const distanceBetween = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDifference = toRadians(lat2 - lat1);
  const longitudeDifference = toRadians(lon2 - lon1);
  const haversine =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(longitudeDifference / 2) ** 2;

  return 6_371_000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
};

export default function Home() {
  const [departures, setDepartures] = useState<DeparturesResponse | null>(null);
  const [departureType, setDepartureType] = useState<PayloadTypeKeys>(PayloadTypes.BIBI_LEAVE);
  const [isLocationResolved, setIsLocationResolved] = useState(false);

  useEffect(() => {
    const useDefaultLocation = (error?: GeolocationPositionError) => {
      if (error) {
        console.warn('Unable to determine location; defaulting to Bibi:', error.message);
      }
      setIsLocationResolved(true);
    };

    if (!navigator.geolocation) {
      useDefaultLocation();
      return;
    }

    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          const nearestConfig = Object.values(PAYLOAD_CONFIGS).reduce((nearest, candidate) =>
            distanceBetween(coords.latitude, coords.longitude, candidate.lat, candidate.lon) <
            distanceBetween(coords.latitude, coords.longitude, nearest.lat, nearest.lon)
              ? candidate
              : nearest
          );
          setDepartureType(nearestConfig.key);
          setIsLocationResolved(true);
        },
        useDefaultLocation,
        { maximumAge: 300_000, timeout: 10_000 }
      );
    } catch (error) {
      console.warn('Unable to determine location; defaulting to Bibi:', error);
      setIsLocationResolved(true);
    }
  }, []);

  useEffect(() => {
    if (!isLocationResolved) return;

    const fetchDepartures = async () => {
      try {
        const response = await fetch(`/api/departures?type=${departureType}`);
        const data = await response.json();
        setDepartures(data);
      } catch (error) {
        console.error('Error fetching departures:', error);
      }
    };

    fetchDepartures();
    const interval = setInterval(fetchDepartures, 20000);

    return () => clearInterval(interval);
  }, [departureType, isLocationResolved]);

  if (!departures) {
    return <Loading />;
  }

  return (
    <div className="flex min-h-screen max-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex min-h-screen w-full max-w-3xl flex-col items-center px-8 py-8 bg-white dark:bg-black">
        <DepartureTypeDropdown value={departureType} onChange={setDepartureType} />
        <hr className="my-4 w-full border-zinc-200 dark:border-zinc-800" />
        <DepartureList departures={departures} />
      </main>
    </div>
  );
}
