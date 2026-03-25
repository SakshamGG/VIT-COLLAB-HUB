import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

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
const membersGrid = document.getElementById('members-grid');
const noMembersMessage = document.getElementById('no-members-message');
const searchInput = document.getElementById('member-search-input');

let allMembers = []; // To store all members for filtering

// --- Auth Check ---
onAuthStateChanged(auth, (user) => {
    if (user) {
        // User is logged in, fetch members
        fetchAllMembers();
    } else {
        // User is not logged in, redirect
        window.location.href = 'login.html';
    }
});

// --- Fetch All Members ---
async function fetchAllMembers() {
    try {
        const querySnapshot = await getDocs(collection(db, "profiles"));
        allMembers = querySnapshot.docs
            .map(doc => ({ id: doc.id, ...doc.data() }))
            .filter(profile => profile.name); // Only show members with a completed profile

        if (allMembers.length > 0) {
            renderMembers(allMembers);
            membersGrid.classList.remove('hidden');
        } else {
            noMembersMessage.classList.remove('hidden');
        }
    } catch (error) {
        console.error("Error fetching members:", error);
        noMembersMessage.textContent = "Error loading members. Please try again later.";
        noMembersMessage.classList.remove('hidden');
    } finally {
        loadingContainer.classList.add('hidden');
    }
}

// --- Render Member Cards ---
function renderMembers(members) {
    membersGrid.innerHTML = ''; // Clear existing
    if (members.length === 0) {
        noMembersMessage.classList.remove('hidden');
        membersGrid.classList.add('hidden');
        return;
    }

    noMembersMessage.classList.add('hidden');
    membersGrid.classList.remove('hidden');

    members.forEach(member => {
        const card = document.createElement('div');
        card.className = 'card-glow p-5 rounded-xl shadow-lg flex flex-col justify-between';
        
        const skillsArray = member.skills || [];
        const skillsHTML = skillsArray.slice(0, 3).map(skill => 
            `<span class="skill-tag-small">${skill}</span>`
        ).join('');

        card.innerHTML = `
            <div>
                <h3 class="text-lg font-bold text-white truncate">${member.name}</h3>
                <p class="text-sm text-indigo-400 mb-3">${member.regNo || 'No Reg. No.'}</p>
                <p class="text-sm text-gray-400 h-10 overflow-hidden mb-4">${member.bio || 'No bio provided.'}</p>
                <div class="flex flex-wrap gap-1 min-h-[24px]">
                    ${skillsHTML}
                </div>
            </div>
            <a href="profile.html?uid=${member.id}" class="button-glow-view w-full text-center mt-5 py-2 px-4 rounded-lg font-semibold">
                View Profile
            </a>
        `;
        membersGrid.appendChild(card);
    });
}

// --- Search Filter Logic ---
searchInput.addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    
    const filteredMembers = allMembers.filter(member => {
        const nameMatch = member.name?.toLowerCase().includes(searchTerm);
        const regNoMatch = member.regNo?.toLowerCase().includes(searchTerm);
        const skillsMatch = (member.skills || []).some(skill => skill.toLowerCase().includes(searchTerm));
        
        return nameMatch || regNoMatch || skillsMatch;
    });
    
    renderMembers(filteredMembers);
});

// --- Mouse move effect for background ---
window.addEventListener('mousemove', e => {
    document.documentElement.style.setProperty('--cursor-x', e.clientX + 'px');
    document.documentElement.style.setProperty('--cursor-y', e.clientY + 'px');
});
