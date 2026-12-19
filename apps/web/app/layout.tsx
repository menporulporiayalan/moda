import type { CSSProperties, ReactNode } from 'react'
import { colors } from '@moda/design'
import './style.css'

export const metadata = {
  title: 'móda · Personal wardrobe',
  description: 'Collect your dresses and plan a look for each event in your day.',
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  const theme = Object.fromEntries(
    Object.entries(colors).map(([key, color]) => ['--' + key, color])
  ) as CSSProperties
  return <html lang="en"><body style={theme}>{children}</body></html>
}
