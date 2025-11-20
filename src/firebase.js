import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken } from 'firebase/auth';
import { getFirestore, doc, collection, addDoc, serverTimestamp, query, orderBy, limit } from 'firebase/firestore';

// ====================================================================
// 1. Firebase Configuration
// ====================================================================

const firebaseConfig = typeof __firebase_config !== 'undefined'
    ? JSON.parse(__firebase_config)
    : {
        apiKey: "AIzaSyBfP3JpPG38fOwplVE0_-BauUHtFUeNFp8",
        authDomain: "aethelgard-8c1b0.firebaseapp.com",
        projectId: "aethelgard-8c1b0",
        storageBucket: "aethelgard-8c1b0.firebasestorage.app",
        messagingSenderId: "634241208782",
        appId: "1:634241208782:web:d94d2364baf663c086db9f",
        measurementId: "G-JKDL9GEKZV"
    };

const appId = typeof __app_id !== 'undefined'
    ? __app_id
    : (firebaseConfig?.appId || 'default-aethelgard-app-id');

const initialAuthToken = typeof __initial_auth_token !== 'undefined'
    ? __initial_auth_token
    : null;

// ====================================================================
// 2. Initialize Services
// ====================================================================

export const firebaseApp = initializeApp(firebaseConfig);
export const db = getFirestore(firebaseApp);
export const auth = getAuth(firebaseApp);

// ====================================================================
// 3. Authentication Utility
// ====================================================================

export async function authenticateUser() {
    try {
        if (initialAuthToken) {
            return await signInWithCustomToken(auth, initialAuthToken);
        } else {
            return await signInAnonymously(auth);
        }
    } catch (error) {
        console.error("Auth failed:", error);
        return await signInAnonymously(auth);
    }
}

// ====================================================================
// 4. Path Utilities
// ====================================================================

export function getPlayerDocRef(userId) {
    if (!userId) throw new Error("User ID required");
    return doc(db, 'artifacts', appId, 'users', userId, 'data', 'playerState');
}

export function getPublicCollectionRef(collectionName) {
    return collection(db, 'artifacts', appId, 'public', 'data', collectionName);
}

export function getOnlinePlayerDocRef(userId) {
    if (!userId) throw new Error("User ID required");
    return doc(getPublicCollectionRef('onlinePlayers'), userId);
}

// ====================================================================
// 5. Chat & PVP Utilities
// ====================================================================

export function getChatRoomId(uid1, uid2) {
    return [uid1, uid2].sort().join('_');
}

export function getChatQuery(roomId) {
    const chatRef = collection(db, 'artifacts', appId, 'public', 'data', 'chats', roomId, 'messages');
    return query(chatRef, orderBy('timestamp', 'asc'), limit(50));
}

export async function sendChatMessage(roomId, senderId, senderName, text, type = 'normal') {
    const chatRef = collection(db, 'artifacts', appId, 'public', 'data', 'chats', roomId, 'messages');
    await addDoc(chatRef, {
        senderId,
        senderName,
        text,
        type,
        timestamp: serverTimestamp()
    });
}