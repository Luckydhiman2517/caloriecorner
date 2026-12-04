import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { listAddresses } from '../api/account';
import type { Address } from '../api/types';
import { useAuth } from '../auth/AuthProvider';

const LABELS: Record<Address['label'], string> = {
  home: 'Home',
  work: 'Work',
  other: 'Other',
};

export const addressLabel = (a: Address) => LABELS[a.label] ?? 'Delivery';

/** "HSR Layout Sector 2, Bengaluru" */
export const addressLine = (a: Address) =>
  a.city ? `${a.placeName}, ${a.city}` : a.placeName;

/** "Flat 402, Sunrise Apartments · HSR Layout Sector 2" */
export const addressDetail = (a: Address) =>
  [a.flat, a.placeName].filter(Boolean).join(' · ');

/**
 * The signed-in user's default delivery address (GET /users/me/addresses,
 * default first). Re-fetched, quietly, each time the screen comes into view
 * (so a new default chosen on Location shows on return) and when the number
 * of saved addresses changes. undefined while it first loads; null before
 * sign-in or when there is none.
 */
export function useDefaultAddress(): Address | null | undefined {
  const { status, me } = useAuth();
  const [address, setAddress] = useState<Address | null | undefined>(
    undefined,
  );
  const key =
    status === 'signedIn' && me
      ? `${me.user.id}:${me.onboarding.savedAddresses}`
      : null;

  useFocusEffect(
    useCallback(() => {
      if (!key) {
        setAddress(null);
        return;
      }
      let live = true;
      listAddresses({ silent: true }).then(
        r => {
          if (live) {
            setAddress(
              r.addresses.find(a => a.isDefault) ?? r.addresses[0] ?? null,
            );
          }
        },
        () => {}, // keep what is shown
      );
      return () => {
        live = false;
      };
    }, [key]),
  );

  return address;
}
