import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore"
import { getFirebaseFirestore } from "./config"
import type { UserProfile, Match, Conversation, Message, Booking, Notification } from "../types"

// Get Firestore instance
const db = getFirebaseFirestore()

// Mock data for offline fallback
const MOCK_USER_PROFILE: UserProfile = {
  uid: "mock-user-123",
  displayName: "Demo User",
  email: "demo@example.com",
  photoURL: "/placeholder.svg?height=100&width=100",
  location: "San Francisco, CA",
  bio: "This is a demo profile for offline mode. When you're back online, you'll see your real profile data.",
  skillsOffered: ["JavaScript", "React", "Next.js", "UI Design"],
  skillsWanted: ["Python", "Data Science", "Spanish", "Photography"],
  createdAt: new Date(),
  updatedAt: new Date(),
}

// Helper function to check if we're offline
function isOffline() {
  return typeof navigator !== "undefined" && !navigator.onLine
}

// Helper function to handle Firestore operations with offline fallback
async function handleFirestoreOperation<T>(
  operation: () => Promise<T>,
  fallback: T,
  errorMessage: string,
  offlineFallback?: T,
): Promise<T> {
  // If we're offline and have an offline fallback, return it immediately
  if (isOffline() && offlineFallback !== undefined) {
    console.log("Operating in offline mode, using fallback data")
    return offlineFallback
  }

  try {
    return await operation()
  } catch (error) {
    console.error(`${errorMessage}:`, error)

    // If the error is because we're offline, use the offline fallback if provided
    if (
      error instanceof Error &&
      (error.message.includes("offline") || error.message.includes("network")) &&
      offlineFallback !== undefined
    ) {
      console.log("Network error detected, using fallback data")
      return offlineFallback
    }

    return fallback
  }
}

// User Profiles
export async function createUserProfile(userId: string, profileData: Omit<UserProfile, "uid">) {
  return handleFirestoreOperation(
    async () => {
      await setDoc(doc(db, "users", userId), {
        ...profileData,
        uid: userId,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    },
    undefined,
    "Error creating user profile",
  )
}

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  return handleFirestoreOperation(
    async () => {
      const docRef = doc(db, "users", userId)
      const docSnap = await getDoc(docRef)

      if (docSnap.exists()) {
        return { uid: docSnap.id, ...docSnap.data() } as UserProfile
      }
      return null
    },
    null,
    "Error fetching user profile",
    MOCK_USER_PROFILE, // Provide mock data for offline mode
  )
}

export async function updateUserProfile(userId: string, profileData: Partial<UserProfile>) {
  return handleFirestoreOperation(
    async () => {
      await updateDoc(doc(db, "users", userId), {
        ...profileData,
        updatedAt: new Date(),
      })
    },
    undefined,
    "Error updating user profile",
  )
}

// Mock data for matches
const MOCK_MATCHES = {
  twoWayMatches: [
    {
      id: "mock-match1",
      displayName: "Sarah Johnson",
      photoURL: "/placeholder.svg?height=40&width=40",
      location: "New York, NY",
      matchedSkills: {
        theyOffer: ["Spanish", "Photography"],
        youOffer: ["Web Development", "JavaScript"],
      },
    },
    {
      id: "mock-match2",
      displayName: "Michael Chen",
      photoURL: "/placeholder.svg?height=40&width=40",
      location: "Seattle, WA",
      matchedSkills: {
        theyOffer: ["UI Design"],
        youOffer: ["React"],
      },
    },
  ],
  oneWayMatches: [
    {
      id: "mock-match3",
      displayName: "Emily Rodriguez",
      photoURL: "/placeholder.svg?height=40&width=40",
      location: "Austin, TX",
      matchedSkills: {
        theyOffer: ["Content Writing", "SEO"],
        youOffer: [],
      },
    },
    {
      id: "mock-match4",
      displayName: "David Kim",
      photoURL: "/placeholder.svg?height=40&width=40",
      location: "Chicago, IL",
      matchedSkills: {
        theyOffer: [],
        youOffer: ["Web Development", "React"],
      },
    },
  ],
}

// Matches
export async function getMatches(userId: string): Promise<{ twoWayMatches: Match[]; oneWayMatches: Match[] }> {
  return handleFirestoreOperation(
    async () => {
      // In a real app, this would query the database for actual matches
      // For this demo, we'll return mock data
      return MOCK_MATCHES
    },
    { twoWayMatches: [], oneWayMatches: [] },
    "Error fetching matches",
    MOCK_MATCHES, // Provide mock data for offline mode
  )
}

// Mock data for conversations
const MOCK_CONVERSATIONS = [
  {
    id: "mock-conv1",
    participants: ["user123", "user456"],
    otherUser: {
      uid: "user456",
      displayName: "Sarah Johnson",
      photoURL: "/placeholder.svg?height=40&width=40",
      location: "New York, NY",
    },
    lastMessage: {
      senderId: "user456",
      text: "Looking forward to our Spanish lesson tomorrow!",
      timestamp: new Date(Date.now() - 3600000), // 1 hour ago
    },
    updatedAt: new Date(Date.now() - 3600000),
  },
  {
    id: "mock-conv2",
    participants: ["user123", "user789"],
    otherUser: {
      uid: "user789",
      displayName: "Michael Chen",
      photoURL: "/placeholder.svg?height=40&width=40",
      location: "Seattle, WA",
    },
    lastMessage: {
      senderId: "user123",
      text: "I can help you with React next week. Does Tuesday work for you?",
      timestamp: new Date(Date.now() - 86400000), // 1 day ago
    },
    updatedAt: new Date(Date.now() - 86400000),
  },
]

export async function getConversations(userId: string): Promise<Conversation[]> {
  return handleFirestoreOperation(
    async () => {
      // In a real app, this would query the database for actual conversations
      return MOCK_CONVERSATIONS
    },
    [],
    "Error fetching conversations",
    MOCK_CONVERSATIONS, // Provide mock data for offline mode
  )
}

// Mock messages
const MOCK_MESSAGES: Record<string, Message[]> = {
  "mock-conv1": [
    {
      id: "msg1",
      senderId: "user456",
      text: "Hi there! I saw we matched on Spanish and Web Development.",
      timestamp: new Date(Date.now() - 86400000 * 2), // 2 days ago
    },
    {
      id: "msg2",
      senderId: "user123",
      text: "Hey! Yes, I'd love to exchange skills. I can help you with web development.",
      timestamp: new Date(Date.now() - 86400000 * 2 + 3600000), // 2 days ago + 1 hour
    },
    {
      id: "msg3",
      senderId: "user456",
      text: "That sounds great! I can teach you Spanish. When are you available?",
      timestamp: new Date(Date.now() - 86400000), // 1 day ago
    },
    {
      id: "msg4",
      senderId: "user123",
      text: "I'm free on weekends. How about Saturday morning?",
      timestamp: new Date(Date.now() - 86400000 + 3600000), // 1 day ago + 1 hour
    },
    {
      id: "msg5",
      senderId: "user456",
      text: "Saturday works for me. Let's do 10am?",
      timestamp: new Date(Date.now() - 3600000 * 2), // 2 hours ago
    },
    {
      id: "msg6",
      senderId: "user123",
      text: "Perfect! Looking forward to it.",
      timestamp: new Date(Date.now() - 3600000), // 1 hour ago
    },
  ],
  "mock-conv2": [
    {
      id: "msg7",
      senderId: "user789",
      text: "Hello! I'm interested in learning React. Can you help?",
      timestamp: new Date(Date.now() - 86400000 * 3), // 3 days ago
    },
    {
      id: "msg8",
      senderId: "user123",
      text: "Hi Michael! I'd be happy to help you learn React.",
      timestamp: new Date(Date.now() - 86400000 * 3 + 3600000), // 3 days ago + 1 hour
    },
    {
      id: "msg9",
      senderId: "user789",
      text: "Great! I have some basic JavaScript knowledge. Where should I start?",
      timestamp: new Date(Date.now() - 86400000 * 2), // 2 days ago
    },
    {
      id: "msg10",
      senderId: "user123",
      text: "Let's start with the fundamentals. When are you available for a session?",
      timestamp: new Date(Date.now() - 86400000), // 1 day ago
    },
    {
      id: "msg11",
      senderId: "user789",
      text: "I'm available next Tuesday afternoon. Does that work for you?",
      timestamp: new Date(Date.now() - 86400000 + 7200000), // 1 day ago + 2 hours
    },
    {
      id: "msg12",
      senderId: "user123",
      text: "I can help you with React next week. Does Tuesday work for you?",
      timestamp: new Date(Date.now() - 86400000 + 10800000), // 1 day ago + 3 hours
    },
  ],
}

export async function sendMessage(conversationId: string, message: Omit<Message, "id">): Promise<void> {
  if (isOffline()) {
    console.log("Offline mode: Message will be sent when back online", { conversationId, message })
    return
  }

  // In a real app, this would add a message to the database
  console.log("Sending message to conversation", conversationId, message)
}

export function subscribeToMessages(conversationId: string, callback: (messages: Message[]) => void) {
  // If offline, return mock data immediately
  if (isOffline()) {
    const mockConvId = conversationId.startsWith("mock") ? conversationId : "mock-conv1"
    setTimeout(() => {
      callback(MOCK_MESSAGES[mockConvId] || MOCK_MESSAGES["mock-conv1"])
    }, 100)

    return () => {}
  }

  // In a real app, this would set up a real-time listener for messages
  setTimeout(() => {
    const mockConvId = conversationId.startsWith("mock") ? conversationId : "mock-conv1"
    callback(MOCK_MESSAGES[mockConvId] || MOCK_MESSAGES["mock-conv1"])
  }, 500)

  // Return an unsubscribe function
  return () => {
    // In a real app, this would unsubscribe from the listener
  }
}

// Mock bookings
const MOCK_BOOKINGS = [
  {
    id: "mock-booking1",
    hostId: "mock-user-123",
    guestId: "user456",
    host: {
      uid: "mock-user-123",
      displayName: "Demo User",
      photoURL: "/placeholder.svg?height=40&width=40",
    },
    guest: {
      uid: "user456",
      displayName: "Sarah Johnson",
      photoURL: "/placeholder.svg?height=40&width=40",
    },
    skill: "Spanish",
    dateTime: new Date(Date.now() + 86400000 * 2), // 2 days from now
    duration: 60,
    notes: "Beginner level Spanish conversation practice",
    status: "confirmed",
    createdAt: new Date(Date.now() - 86400000), // 1 day ago
  },
  {
    id: "mock-booking2",
    hostId: "user789",
    guestId: "mock-user-123",
    host: {
      uid: "user789",
      displayName: "Michael Chen",
      photoURL: "/placeholder.svg?height=40&width=40",
    },
    guest: {
      uid: "mock-user-123",
      displayName: "Demo User",
      photoURL: "/placeholder.svg?height=40&width=40",
    },
    skill: "UI Design",
    dateTime: new Date(Date.now() + 86400000 * 5), // 5 days from now
    duration: 90,
    notes: "Introduction to Figma and design principles",
    status: "pending",
    createdAt: new Date(Date.now() - 86400000 / 2), // 12 hours ago
  },
]

// Bookings
export async function createBooking(bookingData: Omit<Booking, "id">): Promise<void> {
  if (isOffline()) {
    console.log("Offline mode: Booking will be created when back online", bookingData)
    return
  }

  // In a real app, this would add a booking to the database
  console.log("Creating booking", bookingData)
}

export async function getUserBookings(userId: string): Promise<Booking[]> {
  return handleFirestoreOperation(
    async () => {
      // In a real app, this would query the database for actual bookings
      return MOCK_BOOKINGS
    },
    [],
    "Error fetching bookings",
    MOCK_BOOKINGS, // Provide mock data for offline mode
  )
}

// Mock notifications
const MOCK_NOTIFICATIONS = [
  {
    id: "mock-notif1",
    userId: "mock-user-123",
    message: "Sarah Johnson accepted your booking request for Spanish lessons",
    read: false,
    type: "booking_accepted",
    relatedId: "mock-booking1",
    createdAt: new Date(Date.now() - 3600000), // 1 hour ago
  },
  {
    id: "mock-notif2",
    userId: "mock-user-123",
    message: "You have a new message from Michael Chen",
    read: false,
    type: "new_message",
    relatedId: "mock-conv2",
    createdAt: new Date(Date.now() - 86400000 / 2), // 12 hours ago
  },
  {
    id: "mock-notif3",
    userId: "mock-user-123",
    message: "New skill match found: Photography with Alex Morgan",
    read: true,
    type: "new_match",
    relatedId: "user5",
    createdAt: new Date(Date.now() - 86400000), // 1 day ago
  },
]

// Notifications
export async function getNotifications(userId: string): Promise<Notification[]> {
  return handleFirestoreOperation(
    async () => {
      // In a real app, this would query the database for actual notifications
      return MOCK_NOTIFICATIONS
    },
    [],
    "Error fetching notifications",
    MOCK_NOTIFICATIONS, // Provide mock data for offline mode
  )
}

export async function markNotificationAsRead(notificationId: string): Promise<void> {
  if (isOffline()) {
    console.log("Offline mode: Notification will be marked as read when back online", notificationId)
    return
  }

  // In a real app, this would update the notification in the database
  console.log("Marking notification as read", notificationId)
}

