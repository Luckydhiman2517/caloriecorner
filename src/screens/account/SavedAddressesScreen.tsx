import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  deleteAddress,
  listAddresses,
  setDefaultAddress,
} from '../../api/account';
import { errorMessage } from '../../api/errors';
import type { Address } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import {
  Badge,
  BottomBar,
  Button,
  ConfirmDialog,
  Icon,
  Screen,
  ScreenHeader,
  Text,
  Toast,
  type IconName,
} from '../../components';
import { useNav, useParams } from '../../navigation/types';
import { addressDetail, addressLabel } from '../../state/addresses';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { type } from '../../theme/type';
import { FormError } from '../onboarding/FormError';
import { PLACES, type Place } from '../onboarding/places';
import { goBackOr, InlineLink } from './parts';

const LABEL_ICONS: Record<Address['label'], IconName> = {
  home: 'home',
  work: 'briefcase',
  other: 'pin',
};

/** Shown when opened from the screens index with nobody signed in. */
const SAMPLE: Address[] = [
  {
    id: 'sample-1',
    label: 'home',
    flat: 'Flat 402, Sunrise Apartments',
    landmark: 'Near BDA Complex',
    isDefault: true,
    ...PLACES.hsr,
    location: { latitude: PLACES.hsr.latitude, longitude: PLACES.hsr.longitude },
  },
  {
    id: 'sample-2',
    label: 'work',
    flat: 'Floor 3, Tech Park',
    landmark: null,
    isDefault: false,
    ...PLACES.koramangala,
    location: {
      latitude: PLACES.koramangala.latitude,
      longitude: PLACES.koramangala.longitude,
    },
  },
];

/** The saved address as a Place, for the Confirm address screen. */
const placeOf = (a: Address): Place => ({
  placeName: a.placeName,
  addressLine: a.addressLine,
  city: a.city ?? '',
  pincode: a.pincode ?? '',
  latitude: a.location?.latitude ?? 0,
  longitude: a.location?.longitude ?? 0,
});

/**
 * Saved addresses (Account → Saved addresses). No design board; built from
 * the account parts:
 * - the list, default first (GET /users/me/addresses)
 * - Deliver here → PATCH /users/me/addresses/:id { isDefault: true }
 * - Edit → Confirm address in edit mode (flat, landmark, Home/Work/Other)
 * - Delete → asks first, then DELETE /users/me/addresses/:id
 * - Add new address → Location, then back here
 */
export default function SavedAddressesScreen() {
  const nav = useNav();
  const params = useParams<'SavedAddresses'>();
  const { status, refreshMe } = useAuth();
  const signedIn = status === 'signedIn';
  const [addresses, setAddresses] = useState<Address[] | null>(
    signedIn ? null : SAMPLE,
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(params?.notice ?? null);
  const [deleting, setDeleting] = useState<Address | null>(null);
  const loadedOnce = useRef(false);

  /** The first load shows the food loader; refreshes on return are quiet. */
  const load = useCallback(async (silent: boolean) => {
    try {
      const r = await listAddresses({ silent });
      setAddresses(r.addresses);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!signedIn) {
        return;
      }
      load(loadedOnce.current);
      loadedOnce.current = true;
    }, [signedIn, load]),
  );

  // A notice handed back by Confirm address ("Address added.").
  useEffect(() => {
    if (params?.notice) {
      setNotice(params.notice);
    }
  }, [params?.notice]);
  useEffect(() => {
    if (!notice) {
      return;
    }
    const id = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(id);
  }, [notice]);

  const deliverHere = async (a: Address) => {
    if (!signedIn) {
      return;
    }
    setError(null);
    try {
      await setDefaultAddress(a.id);
      await load(true);
      setNotice(`We'll deliver to ${addressLabel(a)} from now on.`);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const remove = async (a: Address) => {
    setDeleting(null);
    if (!signedIn) {
      return;
    }
    setError(null);
    try {
      const r = await deleteAddress(a.id);
      setAddresses(r.addresses);
      setNotice('Address deleted.');
      refreshMe({ silent: true }).catch(() => {}); // saved-address count
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const edit = (a: Address) =>
    nav.navigate('LocationConfirm', {
      place: placeOf(a),
      returnTo: 'SavedAddresses',
      address: a,
    });

  return (
    <Screen
      header={
        <ScreenHeader
          title="Saved addresses"
          backLabel="Back to account"
          onBack={() => goBackOr(nav, 'Account')}
        />
      }
      footer={
        <BottomBar>
          <Button
            label="Add new address"
            left={<Icon name="plus" size={20} color="#FFFFFF" />}
            onPress={() =>
              nav.navigate('Location', { returnTo: 'SavedAddresses' })
            }
            style={styles.add}
          />
        </BottomBar>
      }
      floating={
        notice ? (
          <Toast
            message={notice}
            action="OK"
            onAction={() => setNotice(null)}
            style={styles.toast}
          />
        ) : null
      }
      contentStyle={styles.main}
    >
      {error ? <FormError message={error} style={styles.error} /> : null}
      {error && !addresses ? (
        <Button
          label="Try again"
          variant="secondary"
          onPress={() => load(false)}
          style={styles.retry}
        />
      ) : null}

      {addresses && addresses.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyTile}>
            <Icon name="pin" size={28} color={colors.violetDeep} />
          </View>
          <Text style={[type.h3, styles.emptyTitle]} accessibilityRole="header">
            No saved addresses yet
          </Text>
          <Text style={[type.body, styles.emptyBody]}>
            Add one so we can show what we deliver to you.
          </Text>
        </View>
      ) : null}

      {addresses?.map(a => (
        <AddressCard
          key={a.id}
          address={a}
          onDeliverHere={() => deliverHere(a)}
          onEdit={() => edit(a)}
          onDelete={() => setDeleting(a)}
        />
      ))}

      <ConfirmDialog
        visible={!!deleting}
        icon="trash"
        title="Delete this address?"
        message={
          deleting
            ? `${addressLabel(deleting)} · ${addressDetail(deleting)} will be removed.${
                deleting.isDefault && (addresses?.length ?? 0) > 1
                  ? ' Your most recent other address becomes your delivery address.'
                  : ''
              }`
            : undefined
        }
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove(deleting)}
      />
    </Screen>
  );
}

function AddressCard({
  address: a,
  onDeliverHere,
  onEdit,
  onDelete,
}: {
  address: Address;
  onDeliverHere: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const title = addressLabel(a);
  const detail = addressDetail(a);
  return (
    <View
      style={[styles.card, a.isDefault && styles.cardDefault]}
      accessibilityLabel={`${title}${a.isDefault ? ', delivery address' : ''}`}
    >
      <View style={styles.cardTop}>
        <View style={[styles.tile, a.isDefault && styles.tileDefault]}>
          <Icon
            name={LABEL_ICONS[a.label] ?? 'pin'}
            size={20}
            color={colors.violetDeep}
          />
        </View>
        <View style={styles.flex}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{title}</Text>
            {a.isDefault ? <Badge label="Delivering here" tone="kcal" /> : null}
          </View>
          <Text style={styles.flat}>{a.flat}</Text>
          <Text style={styles.line}>
            {a.placeName}, {a.addressLine}
          </Text>
          {a.landmark ? (
            <Text style={styles.line}>Landmark: {a.landmark}</Text>
          ) : null}
        </View>
      </View>
      <View style={styles.actions}>
        <InlineLink
          label="Edit"
          icon="pencil"
          accessibilityLabel={`Edit ${title}: ${detail}`}
          onPress={onEdit}
        />
        <InlineLink
          label="Delete"
          icon="trash"
          color={colors.ink2}
          accessibilityLabel={`Delete ${title}: ${detail}`}
          onPress={onDelete}
        />
        {a.isDefault ? null : (
          <InlineLink
            label="Deliver here"
            accessibilityLabel={`Deliver to ${title}: ${detail}`}
            onPress={onDeliverHere}
            style={styles.deliverHere}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  main: { paddingTop: 12, paddingHorizontal: 20, gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  error: { marginTop: 0 },
  retry: { marginTop: 4 },
  add: { gap: 8 },
  toast: { marginHorizontal: 16, marginBottom: 16 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
  },
  cardDefault: { borderColor: colors.violet },
  cardTop: { flexDirection: 'row', gap: 14, padding: 16, paddingBottom: 12 },
  tile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.lilac,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileDefault: { backgroundColor: colors.violetMist },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    minHeight: 24,
  },
  title: { ...ff('body', 600), fontSize: 16, lineHeight: 22, color: colors.ink },
  flat: {
    marginTop: 4,
    ...ff('body', 500),
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  line: { marginTop: 2, fontSize: 13, lineHeight: 18, color: colors.ink2 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  deliverHere: { marginLeft: 'auto' },
  empty: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 16 },
  emptyTile: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.violetMist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { marginTop: 16, textAlign: 'center' },
  emptyBody: { marginTop: 6, textAlign: 'center' },
});
