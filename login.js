import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { 
    getAuth, 
    onAuthStateChanged, 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyBXMyIZy1iEdjbZ-Ep6kPTsEW0AbDI6iXo",
    authDomain: "partner2connect-ecd2a.firebaseapp.com",
    projectId: "partner2connect-ecd2a",
    storageBucket: "partner2connect-ecd2a.appspot.com",
    messagingSenderId: "939167039294",
    appId: "1:939167039294:web:3b0786bd46320aef8df66f",
    measurementId: "G-LDFX30EYRM"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- Helper for Button Spinner ---
function setButtonLoading(button, isLoading) {
    if (!button) return;
    const buttonText = button.querySelector('.button-text');
    const spinner = button.querySelector('.spinner');
    if (isLoading) {
        button.disabled = true;
        if(buttonText) buttonText.classList.add('hidden');
        if(spinner) spinner.classList.remove('hidden');
    } else {
        button.disabled = false;
        if(buttonText) buttonText.classList.remove('hidden');
        if(spinner) spinner.classList.add('hidden');
    }
}

// --- Main Auth State Listener (Handles redirects) ---
onAuthStateChanged(auth, (user) => {
    if (user) {
        // User is signed in. Check if their profile is complete.
        const profileRef = doc(db, "profiles", user.uid);
        getDoc(profileRef).then(profileSnap => {
            if (!profileSnap.exists() || !profileSnap.data().name) {
                // Profile is incomplete
                if (!window.location.pathname.endsWith('profile.html')) {
                    window.location.href = `profile.html?uid=${user.uid}&new=true`;
                }
            } else {
                // Profile is complete
                if (!window.location.pathname.endsWith('dashboard.html')) {
                    window.location.href = 'dashboard.html';
                }
            }
        });
    }
    // If user is null, do nothing (stay on login page)
});

// --- Primary Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    
    // --- Get All DOM Elements ---
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');
    const switchToSignup = document.getElementById('switch-to-signup');
    const switchToLogin = document.getElementById('switch-to-login');
    const loginError = document.getElementById('login-error');
    const signupError = document.getElementById('signup-error');

    // --- Form Switching Logic ---
    if (switchToSignup) {
        switchToSignup.addEventListener('click', (e) => {
            e.preventDefault();
            loginForm.classList.add('hidden');
            signupForm.classList.remove('hidden');
        });
    }
    if (switchToLogin) {
        switchToLogin.addEventListener('click', (e) => {
            e.preventDefault();
            signupForm.classList.add('hidden');
            loginForm.classList.remove('hidden');
        });
    }

    // --- Login Form Logic ---
    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const email = loginForm.querySelector('#login-email').value;
            const password = loginForm.querySelector('#login-password').value;
            const loginButton = loginForm.querySelector('button[type="submit"]');

            loginError.textContent = '';
            setButtonLoading(loginButton, true);

            signInWithEmailAndPassword(auth, email, password)
                .then((userCredential) => {
                    // Success. onAuthStateChanged will handle the redirect.
                    console.log('Logged in:', userCredential.user.uid);
                })
                .catch((error) => {
                    loginError.textContent = error.message;
                    setButtonLoading(loginButton, false);
                });
        });
    }

    // --- Signup Form Logic ---
    if (signupForm) {
        signupForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const email = signupForm.querySelector('#signup-email').value;
            const password = signupForm.querySelector('#signup-password').value;
            const signupButton = signupForm.querySelector('button[type="submit"]');

            signupError.textContent = '';
            setButtonLoading(signupButton, true);

            createUserWithEmailAndPassword(auth, email, password)
                .then((userCredential) => {
                    // Success. onAuthStateChanged will handle the redirect to profile.
                    console.log('Signed up:', userCredential.user.uid);
                })
                .catch((error) => {
                    signupError.textContent = error.message;
                    setButtonLoading(signupButton, false);
                });
        });
    }

    // --- Mouse move effect for background ---
    window.addEventListener('mousemove', e => {
        document.documentElement.style.setProperty('--cursor-x', e.clientX + 'px');
        document.documentElement.style.setProperty('--cursor-y', e.clientY + 'px');
    });
});

