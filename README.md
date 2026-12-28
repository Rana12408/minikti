# Minikti

**Dünden bugüne, tek bir takvimde.**

Minikti, zamanla değişen her şeyin fotoğraflarını bir duvar takvimine ve kısa bir "dünden bugüne" filmine dönüştüren mobil uygulamadır. Bir çocuğun büyümesi, evcil bir hayvan, bir bahçe ya da bir ev tadilatı olabilir.

![Takvim, film ve yeni takvim ekranları](docs/ekranlar.png)

## Özellikler

- **Duvar takvimi:** Fotoğraflar çekim tarihine göre dizilir, sayfalar parmakla çevrilir. Altında yaş ya da geçen süre yazar.
- **Dünden bugüne filmi:** Yavaş başlar, hızlanır, bütün fotoğraflar iplere asılır ve ilk kare ile bugünkü kare yan yana gelir.
- **Aynı yerden çekim:** Eski fotoğrafın izi üzerinden hizalayarak yeni kare eklenir.
- **Video kaydı ve paylaşım:** Film MP4 olarak telefonda hazırlanır.
- **Gizlilik:** Sunucu ve hesap yoktur. Fotoğraflar telefondan dışarı çıkmaz.

## Durum

Geliştirme aşamasındadır, henüz mağazalarda yayınlanmadı.

| Konu | Durum |
| --- | --- |
| Chrome'da sahte telefon köprüsüyle uçtan uca test | Geçiyor |
| Gerçek iPhone ve Android cihazda deneme | Henüz yapılmadı |
| Minikti Plus satın alma | Deneme modunda, ödeme alınmaz |
| Uygulama kimliği (`app.minikti`) | Geçici |

## Kurulum

Gerekenler: [Node.js](https://nodejs.org) (LTS), telefonda [Expo Go](https://expo.dev/go) ve ücretsiz bir Expo hesabı.

```bash
npm install
npx expo login
npm start
```

Ekrana gelen karekodu iPhone'da Kamera uygulamasıyla, Android'de Expo Go ile okutun. Telefon ve bilgisayar aynı ağda olmalıdır. Windows'ta `npm install` ve `npm start` yerine `BASLAT.bat` dosyasına çift tıklayabilirsiniz.

## Test

```bash
npm test
```

Google Chrome gerektirir. Farklı bir konumdaysa `CHROME` değişkeniyle yolunu verin.

## Teknoloji ve yapı

[Expo](https://expo.dev) (React Native) kabuğu içinde, tek sayfaya derlenen bir web arayüzü çalışır. Ekranlar React ve [Astryx](https://github.com/meta/astryx) ile yazılmıştır. Takvim canvas üzerine çizilir, video WebCodecs ve [Mediabunny](https://mediabunny.dev) ile kaydedilir.

| Klasör | İçerik |
| --- | --- |
| `web-astryx/src` | Ekranlar, tema ve uygulama mantığı |
| `web/src` | Takvim çizimi, film zaman çizelgesi, video kaydı, telefon köprüsü |
| `src`, `App.js` | Fotoğraf seçme, kamera, dosyalar, paylaşım |
| `web/test` | Uçtan uca test |

## Örnek görseller

Ekran görüntülerindeki ve deneme sürümündeki köpek fotoğrafları CC BY 2.0 lisanslıdır. Sahipleri [KAYNAKLAR.md](web-astryx/demo/foto/KAYNAKLAR.md) dosyasında listelenmiştir.
