import Image from 'next/image'

export default function AppLogo({ className, size = 38 }: { className: string; size?: number }) {
  return <Image src="/hz-logo.png" alt="HZ Events" width={size} height={size} className={className} />
}
