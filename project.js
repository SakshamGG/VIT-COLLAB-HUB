import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { 
    getFirestore, doc, getDoc, collection, addDoc, query, 
    onSnapshot, serverTimestamp, orderBy, updateDoc, 
    arrayUnion, arrayRemove, deleteDoc 
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// --- Firebase Config ---
const firebaseConfig = {
    apiKey: "AIzaSyBXMyIZy1iEdjbZ-Ep6kPTsEW0AbDI6iXo",
    authDomain: "partner2connect-ecd2a.firebaseapp.com",
    projectId: "partner2connect-ecd2a",
    storageBucket: "partner2connect-ecd2a.appspot.com",
    messagingSenderId: "939167039294",
    appId: "1:939167039294:web:3b0786bd46320aef8df66f",
    measurementId: "G-LDFX30EYRM"
};

// --- Initialize Firebase ---
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- Global State ---
let currentUser = null;
let projectData = null;
let projectCreatorUid = null;
let pendingTaskUpdate = { taskId: null, newStatus: null, originalCard: null }; 
let taskListenersAttached = false; // Flag to prevent duplicate listeners
let projectRef = null;
let projectId = null;

// --- DOM Elements (Grabbed once) ---
const projectTitle = document.getElementById('projectTitle');
const projectAuthor = document.getElementById('projectAuthor');
const projectDescription = document.getElementById('projectDescription');
const projectSkills = document.getElementById('projectSkills');
const joinButton = document.getElementById('joinButton');
const contactCreatorBtn = document.getElementById('contactCreatorBtn');
const chatMessagesDiv = document.getElementById('chatMessages');
const chatFooter = document.getElementById('chatFooter');
const chatForm = document.getElementById('chatForm');
const teamManagementContainer = document.getElementById('teamManagementContainer');
const teamHeader = document.getElementById('teamHeader');
const teamMembersList = document.getElementById('teamMembersList');
const joinRequestsSection = document.getElementById('joinRequestsSection');
const joinRequestsList = document.getElementById('joinRequestsList');
const manageTeamModal = document.getElementById('manageTeamModal');
const memberSelectionList = document.getElementById('memberSelectionList');
const confirmRemoveBtn = document.getElementById('confirmRemoveBtn');
const cancelRemoveBtn = document.getElementById('cancelRemoveBtn');
const creatorControls = document.getElementById('creatorControls');
const statusSelect = document.getElementById('statusSelect');
const deleteProjectBtn = document.getElementById('deleteProjectBtn');
const projectStatusDisplay = document.getElementById('projectStatusDisplay');
const taskManagerSection = document.getElementById('taskManagerSection');
const addTaskForm = document.getElementById('addTaskForm');
const kanbanBoard = document.getElementById('kanbanBoard');
const todoColumn = document.getElementById('todo-column');
const inprogressColumn = document.getElementById('inprogress-column');
const doneColumn = document.getElementById('done-column');
const githubLinkModal = document.getElementById('githubLinkModal');
const githubLinkForm = document.getElementById('githubLinkForm');
const githubLinkInput = document.getElementById('githubLinkInput');
const cancelGithubLinkBtn = document.getElementById('cancelGithubLinkBtn');
const header = document.querySelector('header');

// --- Utility Function ---
function stringToColor(str) {
    let hash = 0;
    if (!str || str.length === 0) return '#475569';
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    let color = '#';
    for (let i = 0; i < 3; i++) {
        let value = (hash >> (i * 8)) & 0xFF;
        color += ('00' + value.toString(16)).substr(-2);
    }
    return color;
}

// --- Main Function: Load Project Details ---
function loadProjectDetails(docSnap) {
    if (docSnap.exists()) {
        projectData = docSnap.data();
        projectCreatorUid = projectData.authorUid;
        
        // --- 1. Populate Header ---
        projectTitle.textContent = projectData.title;
        projectAuthor.innerHTML = `Created by: <a href="profile.html?uid=${projectData.authorUid}" class="text-fuchsia-400 hover:underline font-semibold">${projectData.authorEmail}</a>`;
        projectDescription.textContent = projectData.description;
        
        // --- 2. Populate Skills ---
        projectSkills.innerHTML = '';
        const skillsArray = Array.isArray(projectData.skills) ? projectData.skills : (projectData.skills || '').split(',').map(s => s.trim());
        skillsArray.forEach(skill => {
            if (!skill) return;
            const skillTag = document.createElement('span');
            skillTag.className = 'bg-slate-700 text-slate-300 text-xs font-medium mr-2 px-2.5 py-1 rounded-full';
            skillTag.textContent = skill;
            projectSkills.appendChild(skillTag);
        });
        
        // --- 3. Check User Roles ---
        const isCreator = currentUser.uid === projectCreatorUid;
        const isTeamMember = projectData.teamMemberUids?.includes(currentUser.uid);

        // --- 4. Update UI Based on Roles ---
        updateJoinButton(isTeamMember);
        renderTeamMembers(projectData.teamMembers || [], isCreator);
        
        const status = projectData.status || 'Actively Recruiting';
        let statusClass = 'bg-sky-500/10 text-sky-400';
        if (status === 'In Progress') statusClass = 'bg-yellow-500/10 text-yellow-400';
        if (status === 'Completed') statusClass = 'bg-green-500/10 text-green-400';
        projectStatusDisplay.innerHTML = `<span class="font-semibold px-3 py-1 rounded-full text-sm ${statusClass}">${status}</span>`;
        
        // --- THIS IS THE CHAT & TASK UI FIX ---
        if (isTeamMember) {
            // User is a member: show tasks, show chat input, load listeners
            taskManagerSection.style.display = 'block';
            chatFooter.style.display = 'block';
            contactCreatorBtn.style.display = 'none';
            setupChatListener();
            
            // --- THIS IS THE FIX ---
            // Only attach task/kanban listeners ONCE
            if (!taskListenersAttached) {
                setupTasksListener(); // The data listener
                setupTaskManagerListeners(); // The event listeners
                taskListenersAttached = true;
            }
            // --- END OF FIX ---

        } else {
            // User is NOT a member: hide tasks, hide chat input, show "members only"
            taskManagerSection.style.display = 'none';
            chatFooter.style.display = 'none';
            
            // Show "Contact Creator" button if not the creator
            if (!isCreator) {
                contactCreatorBtn.style.display = 'flex';
                const uids = [currentUser.uid, projectCreatorUid].sort();
                contactCreatorBtn.href = `dm.html?id=${uids.join('_')}`;
            } else {
                contactCreatorBtn.style.display = 'none';
            }
            
            // Show "Members Only" message in chat window
            chatMessagesDiv.innerHTML = `<div class="text-center p-8 h-full flex flex-col justify-center items-center"><svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 text-slate-500 mb-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clip-rule="evenodd" /></svg><h4 class="font-bold text-slate-200">Chat is for Members Only</h4><p class="text-slate-400 mt-1 text-sm">Join the project to participate in the discussion.</p></div>`;
        }
        // --- END OF CHAT & TASK UI FIX ---

        // --- THIS IS THE BUG FIX ---
        // Show Creator Controls only for creator
        if (isCreator) {
            creatorControls.style.display = 'block';
            joinRequestsSection.style.display = 'block'; // <-- THIS LINE IS THE FIX
            statusSelect.value = status;
            renderJoinRequests(projectData.joinRequests || []);
        } else {
            creatorControls.style.display = 'none';
            joinRequestsSection.style.display = 'none'; // <-- Good practice to hide it
        }
        // --- END OF BUG FIX ---

    } else {
        document.body.innerHTML = '<p class="text-red-500 text-center p-8">Error: Project not found.</p>';
    }
}

// --- Creator: Change Project Status ---
function handleStatusChange(e) {
    updateDoc(projectRef, { status: e.target.value });
}

// --- Creator: Delete Project ---
function handleDeleteProject() {
    // Use a custom modal instead of confirm()
    if (confirm('Are you sure you want to permanently delete this project? This action cannot be undone.')) {
        deleteDoc(projectRef)
            .then(() => {
                window.location.href = 'dashboard.html';
            })
            .catch(err => {
                console.error("Error deleting project:", err);
                alert("Error deleting project. Please try again.");
            });
    }
}

// --- Update Join Button State ---
function updateJoinButton(isTeamMember) {
    joinButton.disabled = false;
    const buttonText = joinButton.querySelector('.button-text');
    if (!buttonText) return; // Exit if button text span isn't found

    const isTeamFull = projectData.teamMembers && projectData.teamMemberLimit && projectData.teamMembers.length >= projectData.teamMemberLimit;

    if (isTeamFull && !isTeamMember) {
        buttonText.textContent = 'Team is Full';
        joinButton.disabled = true;
        return;
    }

    if (currentUser.uid === projectCreatorUid) {
        buttonText.textContent = 'You are the creator';
        joinButton.disabled = true;
    } else if (isTeamMember) {
        buttonText.textContent = 'You are a team member';
        joinButton.disabled = true;
    } else if (projectData.joinRequests?.some(req => req.uid === currentUser.uid)) {
        buttonText.textContent = 'Join Request Sent';
        joinButton.disabled = true;
    } else {
        buttonText.textContent = 'Request to Join Project';
    }
}

// --- Render Team Member List ---
function renderTeamMembers(members, isCreator) {
    const limit = projectData.teamMemberLimit || 'N/A';
    teamHeader.textContent = `Team Members (${members.length}/${limit})`;
    teamMembersList.innerHTML = '';
    teamManagementContainer.innerHTML = ''; 
    if(members.length === 0) {
        teamMembersList.innerHTML = '<p class="text-sm text-slate-500">No members have joined yet.</p>';
        return;
    }
    members.forEach(member => {
        const li = document.createElement('li');
        li.className = 'py-3 border-b border-slate-700';
        // Display name and regNo if they exist
        const displayName = member.name || member.email;
        const regNo = member.regNo ? `<span class="text-xs text-slate-400 block">${member.regNo}</span>` : '';
        
        li.innerHTML = `<a href="profile.html?uid=${member.uid}" class="text-slate-300 hover:text-fuchsia-400 font-medium hover:underline">${displayName}</a>${regNo}`;
        teamMembersList.appendChild(li);
    });
    // Add "Manage Team" button for creator
    if (isCreator && members.some(m => m.uid !== projectCreatorUid)) {
        const manageButton = document.createElement('button');
        manageButton.id = 'manageTeamBtn';
        manageButton.className = 'w-full mt-4 text-sm bg-slate-800 text-slate-300 font-semibold py-2 rounded-lg hover:bg-slate-700 transition';
        manageButton.textContent = 'Manage Team Members';
        teamManagementContainer.appendChild(manageButton);
    }
}

// --- Creator: Render Join Requests ---
function renderJoinRequests(requests) {
    joinRequestsList.innerHTML = '';
    const isTeamFull = projectData.teamMembers && projectData.teamMemberLimit && projectData.teamMembers.length >= projectData.teamMemberLimit;

    if (requests.length === 0) {
        joinRequestsList.innerHTML = '<p class="text-sm text-slate-500">No pending join requests.</p>';
        return;
    }
    requests.forEach(req => {
        const div = document.createElement('div');
        div.className = 'flex flex-col sm:flex-row justify-between sm:items-center p-3 bg-slate-800/50 rounded-lg gap-2';
        
        const acceptButtonDisabled = isTeamFull ? 'disabled' : '';
        const acceptButtonClasses = isTeamFull ? 'bg-slate-500 cursor-not-allowed' : 'bg-teal-500 hover:bg-teal-600';
        
        // Store the full request object data on the buttons
        const requestData = JSON.stringify(req).replace(/'/g, "&apos;"); // Handle apostrophes
        
        const displayName = req.name || req.email;
        const regNo = req.regNo ? `<span class="text-xs text-slate-400 block">${req.regNo}</span>` : '';

        div.innerHTML = `
            <div>
                <a href="profile.html?uid=${req.uid}" class="text-slate-200 font-medium hover:underline">${displayName}</a>
                ${regNo}
            </div>
            <div class="flex-shrink-0 flex gap-2">
                <button data-request='${requestData}' class="accept-request-btn text-xs text-white px-3 py-1 rounded-md transition ${acceptButtonClasses}" ${acceptButtonDisabled}>Accept</button>
                <button data-request='${requestData}' class="decline-request-btn text-xs bg-rose-500 text-white px-3 py-1 rounded-md hover:bg-rose-600 transition">Decline</button>
            </div>`;
        joinRequestsList.appendChild(div);
    });
}

// --- User: Send Join Request ---
async function handleJoinRequest() {
    joinButton.disabled = true;
    const buttonText = joinButton.querySelector('.button-text');
    if (buttonText) buttonText.textContent = 'Sending...';

    try {
        // 1. Get the current user's profile
        const profileRef = doc(db, "profiles", currentUser.uid);
        const profileSnap = await getDoc(profileRef);

        if (!profileSnap.exists()) {
            alert("Error: Your profile is not set up. Please set up your profile before joining a project.");
            window.location.href = `profile.html?uid=${currentUser.uid}&new=true`;
            return;
        }

        // 2. Create the full request object
        const profileData = profileSnap.data();
        const request = { 
            uid: currentUser.uid, 
            email: currentUser.email,
            name: profileData.name || '',
            regNo: profileData.regNo || ''
        };
        
        // 3. Update the project and send notification
        await updateDoc(projectRef, { joinRequests: arrayUnion(request) });
        await addDoc(collection(db, "notifications"), { 
            recipientUid: projectCreatorUid, 
            read: false, 
            message: `${request.name || request.email} has requested to join your project "${projectData.title}".`, 
            link: `project.html?id=${projectId}`, 
            createdAt: serverTimestamp() 
        });
        
        if (buttonText) buttonText.textContent = 'Request Sent';

    } catch (error) {
        console.error("Error sending join request:", error);
        alert(`Could not send join request. Error: ${error.message}`);
        if (buttonText) buttonText.textContent = 'Request to Join Project';
        joinButton.disabled = false;
    }
}

// --- Creator: Handle Join Requests ---
async function handleJoinRequestClick(e) {
    const target = e.target;
    // Check if the clicked element *or* its parent has the data-request attribute
    const button = target.closest('[data-request]');
    if (!button) return; // Click was not on a button

    // Get the full request object from the button
    const request = JSON.parse(button.dataset.request.replace(/&apos;/g, "'")); // Un-handle apostrophes

    if (button.classList.contains('accept-request-btn')) {
        button.disabled = true;
        button.textContent = 'Accepting...';
        try {
            // Use the full request object for both arrayRemove and arrayUnion
            await updateDoc(projectRef, { 
                joinRequests: arrayRemove(request), 
                teamMembers: arrayUnion(request), // Adds the full profile object
                teamMemberUids: arrayUnion(request.uid) 
            });
            await addDoc(collection(db, "notifications"), { 
                recipientUid: request.uid, 
                read: false, 
                message: `Your request to join "${projectData.title}" has been accepted.`, 
                link: `project.html?id=${projectId}`, 
                createdAt: serverTimestamp() 
            });
        } catch (error) {
            console.error("Error accepting request:", error);
            alert("Error processing request. Please try again.");
            button.disabled = false;
            button.textContent = 'Accept';
        }
    }
    if (button.classList.contains('decline-request-btn')) {
        button.disabled = true;
        try {
            // Use the full request object for arrayRemove
            await updateDoc(projectRef, { joinRequests: arrayRemove(request) });
            await addDoc(collection(db, "notifications"), { 
                recipientUid: request.uid, 
                read: false, 
                message: `Your request to join "${projectData.title}" has been declined.`, 
                link: 'dashboard.html', 
                createdAt: serverTimestamp() 
            });
        } catch (error) {
             console.error("Error declining request:", error);
             alert("Error processing request. Please try again.");
             button.disabled = false;
             button.textContent = 'Decline';
        }
    }
}

// --- Creator: Manage Team Modal ---
function handleManageTeamClick(e) {
    if (e.target.id === 'manageTeamBtn') {
        memberSelectionList.innerHTML = ''; 
        projectData.teamMembers.forEach(member => {
            if (member.uid === projectCreatorUid) return; // Can't remove self
            const div = document.createElement('div');
            div.className = 'flex items-center space-x-3 p-3 rounded-lg hover:bg-slate-800 transition';
            div.innerHTML = `<input type="checkbox" id="member-${member.uid}" value='${JSON.stringify(member).replace(/'/g, "&apos;")}' class="h-4 w-4 text-rose-600 bg-slate-700 border-slate-600 rounded focus:ring-rose-500"><label for="member-${member.uid}" class="text-slate-300 font-medium">${member.name || member.email}</label>`;
            memberSelectionList.appendChild(div);
        });
        manageTeamModal.style.display = 'flex';
    }
}

async function handleConfirmRemove() {
    const selectedCheckboxes = memberSelectionList.querySelectorAll('input[type="checkbox"]:checked');
    if (selectedCheckboxes.length === 0) return alert('Please select at least one member to remove.');
    
    if (!confirm(`Are you sure you want to remove ${selectedCheckboxes.length} member(s)?`)) return;

    const membersToRemove = Array.from(selectedCheckboxes).map(cb => JSON.parse(cb.value.replace(/&apos;/g, "'")));
    const uidsToRemove = membersToRemove.map(m => m.uid);
    
    try {
        await updateDoc(projectRef, { 
            teamMembers: arrayRemove(...membersToRemove), 
            teamMemberUids: arrayRemove(...uidsToRemove) 
        });
        // Send notifications to removed users
        uidsToRemove.forEach(async (uid) => {
            await addDoc(collection(db, "notifications"), { 
                recipientUid: uid, 
                read: false, 
                message: `You have been removed from the project "${projectData.title}".`, 
                link: 'dashboard.html', 
                createdAt: serverTimestamp() 
            });
        });
    } catch (error) { 
        console.error("Error removing team members:", error);
        alert("Error removing members. Please try again.");
    } finally { 
        manageTeamModal.style.display = 'none'; 
    }
}

function handleCancelRemove() {
    manageTeamModal.style.display = 'none';
}

// --- Member: Setup Chat Listener ---
function setupChatListener() {
    if (!projectId) return;
    const messagesRef = collection(db, "projects", projectId, "messages");
    const q = query(messagesRef, orderBy("timestamp", "asc"));
    
    onSnapshot(q, (snapshot) => {
        chatMessagesDiv.innerHTML = '';
        snapshot.forEach(doc => {
            const msg = doc.data();
            const isSender = msg.senderUid === currentUser.uid;
            const msgContainer = document.createElement('div');
            msgContainer.className = `flex items-start gap-3 mb-4 ${isSender ? 'justify-end' : 'justify-start'}`;
            
            const avatar = document.createElement('div');
            avatar.className = 'w-9 h-9 rounded-full flex-shrink-0 flex items-center justify-center text-white font-bold text-sm shadow-inner';
            avatar.style.backgroundColor = stringToColor(msg.senderEmail);
            avatar.textContent = (msg.senderEmail || 'U').charAt(0).toUpperCase();
            
            const msgBubble = document.createElement('div');
            const time = msg.timestamp ? new Date(msg.timestamp.seconds * 1000).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '';
            
            msgBubble.className = `p-3 rounded-xl max-w-xs shadow-sm ${isSender ? 'bg-gradient-to-br from-fuchsia-600 to-purple-600 text-white rounded-br-none' : 'bg-slate-700 text-slate-200 rounded-bl-none'}`;
            msgBubble.innerHTML = `<p class="text-sm leading-relaxed">${msg.text || ''}</p><p class="text-xs opacity-70 text-right mt-1.5">${time}</p>`;
            
            if (isSender) { msgContainer.appendChild(msgBubble); msgContainer.appendChild(avatar); } 
            else { msgContainer.appendChild(avatar); msgContainer.appendChild(msgBubble); }
            chatMessagesDiv.appendChild(msgContainer);
        });
        chatMessagesDiv.scrollTop = chatMessagesDiv.scrollHeight;
    }, (error) => {
        console.error("Chat listener error:", error);
        // This error is expected for non-members, the UI handles hiding the chat.
    });
}

// --- Member: Send Chat Message ---
async function handleChatSubmit(e) {
    e.preventDefault();
    const messageInput = document.getElementById('messageInput');
    const text = messageInput.value.trim();

    if (!text) return;

    const sendButton = document.getElementById('sendButton');
    sendButton.disabled = true;

    try {
        const messagesRef = collection(db, "projects", projectId, "messages");
        await addDoc(messagesRef, { 
            text: text, 
            senderEmail: currentUser.email, 
            senderUid: currentUser.uid,
            timestamp: serverTimestamp()
        });
        messageInput.value = '';
    } catch (error) {
        console.error("CRITICAL ERROR SENDING MESSAGE:", error);
        alert(`Message failed to send. Error: ${error.message}`);
    } finally { 
        sendButton.disabled = false;
    }
}

// --- Member: Setup Task Data Listener ---
function setupTasksListener() {
    if (!projectId) return;
    const tasksRef = collection(db, "projects", projectId, "tasks");
    const q = query(tasksRef, orderBy("createdAt", "desc"));

    onSnapshot(q, (snapshot) => {
        const tasks = { todo: [], inprogress: [], done: [] };
        snapshot.forEach(doc => {
            const task = { id: doc.id, ...doc.data() };
            if (tasks[task.status]) {
                tasks[task.status].push(task);
            }
        });

        ['todo', 'inprogress', 'done'].forEach(status => {
            const column = document.getElementById(`${status}-column`);
            if (!column) return; // Guard clause
            column.innerHTML = ''; // Clear column
            tasks[status].forEach(task => {
                const taskCard = document.createElement('div');
                const isTaskOwner = currentUser.uid === task.createdBy.uid;

                taskCard.className = `task-card ${isTaskOwner ? 'cursor-grab' : 'cursor-not-allowed opacity-70'}`;
                taskCard.setAttribute('draggable', isTaskOwner);
                taskCard.dataset.id = task.id;

                const githubLinkHTML = task.githubLink ? `<a href="${task.githubLink}" target="_blank" rel="noopener noreferrer" class="text-fuchsia-400 hover:underline text-xs mt-2 block break-all">View on GitHub &rarr;</a>` : '';
                
                const deleteButtonHTML = isTaskOwner
                    ? `<button data-id="${task.id}" class="delete-task-btn text-slate-500 hover:text-rose-400 text-lg leading-none">&times;</button>`
                    : '';

                taskCard.innerHTML = `
                    <p class="text-slate-200 text-sm">${task.text}</p>
                    ${githubLinkHTML}
                    <div class="text-xs text-slate-400 mt-2 flex justify-between items-center">
                        <span>By: ${task.createdBy.email.split('@')[0]}</span>
                        ${deleteButtonHTML}
                    </div>
                `;
                column.appendChild(taskCard);
            });
        });
    });
}

// --- Member: Add Task Form ---
async function handleAddTask(e) {
    e.preventDefault();
    const taskInput = document.getElementById('taskInput');
    const text = taskInput.value.trim();
    if (!text || !currentUser || !projectId) return; 
    
    try {
        const tasksRef = collection(db, "projects", projectId, "tasks");
        await addDoc(tasksRef, { 
            text: text, 
            status: 'todo', 
            createdAt: serverTimestamp(), 
            createdBy: { uid: currentUser.uid, email: currentUser.email } 
        });
        taskInput.value = '';
    } catch (error) {
        console.error("Error adding task:", error);
        alert(`Error adding task: ${error.message}`);
    }
}

// --- Member: Delete Task Button ---
async function handleKanbanClick(e) {
    if (e.target.classList.contains('delete-task-btn')) {
        const taskId = e.target.dataset.id;
        // Use a custom modal instead of confirm()
        if (confirm('Are you sure you want to delete this task?')) {
            try {
                const taskRef = doc(db, "projects", projectId, "tasks", taskId);
                await deleteDoc(taskRef);
            } catch (error) {
                console.error("Error deleting task:", error);
                alert(`Error deleting task: ${error.message}`);
            }
        }
    }
}

// --- Member: Kanban Drag/Drop ---
function handleDragStart(e) {
    if (e.target.classList.contains('task-card') && e.target.draggable) {
        e.dataTransfer.setData('text/plain', e.target.dataset.id);
        setTimeout(() => { e.target.classList.add('opacity-50'); }, 0);
    } else if (e.target.classList.contains('task-card') && !e.target.draggable) {
        e.preventDefault(); // Prevent dragging if not owner
    }
}

function handleDragEnd(e) {
    if (e.target.classList.contains('task-card')) {
        e.target.classList.remove('opacity-50');
    }
}

function handleDragOver(e) {
    e.preventDefault();
    const container = e.currentTarget.closest('.kanban-column-container');
    container.classList.add('drag-over');
}

function handleDragLeave(e) {
    const container = e.currentTarget.closest('.kanban-column-container');
    container.classList.remove('drag-over');
}

async function handleDrop(e) {
    e.preventDefault();
    const column = e.currentTarget; // This is the column (todo-column, etc.)
    const container = column.closest('.kanban-column-container');
    container.classList.remove('drag-over');
    
    const taskId = e.dataTransfer.getData('text/plain');
    if (!taskId) return; // No valid task ID was dropped

    const newStatus = column.id.split('-')[0]; // 'todo', 'inprogress', or 'done'
    const taskRef = doc(db, "projects", projectId, "tasks", taskId);
    
    try {
        if (newStatus === 'done') {
            // Show GitHub link modal before updating
            const taskSnap = await getDoc(taskRef);
            if (!taskSnap.exists()) return;
            pendingTaskUpdate = { taskId, newStatus };
            githubLinkInput.value = taskSnap.data().githubLink || '';
            githubLinkModal.style.display = 'flex';
        } else {
            // Just update status for 'todo' or 'inprogress'
            await updateDoc(taskRef, { status: newStatus });
        }
    } catch (error) {
        console.error("Error updating task status:", error);
        alert(`Error moving task: ${error.message}`);
    }
}

// --- Member: GitHub Link Modal Handlers ---
async function handleGithubFormSubmit(e) {
    e.preventDefault();
    const { taskId, newStatus } = pendingTaskUpdate;
    if (!taskId || !newStatus) return;
    
    const githubLink = githubLinkInput.value.trim();
    const taskRef = doc(db, "projects", projectId, "tasks", taskId);
    const updateData = { status: newStatus };
    if (githubLink) {
        updateData.githubLink = githubLink;
    }
    
    try {
        await updateDoc(taskRef, updateData);
    } catch (error) {
        console.error("Error saving GitHub link:", error);
        alert(`Error saving task: ${error.message}`);
    } finally {
        githubLinkModal.style.display = 'none';
        pendingTaskUpdate = { taskId: null, newStatus: null };
    }
}

async function handleGithubCancel() {
    // This now acts as a "Skip" button
    const { taskId, newStatus } = pendingTaskUpdate;
    if (taskId && newStatus) {
         try {
            const taskRef = doc(db, "projects", projectId, "tasks", taskId);
            await updateDoc(taskRef, { status: newStatus }); // Move to Done without link
         } catch (error) {
            console.error("Error updating task status (skip):", error);
            alert(`Error moving task: ${error.message}`);
         }
    }
    githubLinkModal.style.display = 'none';
    pendingTaskUpdate = { taskId: null, newStatus: null };
}

// --- Member: Setup Task Event Listeners (Add, Drag, Drop, etc.) ---
function setupTaskManagerListeners() {
    addTaskForm.addEventListener('submit', handleAddTask);
    kanbanBoard.addEventListener('click', handleKanbanClick);
    kanbanBoard.addEventListener('dragstart', handleDragStart);
    kanbanBoard.addEventListener('dragend', handleDragEnd);
    
    [todoColumn, inprogressColumn, doneColumn].forEach(column => {
        column.addEventListener('dragover', handleDragOver);
        column.addEventListener('dragleave', handleDragLeave);
        column.addEventListener('drop', handleDrop);
    });

    githubLinkForm.addEventListener('submit', handleGithubFormSubmit);
    cancelGithubLinkBtn.addEventListener('click', handleGithubCancel);
} // --- End of setupTaskManagerListeners() ---

// --- Dynamic Background Effect ---
function handleMouseMove(e) {
    document.documentElement.style.setProperty('--cursor-x', e.clientX + 'px');
    document.documentElement.style.setProperty('--cursor-y', e.clientY + 'px');
}

function handleScroll() {
    if (window.scrollY > 10) header.classList.add('header-scrolled');
    else header.classList.remove('header-scrolled');
}

// --- Primary Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    // Get Project ID from URL
    const params = new URLSearchParams(window.location.search);
    projectId = params.get('id'); // Set global projectId
    
    if (!projectId) {
        document.body.innerHTML = '<p class="text-red-500 text-center p-8">Error: No project ID specified.</p>';
        return;
    }

    // Set global projectRef
    projectRef = doc(db, "projects", projectId);
    
    // Auth Listener
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            currentUser = user;
            // Start snapshot listener for project details
            onSnapshot(projectRef, loadProjectDetails, (error) => {
                console.error("Error loading project details:", error);
                document.body.innerHTML = `<p class="text-red-500 text-center p-8">Error loading project: ${error.message}</p>`;
            });
        } else {
            window.location.href = 'login.html';
        }
    });

    // Add static listeners
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('scroll', handleScroll);
    statusSelect.addEventListener('change', handleStatusChange);
    deleteProjectBtn.addEventListener('click', handleDeleteProject);
    joinButton.addEventListener('click', handleJoinRequest);
    joinRequestsList.addEventListener('click', handleJoinRequestClick);
    teamManagementContainer.addEventListener('click', handleManageTeamClick);
    confirmRemoveBtn.addEventListener('click', handleConfirmRemove);
    cancelRemoveBtn.addEventListener('click', handleCancelRemove);
    chatForm.addEventListener('submit', handleChatSubmit);
});

