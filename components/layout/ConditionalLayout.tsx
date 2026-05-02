'use client'

import { usePathname } from 'next/navigation'
import Navbar from './Navbar'
import Footer from './Footer'
import WhatsAppBtn from './FloatingWhatsAppButton'
import BottomNav from './BottomNav'
import LanguageSwitcher from './LanguageSwitcher'

export default function ConditionalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isAdmin = pathname?.startsWith('/admin')

  if (isAdmin) return <>{children}</>

  return (
    <>
      <Navbar />
      <div id="main-content">{children}</div>
      <Footer />
      <WhatsAppBtn />
      <BottomNav />
      <div className="lang-switcher-float">
        <LanguageSwitcher />
      </div>
    </>
  )
}
