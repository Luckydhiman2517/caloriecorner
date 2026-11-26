/**
 * Delivery areas the Location screen offers. There is no map or place-search
 * provider yet (tracker D-5), so "Use my current location", search and the
 * suggestions pick from this list; LocationConfirm saves the chosen place
 * with POST /users/me/addresses.
 */
export type Place = {
  placeName: string;
  addressLine: string;
  city: string;
  pincode: string;
  latitude: number;
  longitude: number;
};

export const PLACES = {
  hsr: {
    placeName: 'HSR Layout Sector 2',
    addressLine: '27th Main, Bengaluru 560102',
    city: 'Bengaluru',
    pincode: '560102',
    latitude: 12.9116,
    longitude: 77.6474,
  },
  koramangala: {
    placeName: 'Koramangala 5th Block',
    addressLine: '80 Feet Rd, Bengaluru 560095',
    city: 'Bengaluru',
    pincode: '560095',
    latitude: 12.9352,
    longitude: 77.6245,
  },
} satisfies Record<string, Place>;

/** Where the map pin starts (the design's HSR Layout). */
export const DEFAULT_PLACE: Place = PLACES.hsr;
