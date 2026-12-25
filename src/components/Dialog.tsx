import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { heading } from '../lib/a11y';
import { colors, radius, type } from '../theme';

type Props = { title: string; visible: boolean; onClose: () => void; children: ReactNode };

/**
 * Small centred dialog. Tapping outside or pressing Back closes it, which is easy to do by accident:
 * keep what was typed in the component that renders the Dialog, so it is still there on reopening.
 */
export function Dialog({ title, visible, onClose, children }: Props) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose} aria-label={title}>
      <Pressable accessibilityRole="button" style={styles.backdrop} onPress={onClose} accessibilityLabel={t('Close')} />
      <View style={styles.dialog}>
        {/* Scrolls when large text or the keyboard leaves too little room. */}
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text {...heading(2)} style={type.title}>
            {title}
          </Text>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)' },
  dialog: { position: 'absolute', left: 24, right: 24, top: '20%', maxHeight: '75%', backgroundColor: colors.surface, borderRadius: radius.md },
  scroll: { flexGrow: 0 },
  content: { padding: 20, gap: 14 },
});
