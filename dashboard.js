import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { 
    getFirestore, collection, addDoc, query, 
    onSnapshot, serverTimestamp, orderBy, where, getDoc, doc 
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyBXMyIZy1iEdjbZ-Ep6kPTsEW0AbDI6iXo",
    authDomain: "partner2connect-ecd2a.firebaseapp.com",
    projectId: "partner2connect-ecd2a",
    storageBucket: "partner2connect-ecd2a.appspot.com",
    messagingSenderId: "939167039294",
    appId: "1:939167039294:web:3b0786bd46320aef8df66f",
    measurementId: "G-LDFX30EYRM"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

document.addEventListener('DOMContentLoaded', () => {
    const navLeft = document.getElementById('navLeft');
    const logoutButton = document.getElementById('logoutButton');
    const createProjectForm = document.getElementById('createProjectForm');
    const myProjectsListDiv = document.getElementById('myProjectsList');
    const enrolledProjectsListDiv = document.getElementById('enrolledProjectsList');
    const publicProjectsListDiv = document.getElementById('publicProjectsList');
    const searchInput = document.getElementById('searchInput');
    const skillFiltersDiv = document.getElementById('skillFilters');
    const conversationsListDiv = document.getElementById('conversationsList');
    const header = document.querySelector('header');
    const blobs = document.querySelectorAll('.blob');
    
    let currentUser = null;
    let allProjects = [];
    let allSkills = new Set();
    let activeFilter = null;

    AOS.init({
        duration: 1000,
        once: true,
        offset: 50,
    });

    // Mouse move effect for background blobs
    window.addEventListener('mousemove', e => {
        document.documentElement.style.setProperty('--cursor-x', e.clientX + 'px');
        document.documentElement.style.setProperty('--cursor-y', e.clientY + 'px');
        
        const { clientX, clientY } = e;
        const xOffset = (window.innerWidth / 2 - clientX) / 20;
        const yOffset = (window.innerHeight / 2 - clientY) / 20;
        
        blobs.forEach((blob, index) => {
            const factor = (index + 1) * 0.5;
            blob.style.transform = `translate(${xOffset * factor}px, ${yOffset * factor}px)`;
        });

        // Mouse move effect for card glows
        document.querySelectorAll('.card-glow').forEach(card => {
            const rect = card.getBoundingClientRect();
            const mouseX = (e.clientX - rect.left) / rect.width * 100;
            const mouseY = (e.clientY - rect.top) / rect.height * 100;
            card.style.setProperty('--mouse-x', `${mouseX}%`);
            card.style.setProperty('--mouse-y', `${mouseY}%`);
        });
    });
    
    // Header scroll effect
     window.addEventListener('scroll', () => {
        if (window.scrollY > 10) header.classList.add('header-scrolled');
        else header.classList.remove('header-scrolled');
    });

    // Auth state listener
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            currentUser = user;
            const profileRef = doc(db, "profiles", user.uid);
            const profileSnap = await getDoc(profileRef);

            // Force profile setup if incomplete
            if (!profileSnap.exists() || !profileSnap.data().name) {
                const url = new URL(window.location.href);
                // Adjust path to be relative to the current directory
                const path = window.location.pathname;
                const newPath = path.substring(0, path.lastIndexOf('/') + 1) + 'profile.html';
                url.pathname = newPath;
                url.search = `?uid=${user.uid}&new=true`;
                window.location.href = url.href;
                return;
            }

            // Populate nav
            navLeft.innerHTML = `
                <div class="flex items-center gap-2">
                    <a href="index.html" title="Home" class="flex items-center bg-gray-800/50 hover:bg-gray-700/50 text-gray-300 font-semibold px-3 py-2 rounded-lg transition"><svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" /></svg></a>
                    <a href="profile.html?uid=${user.uid}" class="bg-gray-800/50 hover:bg-gray-700/50 text-gray-300 font-semibold px-3 py-2 rounded-lg transition">My Profile</a>
                    <a href="members.html" class="bg-gray-800/50 hover:bg-gray-700/50 text-gray-300 font-semibold px-3 py-2 rounded-lg transition">Browse Members</a>
                </div>
            `;
            // Load projects and conversations
            setupProjectListener();
            setupConversationsListener();
        } else {
            // No user, redirect to login
            const url = new URL(window.location.href);
            const path = window.location.pathname;
            const newPath = path.substring(0, path.lastIndexOf('/') + 1) + 'login.html';
            url.pathname = newPath;
            url.search = '';
            url.hash = '';
            window.location.href = url.href;
        }
    });

    // Logout
    logoutButton.addEventListener('click', () => signOut(auth));

    // Create Project
    createProjectForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = document.getElementById('projectTitle').value;
        const description = document.getElementById('projectDescription').value;
        const skillsInput = document.getElementById('projectSkills').value;
        const teamMemberLimit = parseInt(document.getElementById('teamMemberLimit').value, 10);
        const skills = skillsInput.split(',').map(skill => skill.trim()).filter(skill => skill);

        if (!title || !description || skills.length === 0 || !teamMemberLimit) {
            alert('Please fill out all fields, including a team limit.');
            return;
        }
         if (teamMemberLimit < 2 || teamMemberLimit > 20) {
            alert('Team limit must be between 2 and 20.');
            return;
        }
        
        // Get user's profile to add their name/regNo to the teamMembers list
        const profileRef = doc(db, "profiles", currentUser.uid);
        const profileSnap = await getDoc(profileRef);
        if (!profileSnap.exists()) {
             alert("Error: Your profile could not be found. Cannot create project.");
             return;
        }
        const profileData = profileSnap.data();
        const creatorAsMember = {
            uid: currentUser.uid,
            email: currentUser.email,
            name: profileData.name || '',
            regNo: profileData.regNo || ''
        };

        await addDoc(collection(db, "projects"), { 
            title, description, skills, 
            authorEmail: currentUser.email, 
            authorUid: currentUser.uid, 
            createdAt: serverTimestamp(), 
            teamMembers: [creatorAsMember], // Add the full creator profile
            teamMemberUids: [currentUser.uid],
            joinRequests: [],
            status: 'Actively Recruiting',
            teamMemberLimit: teamMemberLimit
        });
        createProjectForm.reset();
    });

    // Project Listener
    function setupProjectListener() {
        const q = query(collection(db, "projects"), orderBy("createdAt", "desc"));
        onSnapshot(q, (snapshot) => {
            allProjects = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            updateSkillsAndRender();
        });
    }

    // --- *** THIS IS THE FIX *** ---
    // --- Conversation Listener ---
    function setupConversationsListener() {
        const q = query(collection(db, "conversations"), where("participantUids", "array-contains", currentUser.uid), orderBy("lastMessageTimestamp", "desc"));
        onSnapshot(q, async (snapshot) => {
            conversationsListDiv.innerHTML = '';
            if (snapshot.empty) {
                conversationsListDiv.innerHTML = `<p class="text-gray-500 text-sm">No recent conversations.</p>`;
                return;
            }
            for (const docSnap of snapshot.docs) {
                const convo = docSnap.data();
                
                // Find the *other* user in the participants list
                const otherParticipant = convo.participants?.find(p => p.uid !== currentUser.uid);
                
                if (!otherParticipant) {
                     console.warn("Found a conversation with no other participant:", docSnap.id);
                     continue; // Skip this conversation
                }
                
                let displayName = 'User';
                // Fetch profile for the other user to get their name
                const profileRef = doc(db, "profiles", otherParticipant.uid);
                const profileSnap = await getDoc(profileRef);
                
                if (profileSnap.exists() && profileSnap.data().name) { 
                    displayName = profileSnap.data().name; 
                } else { 
                    displayName = otherParticipant.email.split('@')[0]; // Fallback to email
                }
                
                const convoLink = document.createElement('a');
                
                // --- THIS IS THE FIX ---
                // Create the conversation ID using the uid1_uid2 format
                const uids = [currentUser.uid, otherParticipant.uid].sort();
                convoLink.href = `dm.html?id=${uids.join('_')}`;
                // --- END OF FIX ---
                
                convoLink.className = 'block p-3 rounded-lg hover:bg-gray-800/50 transition';
                convoLink.innerHTML = `<div class="font-semibold text-gray-200">${displayName}</div><p class="text-gray-400 text-sm truncate">${convo.lastMessage || '...'}</p>`;
                conversationsListDiv.appendChild(convoLink);
            }
        });
    }

    // --- Filter and Render Logic (No changes below) ---
    function updateSkillsAndRender() {
        const skillsFromAllProjects = allProjects.flatMap(p => {
            if (Array.isArray(p.skills)) { return p.skills; } 
            else if (typeof p.skills === 'string') { return p.skills.split(',').map(s => s.trim()).filter(s => s); }
            return [];
        });
        allSkills = new Set(skillsFromAllProjects.filter(s => s)); // Filter out empty strings
        renderSkillFilters();
        applyFilters();
    }
    
    function renderSkillFilters() {
        skillFiltersDiv.innerHTML = `<button data-skill="all" class="skill-filter-btn px-3 py-1 rounded-full text-sm font-semibold transition ${activeFilter === null ? 'bg-indigo-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'}">All</button>`;
        allSkills.forEach(skill => {
            const btn = document.createElement('button');
            btn.dataset.skill = skill;
            btn.textContent = skill;
            btn.className = `skill-filter-btn px-3 py-1 rounded-full text-sm font-semibold transition ${activeFilter === skill ? 'bg-indigo-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'}`;
            skillFiltersDiv.appendChild(btn);
        });
    }

    function applyFilters() {
        const searchTerm = searchInput.value.toLowerCase();
        let filtered = allProjects;

        if (activeFilter) {
            filtered = filtered.filter(p => {
                if (Array.isArray(p.skills)) { return p.skills.includes(activeFilter); } 
                else if (typeof p.skills === 'string') { return p.skills.split(',').map(s => s.trim()).includes(activeFilter); }
                return false;
            });
        }

        if (searchTerm) {
            filtered = filtered.filter(p => {
                let skillsString = '';
                if (Array.isArray(p.skills)) { skillsString = p.skills.join(' ').toLowerCase(); } 
                else if (typeof p.skills === 'string') { skillsString = p.skills.toLowerCase(); }
                return p.title.toLowerCase().includes(searchTerm) || p.description.toLowerCase().includes(searchTerm) || skillsString.includes(searchTerm);
            });
        }
        
        const myProjects = filtered.filter(p => p.authorUid === currentUser.uid);
        const enrolledProjects = filtered.filter(p => p.teamMemberUids?.includes(currentUser.uid) && p.authorUid !== currentUser.uid);
        const publicProjects = filtered.filter(p => !p.teamMemberUids?.includes(currentUser.uid));

        renderProjects(myProjects, myProjectsListDiv, "You haven't created any projects that match your criteria.");
        renderProjects(enrolledProjects, enrolledProjectsListDiv, "You haven't enrolled in any projects that match your criteria.");
        renderProjects(publicProjects, publicProjectsListDiv, "No public projects match your criteria.");
    }

    function renderProjects(projectsToRender, targetDiv, emptyMessage) {
        targetDiv.innerHTML = '';
        if (projectsToRender.length === 0) {
            targetDiv.innerHTML = `<p class="text-gray-400 col-span-full text-center py-8">${emptyMessage}</p>`;
        }
        projectsToRender.forEach((project) => {
            const projectElement = document.createElement('div');
            projectElement.className = 'card-glow rounded-xl p-5 flex flex-col justify-between';
            projectElement.setAttribute('data-aos', 'fade-up');
            
            let skillsArray = [];
            if (Array.isArray(project.skills)) { skillsArray = project.skills; } 
            else if (typeof project.skills === 'string') { skillsArray = project.skills.split(',').map(s => s.trim()); }
            const skillsHTML = skillsArray.slice(0, 3).map(skill => `<span class="bg-gray-700 text-gray-300 text-xs font-medium mr-2 px-2.5 py-1 rounded-full">${skill}</span>`).join('');
            
            const status = project.status || 'Recruiting';
            let statusClass = 'bg-sky-500/10 text-sky-400';
            if (status === 'In Progress') statusClass = 'bg-yellow-500/10 text-yellow-400';
            if (status === 'Completed') statusClass = 'bg-green-500/10 text-green-400';
            const statusBadge = `<div class="text-xs font-semibold px-2 py-1 rounded-full ${statusClass} flex-shrink-0">${status}</div>`;

            projectElement.innerHTML = `
                <div class="card-content">
                    <div>
                        <div class="flex justify-between items-start gap-2">
                            <h3 class="font-bold text-lg text-gray-100">${project.title}</h3>
                            ${statusBadge}
                        </div>
                        <p class="text-gray-400 text-sm mt-2 h-10 overflow-hidden">${project.description}</p>
                        <div class="mt-4 flex flex-wrap gap-2 min-h-[32px]">${skillsHTML}</div>
                    </div>
                    <a href="project.html?id=${project.id}" class="button-glow relative block text-center mt-6 w-full bg-gray-800 text-gray-200 font-semibold py-2.5 rounded-lg hover:bg-gray-700 transition">View Project</a>
                </div>
            `;
            targetDiv.appendChild(projectElement);
        });
        AOS.refresh();
    }
    
    searchInput.addEventListener('input', applyFilters);
    skillFiltersDiv.addEventListener('click', (e) => {
        if(e.target.classList.contains('skill-filter-btn')) {
            const skill = e.target.dataset.skill;
            activeFilter = skill === 'all' ? null : skill;
            updateSkillsAndRender();
        }
    });
});
