export type EventStatus = 'Published' | 'Draft' | 'Completed' | 'Archived'

export type EventItem = {
  id: string
  title: string
  type: string
  date: string
  time: string
  venue: string
  registered: number
  capacity: number
  status: EventStatus
  color: string
  initials: string
}

export type GuestRecord = {
  name: string
  email: string
  phone: string
  event: string
  rsvp: 'Confirmed' | 'Pending' | 'Declined'
  date: string
  checked: boolean
  initials: string
  color: string
}

const eventRecords: EventItem[] = [
  { id: 'EV-2408', title: 'The 18th Birthday of Sofia', type: 'Debut', date: 'Dec 06, 2026', time: '6:00 PM', venue: 'The Glass Garden, Pasig', registered: 142, capacity: 180, status: 'Published', color: 'rose', initials: 'SB' },
  { id: 'EV-2407', title: 'HZ Digital Partner Summit', type: 'Conference', date: 'Dec 12, 2026', time: '9:00 AM', venue: 'Grand Hyatt Manila', registered: 286, capacity: 350, status: 'Published', color: 'blue', initials: 'HZ' },
  { id: 'EV-2406', title: 'Ava’s First Blessing', type: 'Christening', date: 'Dec 20, 2026', time: '10:30 AM', venue: 'San Antonio de Padua, Makati', registered: 68, capacity: 100, status: 'Published', color: 'mint', initials: 'AB' },
  { id: 'EV-2405', title: 'Q3 Leadership Forum', type: 'Seminar', date: 'Dec 22, 2026', time: '1:00 PM', venue: 'BGC Arts Center, Taguig', registered: 94, capacity: 140, status: 'Draft', color: 'amber', initials: 'Q3' },
  { id: 'EV-2404', title: 'Mika & Paolo — The Wedding', type: 'Wedding', date: 'Nov 08, 2026', time: '4:30 PM', venue: 'Antonio’s, Tagaytay', registered: 120, capacity: 120, status: 'Completed', color: 'gold', initials: 'MP' },
]

const guestRecords: GuestRecord[] = [
  { name: 'Isabella Cruz', email: 'isabella.cruz@email.com', phone: '+63 917 820 4182', event: 'Sofia’s 18th Birthday', rsvp: 'Confirmed', date: 'Nov 27, 2026', checked: true, initials: 'IC', color: 'peach' },
  { name: 'Miguel Santos', email: 'miguel.santos@email.com', phone: '+63 917 552 0931', event: 'HZ Digital Partner Summit', rsvp: 'Confirmed', date: 'Nov 26, 2026', checked: false, initials: 'MS', color: 'blue' },
  { name: 'Andrea Reyes', email: 'andrea.reyes@email.com', phone: '+63 905 110 7843', event: 'Ava’s First Blessing', rsvp: 'Pending', date: 'Nov 25, 2026', checked: false, initials: 'AR', color: 'lilac' },
  { name: 'Gabriel Lim', email: 'gabriel.lim@email.com', phone: '+63 917 337 2001', event: 'Sofia’s 18th Birthday', rsvp: 'Confirmed', date: 'Nov 24, 2026', checked: true, initials: 'GL', color: 'mint' },
  { name: 'Camille Dela Cruz', email: 'camille.dc@email.com', phone: '+63 917 180 4610', event: 'HZ Digital Partner Summit', rsvp: 'Declined', date: 'Nov 23, 2026', checked: false, initials: 'CD', color: 'rose' },
]

const attendanceRecords = [
  { day: 'Nov 01', registrations: 40, checkedIn: 22 }, { day: 'Nov 04', registrations: 56, checkedIn: 32 },
  { day: 'Nov 07', registrations: 48, checkedIn: 28 }, { day: 'Nov 10', registrations: 77, checkedIn: 42 },
  { day: 'Nov 13', registrations: 68, checkedIn: 39 }, { day: 'Nov 16', registrations: 92, checkedIn: 54 },
  { day: 'Nov 19', registrations: 83, checkedIn: 47 }, { day: 'Nov 22', registrations: 112, checkedIn: 67 },
  { day: 'Nov 25', registrations: 98, checkedIn: 58 }, { day: 'Nov 28', registrations: 132, checkedIn: 80 },
]

export function listEvents() {
  return eventRecords.map((event) => ({ ...event }))
}

export function listGuests() {
  return guestRecords.map((guest) => ({ ...guest }))
}

export function getAttendanceData() {
  return attendanceRecords.map((record) => ({ ...record }))
}
