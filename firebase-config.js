// Insert your Firebase web app config here
// Get it from Firebase Console → Project settings → Your apps → Web app
// Example:
// const firebaseConfig = {
//   apiKey: "xxx",
//   authDomain: "xxx.firebaseapp.com",
//   projectId: "xxx",
//   storageBucket: "xxx.appspot.com",
//   messagingSenderId: "xxx",
//   appId: "1:xxxx:web:xxxx"
// };
if (typeof firebaseConfig === 'undefined') {
  alert('⚠️ Не настроен firebase-config.js. Откройте файл и вставьте конфиг вашего проекта Firebase.');
}
