"use client"

import type React from "react"

import { useEffect, useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { Send, Paperclip, Smile, Image, X } from "lucide-react"
import { format } from "date-fns"

import { useToast } from "@/components/ui/use-toast"
import { useAuth } from "@/lib/auth-context"
import { getConversations, sendMessage, subscribeToMessages } from "@/lib/firebase/firestore"
import type { Conversation, Message as MessageType } from "@/lib/types"
import { AppLayout } from "@/components/app-layout"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export default function MessagesPage() {
  const router = useRouter()
  const { toast } = useToast()
  const { user } = useAuth()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null)
  const [messages, setMessages] = useState<MessageType[]>([])
  const [newMessage, setNewMessage] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [isOnline, setIsOnline] = useState(true)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [showAttachmentOptions, setShowAttachmentOptions] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messageInputRef = useRef<HTMLTextAreaElement>(null)
  const emojiPickerRef = useRef<HTMLDivElement>(null)
  const attachmentOptionsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Check online status
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)

    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
    }
  }, [])

  useEffect(() => {
    if (!user) return

    async function fetchConversations() {
      try {
        const conversationsData = await getConversations(user.uid)
        setConversations(conversationsData)
        if (conversationsData.length > 0) {
          setActiveConversation(conversationsData[0])
        }
      } catch (error) {
        console.error("Error fetching conversations:", error)
        toast({
          title: "Error loading conversations",
          description: "Failed to load your conversations. Please try again later.",
          variant: "destructive",
        })
      } finally {
        setIsLoading(false)
      }
    }

    fetchConversations()
  }, [user, toast])

  useEffect(() => {
    if (!activeConversation || !user) return

    const unsubscribe = subscribeToMessages(activeConversation.id, (newMessages) => {
      setMessages(newMessages)
      scrollToBottom()
    })

    return () => unsubscribe()
  }, [activeConversation, user])

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // Handle clicks outside emoji picker and attachment options
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        emojiPickerRef.current &&
        !emojiPickerRef.current.contains(event.target as Node) &&
        event.target !== document.getElementById("emoji-button")
      ) {
        setShowEmojiPicker(false)
      }

      if (
        attachmentOptionsRef.current &&
        !attachmentOptionsRef.current.contains(event.target as Node) &&
        event.target !== document.getElementById("attachment-button")
      ) {
        setShowAttachmentOptions(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!newMessage.trim() || !activeConversation || !user) return

    if (!isOnline) {
      toast({
        title: "You're offline",
        description: "Your message will be sent when you're back online.",
      })
    }

    try {
      setIsSending(true)

      // Optimistically add the message to the UI
      const tempMessage: MessageType = {
        id: `temp-${Date.now()}`,
        senderId: user.uid,
        text: newMessage,
        timestamp: new Date(),
      }

      setMessages((prev) => [...prev, tempMessage])
      setNewMessage("")

      // Focus the input after sending
      messageInputRef.current?.focus()

      // Actually send the message
      await sendMessage(activeConversation.id, {
        senderId: user.uid,
        text: newMessage,
        timestamp: new Date(),
      })

      // Update the last message in the conversation list
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === activeConversation.id
            ? {
                ...conv,
                lastMessage: {
                  senderId: user.uid,
                  text: newMessage,
                  timestamp: new Date(),
                },
                updatedAt: new Date(),
              }
            : conv,
        ),
      )
    } catch (error) {
      console.error("Error sending message:", error)
      toast({
        title: "Failed to send message",
        description: "Please try again later.",
        variant: "destructive",
      })

      // Remove the optimistically added message
      setMessages((prev) => prev.filter((msg) => msg.id !== `temp-${Date.now()}`))
    } finally {
      setIsSending(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage(e as unknown as React.FormEvent)
    }
  }

  const handleEmojiClick = (emoji: string) => {
    setNewMessage((prev) => prev + emoji)
    setShowEmojiPicker(false)
    messageInputRef.current?.focus()
  }

  const handleAttachmentClick = (type: string) => {
    // This would normally open a file picker
    toast({
      title: `${type} attachment`,
      description: `You selected to attach a ${type.toLowerCase()}.`,
    })
    setShowAttachmentOptions(false)
  }

  const handleSearch = (query: string) => {
    setSearchQuery(query)
  }

  const filteredConversations = conversations.filter((conversation) =>
    conversation.otherUser.displayName.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  const formatTime = (date: Date) => {
    return format(new Date(date), "h:mm a")
  }

  const formatDate = (date: Date) => {
    const today = new Date()
    const messageDate = new Date(date)

    if (
      messageDate.getDate() === today.getDate() &&
      messageDate.getMonth() === today.getMonth() &&
      messageDate.getFullYear() === today.getFullYear()
    ) {
      return "Today"
    }

    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)

    if (
      messageDate.getDate() === yesterday.getDate() &&
      messageDate.getMonth() === yesterday.getMonth() &&
      messageDate.getFullYear() === yesterday.getFullYear()
    ) {
      return "Yesterday"
    }

    return format(messageDate, "EEEE, MMMM d")
  }

  // Group messages by date
  const groupedMessages = messages.reduce((groups: Record<string, MessageType[]>, message) => {
    const date = formatDate(message.timestamp)

    if (!groups[date]) {
      groups[date] = []
    }

    groups[date].push(message)

    return groups
  }, {})

  return (
    <AppLayout showSearch={true} searchPlaceholder="Search conversations..." onSearch={handleSearch}>
      <div className="flex h-[calc(100vh-8rem)] overflow-hidden rounded-lg border bg-card shadow">
        {/* Contacts sidebar */}
        <div className="w-full max-w-xs border-r">
          <div className="flex h-full flex-col">
            <div className="p-4 border-b">
              <h2 className="text-lg font-semibold">Conversations</h2>
            </div>

            {!isOnline && (
              <div className="p-2 bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-800">
                <p className="text-xs text-amber-800 dark:text-amber-200 flex items-center">
                  <span className="inline-block h-2 w-2 rounded-full bg-amber-500 mr-2"></span>
                  Offline mode
                </p>
              </div>
            )}

            <div className="flex-1 overflow-y-auto">
              {isLoading ? (
                <div className="p-4 space-y-3">
                  {Array(5)
                    .fill(0)
                    .map((_, i) => (
                      <div key={i} className="flex items-center gap-3 animate-pulse">
                        <div className="h-10 w-10 rounded-full bg-muted"></div>
                        <div className="space-y-2 flex-1">
                          <div className="h-4 w-24 bg-muted rounded"></div>
                          <div className="h-3 w-32 bg-muted rounded"></div>
                        </div>
                      </div>
                    ))}
                </div>
              ) : filteredConversations.length > 0 ? (
                <div className="divide-y">
                  {filteredConversations.map((conversation) => (
                    <button
                      key={conversation.id}
                      className={`w-full flex items-center gap-3 p-3 text-left hover:bg-muted transition-colors ${
                        activeConversation?.id === conversation.id ? "bg-muted" : ""
                      }`}
                      onClick={() => setActiveConversation(conversation)}
                    >
                      <Avatar>
                        <AvatarImage src={conversation.otherUser.photoURL || "/placeholder.svg?height=40&width=40"} />
                        <AvatarFallback className="bg-gradient-to-r from-primary to-accent text-primary-foreground">
                          {conversation.otherUser.displayName.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-baseline">
                          <p className="font-medium truncate">{conversation.otherUser.displayName}</p>
                          {conversation.lastMessage && (
                            <span className="text-xs text-muted-foreground">
                              {formatTime(conversation.lastMessage.timestamp)}
                            </span>
                          )}
                        </div>
                        {conversation.lastMessage && (
                          <p className="text-sm text-muted-foreground truncate">
                            {conversation.lastMessage.senderId === user?.uid ? "You: " : ""}
                            {conversation.lastMessage.text}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full p-4 text-center">
                  <p className="text-muted-foreground mb-2">No conversations found</p>
                  <p className="text-xs text-muted-foreground">
                    Start a new conversation from the Explore or Matches page
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Chat area */}
        <div className="flex-1 flex flex-col">
          {activeConversation ? (
            <>
              <div className="p-4 border-b flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar>
                    <AvatarImage src={activeConversation.otherUser.photoURL || "/placeholder.svg?height=40&width=40"} />
                    <AvatarFallback className="bg-gradient-to-r from-primary to-accent text-primary-foreground">
                      {activeConversation.otherUser.displayName.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h2 className="font-semibold">{activeConversation.otherUser.displayName}</h2>
                    <p className="text-xs text-muted-foreground">{activeConversation.otherUser.location}</p>
                  </div>
                </div>
                <Badge variant={isOnline ? "default" : "outline"} className={isOnline ? "bg-green-500" : ""}>
                  {isOnline ? "Online" : "Offline"}
                </Badge>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-6">
                {Object.entries(groupedMessages).map(([date, dateMessages]) => (
                  <div key={date} className="space-y-4">
                    <div className="relative flex items-center justify-center">
                      <div className="absolute inset-0 border-t border-border"></div>
                      <div className="relative bg-card px-2 text-xs text-muted-foreground">{date}</div>
                    </div>

                    {dateMessages.map((message) => (
                      <div
                        key={message.id}
                        className={`flex ${message.senderId === user?.uid ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-lg px-4 py-2 ${
                            message.senderId === user?.uid
                              ? "bg-gradient-to-r from-primary to-accent text-primary-foreground"
                              : "bg-muted"
                          }`}
                        >
                          <p className="text-sm">{message.text}</p>
                          <p className="text-xs text-right mt-1 opacity-70">{formatTime(message.timestamp)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
                <div ref={messagesEndRef} />

                {messages.length === 0 && (
                  <div className="flex flex-col items-center justify-center h-full text-center p-4">
                    <div className="text-4xl mb-2">👋</div>
                    <h3 className="text-lg font-medium mb-1">Start a conversation</h3>
                    <p className="text-sm text-muted-foreground">
                      Send a message to {activeConversation.otherUser.displayName}
                    </p>
                  </div>
                )}
              </div>

              <form onSubmit={handleSendMessage} className="border-t p-4 flex items-end gap-2">
                <div className="relative">
                  <Button
                    type="button"
                    id="attachment-button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9"
                    onClick={() => setShowAttachmentOptions(!showAttachmentOptions)}
                  >
                    <Paperclip className="h-5 w-5" />
                  </Button>

                  {showAttachmentOptions && (
                    <div
                      ref={attachmentOptionsRef}
                      className="absolute bottom-full left-0 mb-2 p-2 bg-card rounded-lg border shadow-lg z-10 w-48"
                    >
                      <div className="space-y-1">
                        <button
                          type="button"
                          className="w-full flex items-center gap-2 p-2 text-sm rounded-md hover:bg-muted transition-colors text-left"
                          onClick={() => handleAttachmentClick("Photo")}
                        >
                          <Image className="h-4 w-4" />
                          <span>Photo</span>
                        </button>
                        <button
                          type="button"
                          className="w-full flex items-center gap-2 p-2 text-sm rounded-md hover:bg-muted transition-colors text-left"
                          onClick={() => handleAttachmentClick("File")}
                        >
                          <Paperclip className="h-4 w-4" />
                          <span>File</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex-1 relative">
                  <textarea
                    ref={messageInputRef}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-none min-h-[40px] max-h-[120px]"
                    placeholder="Type a message..."
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={handleKeyDown}
                    rows={1}
                  />
                </div>

                <div className="relative">
                  <Button
                    type="button"
                    id="emoji-button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9"
                    onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                  >
                    <Smile className="h-5 w-5" />
                  </Button>

                  {showEmojiPicker && (
                    <div
                      ref={emojiPickerRef}
                      className="absolute bottom-full right-0 mb-2 p-2 bg-card rounded-lg border shadow-lg z-10"
                    >
                      <div className="flex justify-between items-center mb-2 pb-1 border-b">
                        <span className="text-xs font-medium">Emojis</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-5 w-5"
                          onClick={() => setShowEmojiPicker(false)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                      <div className="grid grid-cols-8 gap-1">
                        {[
                          "😀",
                          "😂",
                          "😊",
                          "😍",
                          "🥰",
                          "😎",
                          "😢",
                          "😭",
                          "😡",
                          "🥳",
                          "🤔",
                          "👍",
                          "👎",
                          "❤️",
                          "🔥",
                          "🎉",
                        ].map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            className="flex items-center justify-center h-8 w-8 rounded hover:bg-muted transition-colors"
                            onClick={() => handleEmojiClick(emoji)}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <Button
                  type="submit"
                  size="icon"
                  className="h-9 w-9 bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90"
                  disabled={!newMessage.trim() || isSending}
                >
                  <Send className="h-5 w-5" />
                </Button>
              </form>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-full p-8 text-center">
              <div className="text-5xl mb-4">💬</div>
              <h2 className="text-2xl font-bold mb-2">No conversation selected</h2>
              <p className="text-muted-foreground mb-6">Select a conversation from the sidebar or start a new one</p>
              <Button
                onClick={() => router.push("/explore")}
                className="bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90"
              >
                Find people to message
              </Button>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}

