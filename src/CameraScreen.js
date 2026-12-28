import { useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Son fotoğrafın soluk izi üstünde canlı kamera. onDone(uri) ya da onDone(null). */
export default function CameraScreen({ ghostUri, onDone }) {
  const camera = useRef(null);
  const insets = useSafeAreaInsets();
  const [facing, setFacing] = useState('back');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  const take = async () => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      const { uri } = await camera.current.takePictureAsync({ quality: 0.9 });
      onDone(uri);
    } catch { setBusy(false); }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.bar}>
        <TextButton label="Vazgeç" onPress={() => onDone(null)} />
        <Text style={styles.title}>Aynı yer, aynı poz</Text>
        <TextButton label="Çevir" onPress={() => { setReady(false); setFacing((f) => (f === 'back' ? 'front' : 'back')); }} />
      </View>
      <View style={styles.frame}>
        <CameraView ref={camera} style={StyleSheet.absoluteFill} facing={facing} onCameraReady={() => setReady(true)} />
        <Image source={{ uri: ghostUri }} style={[StyleSheet.absoluteFill, styles.ghost]} resizeMode="cover" />
      </View>
      <Text style={styles.hint}>Soluk görüntü son fotoğrafın. Aynı yerde durup çek, değişim filmde net görünsün.</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Fotoğraf çek" onPress={take} style={({ pressed }) => [styles.shutter, pressed && { opacity: 0.7 }]}>
        {busy ? <ActivityIndicator color="#14130f" style={styles.dot} /> : <View style={styles.dot} />}
      </Pressable>
    </View>
  );
}

const TextButton = ({ label, onPress }) => (
  <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={styles.textButton}><Text style={styles.action}>{label}</Text></Pressable>
);

const styles = StyleSheet.create({
  screen: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#14130f', alignItems: 'center' },
  bar: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, marginBottom: 14 },
  title: { color: '#fff', fontSize: 17, fontWeight: '600' },
  textButton: { minWidth: 76, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  action: { color: '#fff', fontSize: 16 },
  frame: { width: '90%', aspectRatio: 528 / 560, borderRadius: 4, overflow: 'hidden', backgroundColor: '#26241e' },
  ghost: { opacity: 0.38 },
  hint: { color: '#d8d2c4', fontSize: 15, lineHeight: 21, textAlign: 'center', paddingHorizontal: 32, marginTop: 18, marginBottom: 'auto' },
  shutter: { width: 78, height: 78, borderRadius: 39, borderWidth: 4, borderColor: '#fff', padding: 5 },
  dot: { flex: 1, borderRadius: 32, backgroundColor: '#fff' },
});
