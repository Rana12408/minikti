import { Alert } from 'react-native';

// Mağaza hesapları açılınca bu dosya gerçek satın almaya bağlanacak (tek seferlik ürün: minikti_plus).
// O zamana kadar yalnızca test sürümünde, ücret alınmadan açılır.
export const TEST_BUILD = true;
export const price = '2,99 $';

export function buyPlus() {
  if (!TEST_BUILD) throw new Error('Satın alma henüz hazır değil.');
  return new Promise((resolve) => {
    Alert.alert('Test sürümü', 'Ödeme alınmadan Plus açılacak. Mağaza sürümünde burada satın alma ekranı çıkar.', [
      { text: 'Vazgeç', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Aç', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}
