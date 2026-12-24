// Online play. The shared city lives on our own server (server/), Firebase only signs players in. null = everyone plays alone.
// To go back to the Firebase database: https://pink-stone-yerevan-default-rtdb.europe-west1.firebasedatabase.app
// These values are public identifiers, not secrets: database.rules.json decides what a player may change.
export const CONFIG={
  apiKey:'AIzaSyDMBv0sXqECM6aNQssCpL4FpfBkLz18cjU',
  authDomain:'pink-stone-yerevan.firebaseapp.com',
  databaseURL:'https://91-190-155-190.sslip.io?ns=yerevan',
  projectId:'pink-stone-yerevan',
  storageBucket:'pink-stone-yerevan.firebasestorage.app',
  messagingSenderId:'867470294366',
  appId:'1:867470294366:web:66c5f9519325c3177023cf'
};
