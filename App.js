import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { WebView } from 'react-native-webview';
import CameraScreen from './src/CameraScreen';
import { createHandlers } from './src/handlers';
import page from './src/web-page.generated';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Sayfa telefonun içinden yüklenir. Adres yalnızca güvenli kaynak sayılması için (video kaydı bunu ister).
const SOURCE = { html: page, baseUrl: 'https://minikti.localhost/' };

export default function App() {
  return <SafeAreaProvider><Main /></SafeAreaProvider>;
}

function Main() {
  const web = useRef(null);
  const insets = useSafeAreaInsets();
  const [camera, setCamera] = useState(null); // { ghostUri, resolve }
  const [run, setRun] = useState(0); // sistem sayfayı kapatırsa yeniden açılır

  const send = useCallback((message) => {
    // U+2028/2029 JSON'da serbest, betikte sorun çıkarabilir
    const json = JSON.stringify(message).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    web.current?.injectJavaScript(`window.__fromNative(${json});true;`);
  }, []);
  const emit = useCallback((event, data) => send({ event, data: data ?? null }), [send]);

  const sendInsets = useCallback(() => emit('insets', { top: insets.top, bottom: insets.bottom }), [emit, insets.top, insets.bottom]);

  const handlers = useMemo(() => createHandlers({
    emit,
    openCamera: (ghostUri) => new Promise((resolve) => setCamera({ ghostUri, resolve })),
    onReady: () => SplashScreen.hideAsync(),
  }), [emit]);

  const onMessage = useCallback(async ({ nativeEvent }) => {
    const { id, op, args } = JSON.parse(nativeEvent.data);
    try {
      if (!handlers[op]) throw new Error(`Bilinmeyen istek: ${op}`);
      send({ id, data: (await handlers[op](args)) ?? null });
    } catch (e) {
      send({ id, error: e?.message || 'Beklenmeyen hata' });
    }
  }, [handlers, send]);

  const closeCamera = useCallback((uri) => setCamera((c) => { c?.resolve(uri); return null; }), []);

  useEffect(sendInsets, [sendInsets]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (camera) closeCamera(null); else emit('back');
      return true;
    });
    const state = AppState.addEventListener('change', (s) => { if (s !== 'active') emit('pause'); });
    return () => { back.remove(); state.remove(); };
  }, [camera, closeCamera, emit]);

  return (
    <View style={styles.fill}>
      <StatusBar style={camera ? 'light' : 'dark'} />
      <WebView
        key={run}
        ref={web}
        source={SOURCE}
        originWhitelist={['https://minikti.localhost']}
        onShouldStartLoadWithRequest={({ url }) => url.startsWith('https://minikti.localhost') || url === 'about:blank'}
        onMessage={onMessage}
        onLoadEnd={sendInsets}
        onContentProcessDidTerminate={() => setRun((n) => n + 1)}
        onRenderProcessGone={() => setRun((n) => n + 1)}
        style={styles.web}
        bounces={false}
        overScrollMode="never"
        contentInsetAdjustmentBehavior="never"
        hideKeyboardAccessoryView
        setSupportMultipleWindows={false}
        textZoom={100}
        webviewDebuggingEnabled={__DEV__}
      />
      {camera && <CameraScreen ghostUri={camera.ghostUri} onDone={closeCamera} />}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: '#cdb898' }, web: { flex: 1, backgroundColor: '#cdb898' } });
