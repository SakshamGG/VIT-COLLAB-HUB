import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { 
    getFirestore, doc, getDoc, collection, addDoc, query, 
    onSnapshot, serverTimestamp, orderBy, setDoc, updateDoc 
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js"; // <-- This line was fixed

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

document.addEventListener('DOMContentLoaded', () => {
    const chatHeader = document.getElementById('chatHeader');
    const chatMessagesDiv = document.getElementById('chatMessages');
    const chatForm = document.getElementById('chatForm');
    const messageInput = document.getElementById('messageInput');
    const sendButton = document.getElementById('sendButton');
    const header = document.querySelector('header');
    
    const params = new URLSearchParams(window.location.search);
    const conversationId = params.get('id'); // This will be uid1_uid2
    let currentUser = null;
    let otherUser = null; 
    let conversationRef = null;

    window.addEventListener('mousemove', e => {
        document.documentElement.style.setProperty('--cursor-x', e.clientX + 'px');
        document.documentElement.style.setProperty('--cursor-y', e.clientY + 'px');
    });
    window.addEventListener('scroll', () => {
        if (window.scrollY > 10) header.classList.add('header-scrolled');
        else header.classList.remove('header-scrolled');
    });

    if (!conversationId) {
        document.body.innerHTML = '<p class="text-red-500 text-center p-8">Error: No conversation specified.</p>';
        return;
    }
    
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            currentUser = user;
            messageInput.placeholder = "Connecting...";

            try {
                // This logic now works for links from dashboard AND project page
                const uids = conversationId.split('_');
                const otherUid = uids.find(uid => uid !== currentUser.uid);
                
                if (!otherUid) {
                    throw new Error("Could not determine other user's ID from conversation ID.");
                }

                // Get the other user's profile to display their name
                const profileRef = doc(db, "profiles", otherUid);
                const profileSnap = await getDoc(profileRef);
                
                if (!profileSnap.exists()) {
                    // Check if profile exists, if not, they might be an old user
                    // For now, we'll throw an error, but you could fallback to email
                    const userEmail = "User (no profile)"; 
                    // Let's try to get profile by other means or just use a placeholder
                    console.warn(`Could not find profile for user ID: ${otherUid}. They may need to create one.`);
                    // We can still proceed, but with limited info
                    otherUser = { email: "unknown@user.com", name: "Unknown User" }; // Placeholder
                    
                    // Let's check if we can get the user's email from the conversation participants
                    // This part assumes the conversation might exist
                } else {
                    otherUser = profileSnap.data();
                }

                
                // Set the conversation reference
                conversationRef = doc(db, "conversations", conversationId);
                const conversationDoc = await getDoc(conversationRef);
                
                // If the conversation doc doesn't exist, create it.
                if (!conversationDoc.exists()) {
                    // We need the other user's email, which we might not have if their profile is missing
                    // Let's assume the profile MUST exist to start a chat
                    if (!profileSnap.exists()) {
                         throw new Error(`Cannot create conversation: Profile for user ${otherUid} not found.`);
                    }

                    await setDoc(conversationRef, {
                        participantUids: uids.sort(), // uids is already sorted from project.js/members.js
                        participants: [
                            { uid: currentUser.uid, email: currentUser.email, name: (await getDoc(doc(db, "profiles", currentUser.uid))).data().name || currentUser.email },
                            { uid: otherUser.uid, email: otherUser.email, name: otherUser.name || otherUser.email } // Use otherUser data
                        ],
                        lastMessage: '',
                        lastMessageTimestamp: serverTimestamp()
                    });
                }
                
                // Now that we're sure the conversation exists, let's get the display name
                const finalConvoDoc = await getDoc(conversationRef);
                const participants = finalConvoDoc.data().participants;
                const otherParticipant = participants.find(p => p.uid === otherUid);
                const displayName = otherParticipant.name || otherParticipant.email.split('@')[0];
                chatHeader.textContent = `Conversation with ${displayName}`;


                // All checks passed, set up the chat
                setupChatListener();
                messageInput.placeholder = "Type your message...";
                messageInput.disabled = false;
                sendButton.disabled = false;

            } catch (error) {
                console.error("FATAL: Chat initialization failed. Details:", error);
                chatHeader.textContent = "Error Loading Chat";
                chatMessagesDiv.innerHTML = `<p class="text-rose-400 p-4 text-center">Could not load this conversation. Please go back and try again. (Check console for details)</p>`;
                messageInput.placeholder = "Chat unavailable";
            }
        } else {
            window.location.href = 'login.html';
        }
    });

    function setupChatListener() {
        const messagesRef = collection(db, "conversations", conversationId, "messages");
        const q = query(messagesRef, orderBy("timestamp"));
        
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
                msgBubble.innerHTML = `<p class="text-sm leading-relaxed whitespace-pre-wrap">${msg.text}</p><p class="text-xs opacity-70 text-right mt-1.5">${time}</p>`;
                
                if (isSender) {
                    msgContainer.appendChild(msgBubble);
                    msgContainer.appendChild(avatar);
                } else {
                    msgContainer.appendChild(avatar);
                    msgContainer.appendChild(msgBubble);
                }
                chatMessagesDiv.appendChild(msgContainer);
            });
            chatMessagesDiv.scrollTop = chatMessagesDiv.scrollHeight;
        }, (error) => {
            // This is where the security rule error will be caught
            console.error("Chat listener failed:", error);
             chatHeader.textContent = "Error Loading Chat";
             chatMessagesDiv.innerHTML = `<p class="text-rose-400 p-4 text-center">Could not load this conversation. This is likely a security rule issue. (Check console for details)</p>`;
             messageInput.placeholder = "Chat unavailable";
        });
    }
    
    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const text = messageInput.value.trim();
        
        if (!text) return;

        sendButton.disabled = true;

        try {
            const messageData = { 
                text: text, 
                senderUid: currentUser.uid, 
                senderEmail: currentUser.email, 
                timestamp: serverTimestamp()
            };
            
            const messagesRef = collection(db, "conversations", conversationId, "messages");
            await addDoc(messagesRef, messageData);

            // Update the parent conversation doc with the last message
            await updateDoc(conversationRef, {
                lastMessage: text,
                lastMessageTimestamp: serverTimestamp()
            });

            messageInput.value = '';
        } catch (error) {
            console.error("Error sending message:", error);
            alert("Message failed to send. Please check your internet connection and try again.");
        } finally {
            sendButton.disabled = false;
        }
    });
});

