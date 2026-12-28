import { Alert, BackHandler } from 'react-native';
import { Camera } from 'expo-camera';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { pickPhotos } from './picker';
import { buyPlus, price } from './purchases';
import * as storage from './storage';
import * as video from './video';

/** Sayfadan gelen isteklerin karşılıkları. Karşı taraf: web/src/bridge.js */
export function createHandlers({ emit, openCamera, onReady }) {
  return {
    async load() {
      storage.prepareFolders();
      const state = await storage.readState();
      storage.sweep(state);
      return { state, price };
    },
    save: ({ state }) => storage.writeState(state),
    thumbs: ({ ids }) => storage.readThumbs(ids),
    photo: ({ id }) => storage.readPhoto(id),
    remove: ({ ids }) => storage.removePhotos(ids),
    addPhoto: ({ data }) => storage.importBase64(data),
    pick: () => pickPhotos((done, total) => emit('pickProgress', { done, total })),
    async camera({ id }) {
      const { granted } = await Camera.requestCameraPermissionsAsync();
      if (!granted) throw new Error('Kamera izni yok');
      const uri = await openCamera(storage.photoUri(id));
      if (!uri) return null;
      const copy = await storage.importPhoto(uri); // yönü düzeltilmiş, küçültülmüş kopya
      try { return await storage.readPhoto(copy); } finally { storage.removePhotos([copy]); storage.discard(uri); }
    },
    videoBegin: () => video.videoBegin(),
    videoChunk: ({ data }) => video.videoChunk(data),
    videoEnd: ({ name }) => video.videoEnd(name),
    saveVideo: ({ uri }) => video.saveVideo(uri),
    shareVideo: ({ uri }) => video.shareVideo(uri),
    awake: ({ on }) => (on ? activateKeepAwakeAsync('film') : deactivateKeepAwake('film')),
    buyPlus,
    confirm: ({ title, message, action }) => new Promise((resolve) => {
      Alert.alert(title, message, [
        { text: 'Vazgeç', style: 'cancel', onPress: () => resolve(false) },
        { text: action, style: 'destructive', onPress: () => resolve(true) },
      ], { cancelable: true, onDismiss: () => resolve(false) });
    }),
    exit: () => BackHandler.exitApp(),
    ready: onReady,
  };
}
