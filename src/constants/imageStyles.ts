import type { ImageStyle } from 'react-native';

// require() ile gelen görselde React Native stilin başına görselin kendi width/height değerini ekler
// (Image.ios.js). Bu yüzden StyleSheet.absoluteFill (yalnızca left/right/top/bottom: 0) kapsayıcıyı
// doldurmaz; görsel kendi piksel boyutunda çizilip kırpılır. Kapsayıcıyı dolduran require görselleri
// bu stili kullanmalı.
export const fillImage: ImageStyle = {
  position: 'absolute',
  top: 0,
  left: 0,
  width: '100%',
  height: '100%',
};
