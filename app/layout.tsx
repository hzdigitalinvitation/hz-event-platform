import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import SupportChat from '@/components/support-chat'
import './globals.css'

export const metadata: Metadata = {
  title: 'HZ DIGITAL — Event management and guest check-in',
  description: 'Create client events, publish invitations, collect RSVPs, issue QR tickets, and check guests in securely with HZ Events.',
  generator: 'v0.app',
  icons: {
    icon: [{ url: '/hz-logo.png', type: 'image/png' }],
    apple: [{ url: '/hz-logo.png', type: 'image/png' }],
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: 'white' },
    { media: '(prefers-color-scheme: dark)', color: 'black' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
        <SupportChat />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
