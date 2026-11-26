import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { colors, shadows } from '../theme/colors';
import { ff } from '../theme/fonts';
import { type } from '../theme/type';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/**
 * "Are you sure?" dialog: Ink scrim, white card (r24), an icon tile, H3
 * title, a short line of body copy, then the confirm button (primary) over
 * Cancel (secondary). Tapping the scrim, Cancel or the Android back button
 * closes it without doing anything.
 */
export function ConfirmDialog({
  visible,
  icon,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  icon?: IconName;
  title: string;
  message?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <View style={styles.root}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={cancelLabel}
          onPress={onCancel}
          style={[StyleSheet.absoluteFill, styles.scrim]}
        />
        <View
          style={styles.card}
          accessibilityViewIsModal
          accessibilityRole="alert"
        >
          {icon ? (
            <View style={styles.iconTile}>
              <Icon name={icon} size={24} color={colors.violetDeep} />
            </View>
          ) : null}
          <Text style={[type.h3, styles.title]} accessibilityRole="header">
            {title}
          </Text>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <Button label={confirmLabel} onPress={onConfirm} style={styles.confirm} />
          <Button
            label={cancelLabel}
            variant="secondary"
            onPress={onCancel}
            style={styles.cancel}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  scrim: { backgroundColor: colors.scrim },
  card: {
    width: '100%',
    maxWidth: 360,
    padding: 24,
    borderRadius: 24,
    backgroundColor: colors.surface,
    alignItems: 'center',
    boxShadow: shadows.e2,
  },
  iconTile: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.violetMist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { marginTop: 14, textAlign: 'center' },
  message: {
    marginTop: 6,
    ...ff('body', 400),
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink2,
    textAlign: 'center',
  },
  confirm: { alignSelf: 'stretch', marginTop: 22 },
  cancel: { alignSelf: 'stretch', marginTop: 10 },
});
