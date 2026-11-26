import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { errorMessage, fieldErrors } from '../../api/errors';
import { useAuth } from '../../auth/AuthProvider';
import {
  Button,
  Icon,
  Screen,
  ScreenHeader,
  Tap,
  Text,
  TextField,
  Toast,
  type IconName,
} from '../../components';
import { useNav, useParams, type RouteName } from '../../navigation/types';
import { navigateTo } from '../../navigation/types';
import { groupDigits } from '../../state/cart';
import { useGoal } from '../../state/goal';
import { colors } from '../../theme/colors';
import { ff } from '../../theme/fonts';
import { type } from '../../theme/type';
import { goBackOr, InlineLink } from './parts';

/** "  aarav   kumar " → "aarav kumar" (the server collapses spaces too). */
const tidy = (name: string) => name.trim().replace(/\s+/g, ' ');

/**
 * Edit profile (Account → Edit). There is no design board for it, so it is
 * built from the account screens' parts:
 * - Name → PATCH /users/me { name } (1–60 letters, spaces, . ' -)
 * - Mobile number → Change number (a code to the new number)
 * - Links to the screens that edit the rest of the profile.
 */
export default function EditProfileScreen() {
  const nav = useNav();
  const params = useParams<'EditProfile'>();
  const { status, me, saveProfile } = useAuth();
  const goal = useGoal();
  const signedIn = status === 'signedIn' && !!me;
  const savedName = signedIn ? me.user.name ?? '' : 'Aarav Kumar';
  const [name, setName] = useState(savedName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(params?.notice ?? null);

  // A notice handed back by Change number ("Number updated…").
  useEffect(() => {
    if (params?.notice) {
      setNotice(params.notice);
    }
  }, [params?.notice]);
  useEffect(() => {
    if (!notice) {
      return;
    }
    const id = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(id);
  }, [notice]);

  const next = tidy(name);
  const changed = next !== tidy(savedName);

  const saveName = async () => {
    if (!signedIn || !changed) {
      return;
    }
    if (!next) {
      setError('Enter your name');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveProfile({ name: next });
      setName(next);
      // Back to Account, which shows the new name straight away.
      goBackOr(nav, 'Account');
    } catch (e) {
      setError(fieldErrors(e).name ?? errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const details: {
    icon: IconName;
    label: string;
    value?: string | null;
    route: RouteName;
  }[] = [
    {
      icon: 'user',
      label: 'Body & activity',
      value: me?.summary.activityLevel ?? null,
      route: 'CompleteProfile',
    },
    { icon: 'target', label: 'Goal', value: me?.summary.goal ?? null, route: 'Goal' },
    {
      icon: 'flame',
      label: 'Daily calories',
      value: goal.hasTarget ? `${groupDigits(goal.target)} kcal` : 'No target',
      route: 'Calories',
    },
    {
      icon: 'leaf',
      label: 'Diet & allergies',
      value: me?.summary.diet?.split(' · ')[0] ?? null,
      route: 'Diet',
    },
  ];

  return (
    <Screen
      header={
        <ScreenHeader
          title="Edit profile"
          backLabel="Back to account"
          onBack={() => goBackOr(nav, 'Account')}
        />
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
      {/* Name */}
      <TextField
        label="Name"
        accessibilityLabel="Name"
        value={name}
        onChangeText={t => {
          setName(t);
          setError(null);
        }}
        placeholder="Your name"
        maxLength={60}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="done"
        onSubmitEditing={saveName}
        error={error ?? undefined}
        style={styles.input}
      />
      <Button
        label="Save name"
        disabled={!changed || !next}
        loading={saving}
        loadingLabel="Saving…"
        onPress={saveName}
        style={styles.save}
      />

      {/* Mobile number */}
      <Text style={[type.h3, styles.section]} accessibilityRole="header">
        Mobile number
      </Text>
      <View style={[styles.card, styles.phoneRow]}>
        <Icon name="mobile" size={20} color={colors.ink} />
        <View style={styles.flex}>
          <Text style={styles.rowLabel}>
            {me?.account.phoneMasked ?? '+91 98XXX XX210'}
          </Text>
          <Text style={styles.rowHint}>You sign in with this number</Text>
        </View>
        <InlineLink
          label="Change"
          accessibilityLabel="Change mobile number"
          onPress={() => nav.navigate('ChangeNumber')}
        />
      </View>

      {/* The rest of the profile */}
      <Text style={[type.h3, styles.section]} accessibilityRole="header">
        Your details
      </Text>
      <View style={styles.card}>
        {details.map((d, i) => (
          <Tap
            key={d.route}
            accessibilityRole="link"
            accessibilityLabel={d.value ? `${d.label}, ${d.value}` : d.label}
            onPress={() => navigateTo(nav, d.route)}
            style={[styles.row, i > 0 ? styles.rowBorder : null]}
          >
            <Icon name={d.icon} size={20} color={colors.ink} />
            <Text style={styles.rowLabel}>{d.label}</Text>
            {/* Always there, so the chevron stays at the right edge. */}
            <Text style={styles.rowValue} numberOfLines={1}>
              {d.value ?? ''}
            </Text>
            <Icon name="chevronRight" size={16} color={colors.ink3} />
          </Tap>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  main: { paddingTop: 12, paddingHorizontal: 20 },
  flex: { flex: 1, minWidth: 0 },
  input: { ...ff('body', 400) },
  save: { marginTop: 12 },
  section: { marginTop: 32, marginBottom: 12 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    overflow: 'hidden',
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
    paddingLeft: 16,
    paddingRight: 8,
  },
  row: {
    minHeight: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  rowLabel: { flexShrink: 0, ...ff('body', 500), fontSize: 15, color: colors.ink },
  rowHint: { fontSize: 13, lineHeight: 18, color: colors.ink3 },
  rowValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink2,
  },
  toast: { marginHorizontal: 16, marginBottom: 16 },
});
