"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { CalendarIcon, Clock, Plus } from "lucide-react"
import { format } from "date-fns"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { useAuth } from "@/lib/auth-context"
import { getUserBookings, createBooking, getUserProfile } from "@/lib/firebase/firestore"
import type { Booking, UserProfile } from "@/lib/types"
import { AppLayout } from "@/components/app-layout"

export default function BookingsPage() {
  const router = useRouter()
  const { toast } = useToast()
  const { user, loading } = useAuth()
  const [bookings, setBookings] = useState<Booking[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [openDialog, setOpenDialog] = useState(false)
  const [date, setDate] = useState<Date>()
  const [time, setTime] = useState<string>("")
  const [duration, setDuration] = useState<string>("60")
  const [notes, setNotes] = useState<string>("")
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null)
  const [selectedSkill, setSelectedSkill] = useState<string>("")
  const [recentMatches, setRecentMatches] = useState<UserProfile[]>([])
  const [searchQuery, setSearchQuery] = useState("")

  useEffect(() => {
    if (loading) return

    if (!user) {
      toast({
        variant: "destructive",
        title: "Authentication required",
        description: "Please login to access bookings.",
      })
      router.push("/login")
      return
    }

    async function fetchData() {
      try {
        console.log("Fetching bookings for user:", user.uid)
        const bookingsData = await getUserBookings(user.uid)
        console.log("Bookings data received:", bookingsData)
        setBookings(bookingsData)

        // Fetch recent matches for booking dialog
        // In a real app, this would come from your matches data
        const sampleMatches = [
          {
            uid: "user1",
            displayName: "Sarah Johnson",
            photoURL: "/placeholder.svg?height=40&width=40",
            location: "New York, NY",
            skillsOffered: ["Spanish", "Photography", "Cooking"],
            skillsWanted: ["Web Development", "JavaScript"],
          },
          {
            uid: "user2",
            displayName: "Michael Chen",
            photoURL: "/placeholder.svg?height=40&width=40",
            location: "Seattle, WA",
            skillsOffered: ["UI Design", "Figma", "Illustration"],
            skillsWanted: ["React", "JavaScript"],
          },
        ]
        setRecentMatches(sampleMatches)
      } catch (error) {
        console.error("Error fetching bookings:", error)
        toast({
          variant: "destructive",
          title: "Error loading bookings",
          description: "Failed to load your bookings. Please try again later.",
        })
      } finally {
        setIsLoading(false)
      }
    }

    fetchData()
  }, [user, loading, router, toast])

  const handleCreateBooking = async () => {
    if (!user || !date || !time || !selectedUser || !selectedSkill) {
      toast({
        variant: "destructive",
        title: "Missing information",
        description: "Please fill in all required fields.",
      })
      return
    }

    // Combine date and time
    const [hours, minutes] = time.split(":").map(Number)
    const bookingDateTime = new Date(date)
    bookingDateTime.setHours(hours, minutes)

    try {
      console.log("Creating booking with data:", {
        hostId: user.uid,
        guestId: selectedUser.uid,
        skill: selectedSkill,
        dateTime: bookingDateTime,
        duration: Number.parseInt(duration),
        notes: notes,
        status: "pending",
      })

      const newBooking = await createBooking({
        hostId: user.uid,
        guestId: selectedUser.uid,
        skill: selectedSkill,
        dateTime: bookingDateTime,
        duration: Number.parseInt(duration),
        notes: notes,
        status: "pending",
        createdAt: new Date(),
      })

      console.log("Booking created successfully:", newBooking)

      // Create a complete booking object with all required fields
      const completeBooking = {
        id: newBooking.id,
        hostId: user.uid,
        guestId: selectedUser.uid,
        skill: selectedSkill,
        dateTime: bookingDateTime,
        duration: Number.parseInt(duration),
        notes: notes,
        status: "pending",
        createdAt: new Date(),
        // Add host and guest objects to match the expected Booking type
        host: {
          uid: user.uid,
          displayName: user.displayName || "Current User",
          photoURL: user.photoURL || "/placeholder.svg?height=40&width=40",
        },
        guest: selectedUser,
      }

      // Add the new booking to the state immediately
      setBookings((prevBookings) => [...prevBookings, completeBooking])
      console.log("Updated bookings state with new booking:", completeBooking)

      toast({
        title: "Booking created!",
        description: `You've scheduled a session with ${selectedUser.displayName}.`,
      })

      // Reset form
      setOpenDialog(false)
      setDate(undefined)
      setTime("")
      setDuration("60")
      setNotes("")
      setSelectedUser(null)
      setSelectedSkill("")
    } catch (error) {
      console.error("Error creating booking:", error)
      toast({
        variant: "destructive",
        title: "Failed to create booking",
        description: "Please try again later.",
      })
    }
  }

  const handleUserSelect = async (userId: string) => {
    try {
      const profile = await getUserProfile(userId)
      setSelectedUser(profile)
      setSelectedSkill("")
    } catch (error) {
      console.error("Error fetching user profile:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load user profile.",
      })
    }
  }

  const handleSearch = (query: string) => {
    setSearchQuery(query)
    // Implement booking search functionality here
  }

  if (isLoading) {
    return (
      <AppLayout showSearch={true} searchPlaceholder="Search bookings...">
        <div className="flex h-screen items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-muted-foreground">Loading your bookings...</p>
          </div>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout showSearch={true} searchPlaceholder="Search bookings..." onSearch={handleSearch}>
      <div className="space-y-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Bookings
          </h1>
          <Dialog open={openDialog} onOpenChange={setOpenDialog}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                New Booking
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Schedule a Skill Exchange Session</DialogTitle>
                <DialogDescription>Book a time to learn from or teach another user.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <label className="text-sm font-medium">Select User</label>
                  <Select onValueChange={handleUserSelect}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a user" />
                    </SelectTrigger>
                    <SelectContent>
                      {recentMatches.map((match) => (
                        <SelectItem key={match.uid} value={match.uid}>
                          {match.displayName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {selectedUser && (
                  <div className="grid gap-2">
                    <label className="text-sm font-medium">Select Skill</label>
                    <Select value={selectedSkill} onValueChange={setSelectedSkill}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a skill" />
                      </SelectTrigger>
                      <SelectContent>
                        {selectedUser.skillsOffered.map((skill) => (
                          <SelectItem key={skill} value={skill}>
                            {skill} (They teach)
                          </SelectItem>
                        ))}
                        {selectedUser.skillsWanted.map((skill) => (
                          <SelectItem key={skill} value={skill}>
                            {skill} (You teach)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="grid gap-2">
                  <label className="text-sm font-medium">Date</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={`w-full justify-start text-left font-normal ${!date && "text-muted-foreground"}`}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {date ? format(date, "PPP") : "Select a date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={date}
                        onSelect={setDate}
                        initialFocus
                        disabled={(date) => date < new Date()}
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="grid gap-2">
                  <label className="text-sm font-medium">Time</label>
                  <Select value={time} onValueChange={setTime}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a time" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 24 }).map((_, hour) =>
                        [0, 30].map((minute) => {
                          const timeString = `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`
                          return (
                            <SelectItem key={timeString} value={timeString}>
                              {timeString}
                            </SelectItem>
                          )
                        }),
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-2">
                  <label className="text-sm font-medium">Duration (minutes)</label>
                  <Select value={duration} onValueChange={setDuration}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select duration" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="30">30 minutes</SelectItem>
                      <SelectItem value="60">60 minutes</SelectItem>
                      <SelectItem value="90">90 minutes</SelectItem>
                      <SelectItem value="120">120 minutes</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-2">
                  <label className="text-sm font-medium">Notes</label>
                  <Textarea
                    placeholder="Add any additional information..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpenDialog(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateBooking}>Create Booking</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Tabs defaultValue="upcoming">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="past">Past</TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming" className="mt-6">
            {bookings.filter((b) => b.status === "confirmed" && new Date(b.dateTime) > new Date()).length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {bookings
                  .filter((b) => b.status === "confirmed" && new Date(b.dateTime) > new Date())
                  .map((booking) => (
                    <BookingCard key={booking.id} booking={booking} />
                  ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-muted-foreground">No upcoming bookings</p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="pending" className="mt-6">
            {bookings.filter((b) => b.status === "pending").length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {bookings
                  .filter((b) => b.status === "pending")
                  .map((booking) => (
                    <BookingCard key={booking.id} booking={booking} />
                  ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-muted-foreground">No pending bookings</p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="past" className="mt-6">
            {bookings.filter((b) => b.status === "confirmed" && new Date(b.dateTime) <= new Date()).length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {bookings
                  .filter((b) => b.status === "confirmed" && new Date(b.dateTime) <= new Date())
                  .map((booking) => (
                    <BookingCard key={booking.id} booking={booking} />
                  ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-muted-foreground">No past bookings</p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  )
}

function BookingCard({ booking }: { booking: Booking }) {
  const { user } = useAuth()
  const isHost = user?.uid === booking.hostId
  const otherUser = isHost ? booking.guest : booking.host

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-2">
            <Avatar>
              <AvatarImage
                src={otherUser?.photoURL || "/placeholder.svg?height=40&width=40"}
                alt={otherUser?.displayName || ""}
              />
              <AvatarFallback>{otherUser?.displayName?.charAt(0) || "?"}</AvatarFallback>
            </Avatar>
            <div>
              <CardTitle className="text-base">{otherUser?.displayName}</CardTitle>
              <CardDescription>{booking.skill}</CardDescription>
            </div>
          </div>
          <Badge
            variant={
              booking.status === "confirmed" ? "default" : booking.status === "pending" ? "outline" : "secondary"
            }
          >
            {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 pb-2">
        <div className="flex items-center gap-2">
          <CalendarIcon className="h-4 w-4 text-muted-foreground" />
          <span>{format(new Date(booking.dateTime), "PPP")}</span>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-muted-foreground" />
          <span>
            {format(new Date(booking.dateTime), "p")} -
            {format(new Date(new Date(booking.dateTime).getTime() + booking.duration * 60000), "p")}
            {` (${booking.duration} minutes)`}
          </span>
        </div>
        {booking.notes && (
          <div className="pt-2 border-t">
            <p className="text-sm text-muted-foreground">{booking.notes}</p>
          </div>
        )}
      </CardContent>
      <CardFooter>
        <div className="flex gap-2 w-full">
          {booking.status === "pending" && !isHost && (
            <>
              <Button variant="outline" className="w-1/2">
                Decline
              </Button>
              <Button className="w-1/2">Accept</Button>
            </>
          )}
          {booking.status === "pending" && isHost && (
            <Button variant="outline" className="w-full">
              Cancel Request
            </Button>
          )}
          {booking.status === "confirmed" && (
            <>
              <Button variant="outline" className="w-1/2">
                Reschedule
              </Button>
              <Button className="w-1/2">Join Session</Button>
            </>
          )}
        </div>
      </CardFooter>
    </Card>
  )
}

