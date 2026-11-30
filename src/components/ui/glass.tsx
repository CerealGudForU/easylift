// Liquid-glass panel for the floating tab bar and workout pill: a real blur of what's
// behind it, a faint tint, a hairline rim and a brighter top edge. On Android the blur
// needs the content behind to be wrapped in a <BlurTargetView ref={target}> that is
// passed here (see tab-glass.tsx); without one Android shows the tint only.
import { BlurView } from 'expo-blur';
import type { ComponentRef, ReactNode, RefObject } from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { useScheme } from '@/theme';

/** What a BlurTargetView ref points at. */
export type GlassTarget = ComponentRef<typeof View>;

type Props = Omit<ViewProps, 'style' | 'children'> & {
  target?: RefObject<GlassTarget | null>;
  radius: number;
  intensity?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

export function Glass({ target, radius, intensity = 45, style, children, ...rest }: Props) {
  const dark = useScheme() === 'dark';
  const tint = dark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.45)';
  const rim = dark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.08)';
  return (
    <View {...rest} style={[{ borderRadius: radius, overflow: 'hidden' }, style]}>
      <BlurView
        style={StyleSheet.absoluteFill}
        intensity={intensity}
        tint={dark ? 'dark' : 'light'}
        blurMethod="dimezisBlurViewSdk31Plus"
        {...(target ? { blurTarget: target } : {})}
      />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} />
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: rim }]}
      />
      <View pointerEvents="none" style={[styles.shine, { left: radius / 2, right: radius / 2 }]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  shine: { position: 'absolute', top: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.35)' },
});
