/** 웹 문서를 열 수 없을 때 네트워크 없이 표시하는 네이티브 오류 화면입니다. */
import { isLoaded } from 'expo-font';
import { useEffect } from 'react';
import { AccessibilityInfo, Image, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import illustration from '../assets/web-load-error.png';

const TITLE = '앗, 오류가 발생했어요!';
const DESCRIPTION = '네트워크 상태를 확인하고 다시 시도해 주세요.';

/** 사용자가 직접 다시 시도할 때만 현재 WebView의 재로딩을 요청합니다. */
export function WebLoadError({ onRetry }: { onRetry: () => void }) {
  const font = isLoaded('Pretendard Variable') && styles.pretendard;

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${TITLE} ${DESCRIPTION}`);
  }, []);

  return (
    <SafeAreaView accessibilityViewIsModal style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Image accessible={false} source={illustration} resizeMode="contain" style={styles.image} />
        <Text accessibilityRole="header" style={[styles.title, font]}>
          {TITLE}
        </Text>
        <Text style={[styles.description, font]}>{DESCRIPTION}</Text>
        <Pressable
          accessibilityRole="button"
          hitSlop={{ top: 2, bottom: 2 }}
          onPress={onRetry}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text style={[styles.label, font]}>다시 시도</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#ffffff',
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingBottom: 52,
    gap: 6,
  },
  image: {
    // 3배 해상도 PNG의 원본 높이 대신 표시 너비에 맞춰 이미지 영역을 계산합니다.
    width: 350,
    maxWidth: '100%',
    height: 'auto',
    aspectRatio: 350 / 170,
  },
  pretendard: { fontFamily: 'Pretendard Variable' },
  title: {
    color: '#1a1c20',
    fontSize: 20,
    lineHeight: 27,
    fontWeight: '700',
    textAlign: 'center',
  },
  description: {
    color: '#555d6d',
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
  },
  button: {
    marginTop: 18,
    minHeight: 40,
    paddingHorizontal: 16,
    justifyContent: 'center',
    backgroundColor: '#2a3038',
    borderRadius: 8,
  },
  pressed: { opacity: 0.7 },
  label: {
    color: '#ffffff',
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
    textAlign: 'center',
  },
});
