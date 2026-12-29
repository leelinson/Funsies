import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/mona-sans/wdth.css'
import '../src/ui/app.css'

export const metadata: Metadata = {
  title: 'Pathway',
  description: 'Plan your degree, compare sections and build a timetable in one place.',
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1 }

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>
}
