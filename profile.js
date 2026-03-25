import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyBXMyIZy1iEdjbZ-Ep6kPTsEW0AbDI6iXo",
    authDomain: "partner2connect-ecd2a.firebaseapp.com",
    projectId: "partner2connect-ecd2a",
    storageBucket: "partner2connect-ecd2a.appspot.com",
    messagingSenderId: "939167039294",
    appId: "1:939167039294:web:3b0786bd46320aef8df66f",
    measurementId: "G-LDFX3D0EYRM"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- DOM Elements ---
const loadingContainer = document.getElementById('loading-container');
const profileContent = document.getElementById('profile-content');
const newUserMessage = document.getElementById('new-user-message');
const viewMode = document.getElementById('view-mode');
const editMode = document.getElementById('edit-mode');

// View Mode Elements
const viewName = document.getElementById('view-name');
const viewEmail = document.getElementById('view-email');
const viewRegNo = document.getElementById('view-regNo');
const viewBlock = document.getElementById('view-block');
const viewBio = document.getElementById('view-bio');
const viewSkills = document.getElementById('view-skills');
const editProfileBtn = document.getElementById('edit-profile-btn');
const sendMessageBtn = document.getElementById('send-message-btn');

// Edit Mode Elements
const profileForm = document.getElementById('profile-form');
const nameInput = document.getElementById('name');
const regNoInput = document.getElementById('regNo');
const blockInput = document.getElementById('block');
const bioInput = document.getElementById('bio');
const skillsInput = document.getElementById('skills');
const saveProfileBtn = document.getElementById('save-profile-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');
const profileMessage = document.getElementById('profile-message');

let currentUser = null;
let viewedUserId = null;
let isNewUser = false;

// --- Auth State Handling ---
onAuthStateChanged(auth, (user) => {
    if (user) {
        currentUser = user;
        const params = new URLSearchParams(window.location.search);
        viewedUserId = params.get('uid') || user.uid; // Get viewed user's ID, or own ID if none
        isNewUser = params.get('new') === 'true';

        loadUserProfile(viewedUserId);
    } else {
        // Not logged in, redirect to login
        window.location.href = 'login.html';
    }
});

// --- Load User Profile ---
async function loadUserProfile(userId) {
    try {
        const profileRef = doc(db, "profiles", userId);
        const profileSnap = await getDoc(profileRef);

        const isOwnProfile = userId === currentUser.uid;
        
        // Try to get email from Auth, fallback to Firestore
        let emailToShow = currentUser.email;
        if (!isOwnProfile && profileSnap.exists()) {
             emailToShow = profileSnap.data().email || 'No email';
        }

        if (profileSnap.exists()) {
            const data = profileSnap.data();
            
            // Populate View Mode
            viewName.textContent = data.name || 'Profile Not Set';
            viewEmail.textContent = emailToShow;
            viewRegNo.textContent = data.regNo || 'Not set';
            viewBlock.textContent = data.block || 'Not set';
            viewBio.textContent = data.bio || 'No bio provided.';
            
            if (data.bio) {
                viewBio.classList.remove('italic', 'text-gray-400');
            } else {
                viewBio.classList.add('italic', 'text-gray-400');
            }

            // Populate Skills
            viewSkills.innerHTML = '';
            if (data.skills && data.skills.length > 0) {
                data.skills.forEach(skill => {
                    const skillTag = document.createElement('span');
                    skillTag.className = 'skill-tag';
                    skillTag.textContent = skill;
                    viewSkills.appendChild(skillTag);
                });
            } else {
                viewSkills.innerHTML = '<span class="skill-tag">No skills listed.</span>';
            }

            // Populate Edit Mode (for own profile)
            if (isOwnProfile) {
                nameInput.value = data.name || '';
                regNoInput.value = data.regNo || '';
                blockInput.value = data.block || '';
                bioInput.value = data.bio || '';
                skillsInput.value = (data.skills || []).join(', ');
            }

        } else {
            // Profile doesn't exist in Firestore
            viewName.textContent = 'Profile Not Set';
            viewEmail.textContent = emailToShow; // Show email from Auth
        }

        // --- Show correct buttons ---
        if (isOwnProfile) {
            editProfileBtn.classList.remove('hidden');
            sendMessageBtn.classList.add('hidden');
        } else {
            editProfileBtn.classList.add('hidden');
            sendMessageBtn.classList.remove('hidden');
        }

        // --- Handle New User ---
        if (isOwnProfile && (isNewUser || !profileSnap.exists() || !profileSnap.data().name)) {
            newUserMessage.classList.remove('hidden');
            viewMode.classList.add('hidden');
            editMode.classList.remove('hidden');
        } else {
            newUserMessage.classList.add('hidden');
            viewMode.classList.remove('hidden');
            editMode.classList.add('hidden');
        }

    } catch (error) {
        console.error("Error loading profile:", error);
        viewName.textContent = "Error loading profile.";
    } finally {
        loadingContainer.classList.add('hidden');
        profileContent.classList.remove('hidden');
    }
}

// --- Event Listeners ---

// Show Edit Mode
editProfileBtn.addEventListener('click', () => {
    viewMode.classList.add('hidden');
    editMode.classList.remove('hidden');
    newUserMessage.classList.add('hidden'); // Hide new user message if they click edit
});

// Hide Edit Mode
cancelEditBtn.addEventListener('click', () => {
    // Only allow cancel if profile is already set
    getDoc(doc(db, "profiles", currentUser.uid)).then(profileSnap => {
        if (profileSnap.exists() && profileSnap.data().name) {
            viewMode.classList.remove('hidden');
            editMode.classList.add('hidden');
        } else {
            // Don't allow cancelling if profile is not set
            profileMessage.textContent = 'Please complete your profile to continue.';
        }
    });
});

// Save Profile
profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Simple validation
    if (!nameInput.value) {
        profileMessage.textContent = 'Please enter your name.';
        return;
    }

    saveProfileBtn.disabled = true;
    profileMessage.textContent = 'Saving...';

    const skillsArray = skillsInput.value.split(',')
        .map(skill => skill.trim())
        .filter(skill => skill); // Remove empty strings

    const profileData = {
        name: nameInput.value,
        email: currentUser.email,
        uid: currentUser.uid,
        regNo: regNoInput.value,
        block: blockInput.value,
        bio: bioInput.value,
        skills: skillsArray
    };

    try {
        const profileRef = doc(db, "profiles", currentUser.uid);
        await setDoc(profileRef, profileData, { merge: true });

        profileMessage.textContent = 'Profile saved successfully!';
        
        // Reload profile data into view mode
        await loadUserProfile(currentUser.uid); 
        
        // Switch back to view mode
        viewMode.classList.remove('hidden');
        editMode.classList.add('hidden');
        newUserMessage.classList.add('hidden');

        // Check if we were redirected from login and can now go to dashboard
        if (isNewUser) {
            window.location.href = 'dashboard.html';
        }

        setTimeout(() => profileMessage.textContent = '', 3000);

    } catch (error) {
        console.error("Error saving profile:", error);
        profileMessage.textContent = 'Error saving profile. Please try again.';
    } finally {
        saveProfileBtn.disabled = false;
    }
});

// --- Send Message Button Click ---
sendMessageBtn.addEventListener('click', () => {
    // We already have viewedUserId from the page load
    const chatPartnerId = viewedUserId;
    const currentUserId = currentUser.uid;

    if (!chatPartnerId || chatPartnerId === currentUserId) {
        console.error("Cannot start chat with self or invalid user.");
        return;
    }
    
    // Create a unique conversation ID by sorting UIDs
    const participants = [currentUserId, chatPartnerId].sort();
    const conversationId = participants.join('_');
    
    // Redirect to the direct message page
    window.location.href = `dm.html?id=${conversationId}`;
});

// --- Mouse move effect for background ---
window.addEventListener('mousemove', e => {
    document.documentElement.style.setProperty('--cursor-x', e.clientX + 'px');
    document.documentElement.style.setProperty('--cursor-y', e.clientY + 'px');
});