import { useIsFocused } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { images } from '../../assets/images';
import { useReduceMotion } from '../../components';
import { colors } from '../../theme/colors';

/** A new photo slides in this often. */
const SLIDE_MS = 2000;

type Slide = {
  source: ImageSourcePropType;
  label: string;
  /** height ÷ width, for a photo whose food is at the top: keeps its top edge in view. */
  topRatio?: number;
};

const SLIDES: Slide[] = [
  {
    source: images.welcomeBowlHero,
    label: 'Bowl of yogurt with granola, almonds, berries and banana',
  },
  {
    source: images.welcomeEggsBlueberries,
    label: 'Punnet of blueberries and a carton of eggs',
  },
  {
    source: images.welcomeSproutsYogurt,
    label: 'Moong sprout chaat and a bowl of yogurt',
    topRatio: 2000 / 924,
  },
];

/**
 * The Welcome photos: they change by themselves every 2 seconds, can be
 * swiped, and go round. After the last photo comes a copy of the first;
 * once that fills the screen the list jumps back to the start unseen.
 */
export function WelcomePhotos() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const reduceMotion = useReduceMotion();
  const list = useRef<ScrollViewInstance>(null);
  const at = useRef(0);
  const [photo, setPhoto] = useState(0);
  const [dragging, setDragging] = useState(false);

  // Still while a finger is on it, or another screen is on top.
  const running = focused && !dragging;
  useEffect(() => {
    if (!running) {
      return;
    }
    const id = setInterval(() => {
      list.current?.scrollTo({
        x: (at.current + 1) * width,
        animated: !reduceMotion,
      });
    }, SLIDE_MS);
    return () => clearInterval(id);
  }, [running, width, reduceMotion]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { x } = e.nativeEvent.contentOffset;
    if (x >= SLIDES.length * width - 1) {
      list.current?.scrollTo({ x: 0, animated: false });
    }
    at.current = Math.round(x / width) % SLIDES.length;
    setPhoto(at.current);
  };

  return (
    <>
      <ScrollView
        ref={list}
        testID="welcome-photos"
        horizontal
        pagingEnabled
        bounces={false}
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onScrollBeginDrag={() => setDragging(true)}
        onScrollEndDrag={() => setDragging(false)}
        style={styles.fill}
      >
        {[...SLIDES, SLIDES[0]].map((slide, i) => {
          const copy = i === SLIDES.length;
          return (
            <View
              key={i}
              style={[styles.slide, { width }]}
              accessibilityElementsHidden={copy}
              importantForAccessibility={copy ? 'no-hide-descendants' : 'auto'}
            >
              <Image
                source={slide.source}
                accessible
                accessibilityRole="image"
                accessibilityLabel={slide.label}
                style={[
                  styles.photo,
                  slide.topRatio ? { height: width * slide.topRatio } : null,
                ]}
                resizeMode="cover"
              />
            </View>
          );
        })}
      </ScrollView>

      <Svg
        width="100%"
        height={160 + insets.top}
        style={styles.scrim}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Defs>
          <LinearGradient id="welcomeScrim" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.ink} stopOpacity={0.6} />
            <Stop offset="1" stopColor={colors.ink} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#welcomeScrim)" />
      </Svg>

      {/* Which photo is showing */}
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Photo ${photo + 1} of ${SLIDES.length}`}
        pointerEvents="none"
        style={[styles.strip, { top: 12 + insets.top }]}
      >
        {SLIDES.map((slide, i) => (
          <View
            key={slide.label}
            style={[styles.stripStep, i === photo && styles.stripOn]}
          />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  slide: { height: '100%', overflow: 'hidden' },
  photo: { width: '100%', height: '100%', minHeight: '100%' },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0 },
  strip: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    gap: 4,
  },
  stripStep: {
    flex: 1,
    height: 3,
    borderRadius: 999,
    backgroundColor: colors.white35,
  },
  stripOn: { backgroundColor: '#FFFFFF' },
});
