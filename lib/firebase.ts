// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";

import { getAuth } from "firebase/auth";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
    apiKey: "AIzaSyADL3PhvdebdLpwQthkPm7iwAfXCMqpg7U",
    authDomain: "jojewelles.firebaseapp.com",
    projectId: "jojewelles",
    storageBucket: "jojewelles.firebasestorage.app",
    messagingSenderId: "46725638238",
    appId: "1:46725638238:web:73f75a174d22a263026ccf",
    measurementId: "G-L08KR24WPH"
};

// Initialize Firebase

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);