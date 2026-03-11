import { View, StyleSheet, Animated, Dimensions } from 'react-native';
import { Colors } from '@/constants/theme';
import { useEffect, useRef } from 'react';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface DataStreamDot {
  id: number;
  position: Animated.Value;
  side: 'top' | 'right' | 'bottom' | 'left';
}

export function DynamicDataStreams() {
  const dots = useRef<DataStreamDot[]>([]);
  const animationRefs = useRef<Animated.CompositeAnimation[]>([]);

  useEffect(() => {
    // Create dots for each side
    const sides: ('top' | 'right' | 'bottom' | 'left')[] = ['top', 'right', 'bottom', 'left'];
    const animations = animationRefs.current;
    const dotsPerSide = 8;

    sides.forEach((side, sideIndex) => {
      for (let i = 0; i < dotsPerSide; i++) {
        const position = new Animated.Value(0);
        const delay = (sideIndex * dotsPerSide + i) * 100;

        const dot: DataStreamDot = {
          id: sideIndex * dotsPerSide + i,
          position,
          side,
        };

        dots.current.push(dot);

        // Animate dot along its side
        const animation = Animated.loop(
          Animated.sequence([
            Animated.delay(delay),
            Animated.timing(position, {
              toValue: 1,
              duration: 3000,
              useNativeDriver: true,
            }),
            Animated.timing(position, {
              toValue: 0,
              duration: 0,
              useNativeDriver: true,
            }),
          ])
        );

        animations.push(animation);
        animation.start();
      }
    });

    return () => {
      animations.forEach((anim) => anim.stop());
    };
  }, []);

  const getDotStyle = (dot: DataStreamDot) => {
    const baseStyle = {
      width: 3,
      height: 3,
      borderRadius: 1.5,
      backgroundColor: Colors.primary,
      position: 'absolute' as const,
      shadowColor: Colors.primary,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.8,
      shadowRadius: 3,
    };

    let transform;
    switch (dot.side) {
      case 'top':
        transform = [
          {
            translateX: dot.position.interpolate({
              inputRange: [0, 1],
              outputRange: [0, SCREEN_WIDTH],
            }),
          },
        ];
        return { ...baseStyle, top: 0, left: 0, transform };
      case 'right':
        transform = [
          {
            translateY: dot.position.interpolate({
              inputRange: [0, 1],
              outputRange: [0, SCREEN_HEIGHT],
            }),
          },
        ];
        return { ...baseStyle, top: 0, right: 0, transform };
      case 'bottom':
        transform = [
          {
            translateX: dot.position.interpolate({
              inputRange: [0, 1],
              outputRange: [SCREEN_WIDTH, 0],
            }),
          },
        ];
        return { ...baseStyle, bottom: 0, right: 0, transform };
      case 'left':
        transform = [
          {
            translateY: dot.position.interpolate({
              inputRange: [0, 1],
              outputRange: [SCREEN_HEIGHT, 0],
            }),
          },
        ];
        return { ...baseStyle, bottom: 0, left: 0, transform };
    }
  };

  return (
    <View style={styles.container} pointerEvents="none">
      {dots.current.map((dot) => (
        <Animated.View key={dot.id} style={getDotStyle(dot)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
  },
});
