'use client'

import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { Eye, LogIn, LayoutDashboard, Radio, Compass } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function GuestModeBanner() {
  const { isGuest, signOut } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  if (!isGuest) return null

  const handleExitGuest = async () => {
    await signOut()
    router.push('/login')
  }

  const handleStartTour = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('start-system-tour'))
    }
  }

  return (
    <div className="sticky top-0 z-50 w-full border-b border-white/10 bg-background/95 backdrop-blur-sm px-4 py-2 text-xs text-foreground">
      <div className="container mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 border border-primary/30 px-2.5 py-0.5 font-medium text-primary">
            <Eye className="h-3.5 w-3.5" />
            Guest Mode
          </span>
          <span className="text-muted-foreground hidden sm:inline">
            Read-only access
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <Link
            href="/dashboard"
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
              pathname?.startsWith('/dashboard')
                ? 'bg-white/10 text-foreground font-medium'
                : 'text-muted-foreground hover:bg-white/5 hover:text-foreground'
            }`}
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            Dashboard
          </Link>
          <Link
            href="/admin/scraping"
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
              pathname?.startsWith('/admin/scraping')
                ? 'bg-white/10 text-foreground font-medium'
                : 'text-muted-foreground hover:bg-white/5 hover:text-foreground'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            Telegram Hub
          </Link>
          <Button
            size="sm"
            variant="ghost"
            onClick={handleStartTour}
            className="h-7 px-2.5 text-muted-foreground hover:bg-white/5 hover:text-foreground text-xs"
          >
            <Compass className="h-3.5 w-3.5 mr-1.5" />
            Tour
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleExitGuest}
            className="h-7 ml-1 border-white/15 bg-white/5 text-foreground hover:bg-white/10 text-xs"
          >
            <LogIn className="h-3.5 w-3.5 mr-1.5" />
            Sign In
          </Button>
        </div>
      </div>
    </div>
  )
}
