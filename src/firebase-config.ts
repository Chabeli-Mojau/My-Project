import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyDSux0w5g7mMmwXgzTlm-LAAjjnuOEF6nk",
  authDomain: "animals-dd5f7.firebaseapp.com",
  projectId: "animals-dd5f7",
  storageBucket: "animals-dd5f7.appspot.com",
  messagingSenderId: "971450517097",
  appId: "1:971450517097:web:bf9736485d999c318e04f8",
  measurementId: "G-D1P60NMEG3"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
