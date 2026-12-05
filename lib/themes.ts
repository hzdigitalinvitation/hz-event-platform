export type ThemeKey = 'debut' | 'birthday' | 'wedding' | 'christening' | 'professional' | 'other' | 'kiddie' | 'boho' | 'cartoon'

export type Theme = {
  key: ThemeKey
  label: string
  eyebrow: string | null          // null = use the event type name
  inviteLine: string              // {celebrant} is replaced with the celebrant name
  inviteLineNoName?: string       // used when no celebrant name was entered
  artUrl: string
  fontPair: { heading: string; body: string }
  defaultAccent: string
  accentPalette: string[]
  bg: string
  ink: string
  muted: string
  aboutTitle: string
  aboutBody: string
}

const SERIF = "Georgia, 'Times New Roman', serif"
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif"

export const THEMES: Record<ThemeKey, Theme> = {
  debut: {
    key: 'debut', label: 'Debut', eyebrow: 'An Evening of Debut',
    inviteLine: 'Join us as we celebrate {celebrant}’s debut.',
    inviteLineNoName: 'Join us as we celebrate a very special debut.',
    artUrl: '/themes/debut.svg',
    fontPair: { heading: "'Palatino Linotype', 'Book Antiqua', Palatino, serif", body: SANS },
    defaultAccent: '#9a4a5f', accentPalette: ['#9a4a5f', '#7b4f9d', '#a24b3c', '#8a3b6b', '#b04570'],
    bg: '#fbf1f1', ink: '#2b2118', muted: '#5d5042',
    aboutTitle: 'A moment to treasure.', aboutBody: 'An elegant evening with the people who matter most.',
  },
  birthday: {
    key: 'birthday', label: 'Birthday', eyebrow: 'A Night to Remember',
    inviteLine: 'We would love to have you join us for this special occasion.',
    artUrl: '/themes/birthday.svg',
    fontPair: { heading: "'Trebuchet MS', 'Avenir Next', Verdana, sans-serif", body: SANS },
    defaultAccent: '#b5400a', accentPalette: ['#b5400a', '#a8325e', '#1f6f8b', '#6b4fa0', '#2f7a3e'],
    bg: '#fff6ea', ink: '#2b2118', muted: '#5d5042',
    aboutTitle: 'A moment worth celebrating.', aboutBody: 'Join us for a memorable gathering with friends, family, and community.',
  },
  wedding: {
    key: 'wedding', label: 'Wedding', eyebrow: 'Together with their families',
    inviteLine: 'request the pleasure of your company.',
    artUrl: '/themes/wedding.svg',
    fontPair: { heading: "Garamond, 'Times New Roman', serif", body: SERIF },
    defaultAccent: '#5f6b3a', accentPalette: ['#5f6b3a', '#8a6a2f', '#7a4e5a', '#3f5f6e', '#4a4a4a'],
    bg: '#faf7f0', ink: '#2b2118', muted: '#5d5042',
    aboutTitle: 'A day of love and joy.', aboutBody: 'Celebrate the start of a new chapter with the people they love.',
  },
  christening: {
    key: 'christening', label: 'Christening', eyebrow: 'A Blessed Day',
    inviteLine: 'Join us as we welcome and celebrate this new blessing.',
    artUrl: '/themes/christening.svg',
    fontPair: { heading: SERIF, body: SANS },
    defaultAccent: '#3d6a8f', accentPalette: ['#3d6a8f', '#5a6fa8', '#6a5a8a', '#2f7a74', '#8a6a2f'],
    bg: '#f3f7fb', ink: '#2b2118', muted: '#5d5042',
    aboutTitle: 'A day of blessings.', aboutBody: 'Gather with family and friends to give thanks and celebrate.',
  },
  professional: {
    key: 'professional', label: 'Professional', eyebrow: null,
    inviteLine: 'You’re invited to attend.',
    artUrl: '/themes/professional.svg',
    fontPair: { heading: SANS, body: SANS },
    defaultAccent: '#1f3a5f', accentPalette: ['#1f3a5f', '#0f6b6b', '#7a2e3a', '#4a4a6a', '#1f1f1f'],
    bg: '#f5f7fa', ink: '#18233b', muted: '#4a5568',
    aboutTitle: 'Event details.', aboutBody: 'Join industry peers for an engaging program and meaningful connections.',
  },
  other: {
    key: 'other', label: 'Other', eyebrow: 'You’re Invited',
    inviteLine: 'We would love to have you join us.',
    artUrl: '/themes/other.svg',
    fontPair: { heading: SERIF, body: SANS },
    defaultAccent: '#8a6a2f', accentPalette: ['#8a6a2f', '#9a4a5f', '#3d6a8f', '#5f6b3a', '#6b4fa0'],
    bg: '#faf6ef', ink: '#2b2118', muted: '#5d5042',
    aboutTitle: 'A little about the day.', aboutBody: 'Join us for a memorable gathering with friends, family, and community.',
  },
  kiddie: {
    key: 'kiddie', label: 'Kiddie', eyebrow: 'Let’s Celebrate!',
    inviteLine: 'We would love to have you join the fun.',
    artUrl: '/themes/birthday.svg',
    fontPair: { heading: "'Trebuchet MS', 'Avenir Next', Verdana, sans-serif", body: SANS },
    defaultAccent: '#b5400a', accentPalette: ['#b5400a', '#a8325e', '#1f6f8b', '#6b4fa0', '#2f7a3e'],
    bg: '#fff8e1', ink: '#2b2118', muted: '#5d5042',
    aboutTitle: 'Time to party!', aboutBody: 'Games, cake and lots of fun with family and friends.',
  },
  boho: {
    key: 'boho', label: 'Boho', eyebrow: 'You’re Invited',
    inviteLine: 'We would love to have you join us.',
    artUrl: '/themes/wedding.svg',
    fontPair: { heading: "Georgia, 'Times New Roman', serif", body: "'Gill Sans', 'Trebuchet MS', Arial, sans-serif" },
    defaultAccent: '#9a4a2a', accentPalette: ['#9a4a2a', '#7a5a2f', '#6b5a3a', '#8a4a5a', '#4f6a4a'],
    bg: '#f6ece1', ink: '#2b2118', muted: '#5d5042',
    aboutTitle: 'Gather with us.', aboutBody: 'A relaxed celebration with the people we love.',
  },
  cartoon: {
    key: 'cartoon', label: 'Cartoon', eyebrow: 'Join the Party!',
    inviteLine: 'We would love to have you join us.',
    artUrl: '/themes/other.svg',
    fontPair: { heading: "'Comic Sans MS', 'Chalkboard SE', 'Marker Felt', sans-serif", body: SANS },
    defaultAccent: '#1f6fb2', accentPalette: ['#1f6fb2', '#b5400a', '#7b3fa0', '#1f7a4a', '#a8325e'],
    bg: '#eaf6ff', ink: '#2b2118', muted: '#5d5042',
    aboutTitle: 'Big fun ahead!', aboutBody: 'Come along for a day full of colour and good company.',
  },
}

export const STYLE_OPTIONS: { value: string; label: string }[] = [
  { value: 'auto', label: 'Automatic (matches event type)' },
  { value: 'kiddie', label: 'Kiddie' },
  { value: 'boho', label: 'Boho' },
  { value: 'cartoon', label: 'Cartoon' },
]

export function themeForType(eventType: string, style?: string | null): Theme {
  if (style && style !== 'auto' && style in THEMES) return THEMES[style as ThemeKey]
  const t = (eventType || '').toLowerCase()
  if (/debut/.test(t)) return THEMES.debut
  if (/birthday/.test(t)) return THEMES.birthday
  if (/wedding/.test(t)) return THEMES.wedding
  if (/christening|baptism/.test(t)) return THEMES.christening
  if (/corporate|seminar|conference|summit/.test(t)) return THEMES.professional
  return THEMES.other
}

/* ---------- colour helpers ---------- */
export function normalizeHex(value: string): string | null {
  const v = value.trim().replace(/^#?/, '#')
  if (/^#[0-9a-fA-F]{3}$/.test(v)) return ('#' + v.slice(1).split('').map((c) => c + c).join('')).toLowerCase()
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toLowerCase()
  return null
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: string, b: string) {
  const la = luminance(a), lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

function darken(hex: string, amount: number) {
  const c = [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - amount)))
  return '#' + c.map((n) => n.toString(16).padStart(2, '0')).join('')
}

/** Accent is used as text and as a button background (white text), so it must hit 4.5:1
 *  against white AND against the page background. Darkens a failing colour until it does. */
export function ensureAccessible(input: string, backgrounds: string[] = ['#ffffff'], min = 4.5) {
  const start = normalizeHex(input) ?? '#1f3a5f'
  const targets = Array.from(new Set(['#ffffff', ...backgrounds]))
  const passes = (h: string) => targets.every((bg) => contrastRatio(h, bg) >= min)
  let hex = start
  for (let step = 1; step <= 60 && !passes(hex); step++) hex = darken(start, step * 0.02)
  return { hex, adjusted: hex !== start }
}
