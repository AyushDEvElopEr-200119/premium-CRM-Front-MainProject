import { useState } from 'react'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

/** Today's date label and a time-of-day greeting, read once per mount (not every render). */
export function useToday() {
  const [today] = useState(() => ({
    label: new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
    greeting: greeting(),
  }))
  return today
}
