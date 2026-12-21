'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import {
  LayoutDashboard,
  Search,
  Radio,
  Users,
  FolderOpen,
  FileText,
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
} from 'lucide-react'

interface TourStep {
  id: string
  label: string
  title: string
  summary: string
  route?: string
  routeLabel?: string
  icon: React.ReactNode
  points: string[]
}

const TOUR_STORAGE_KEY = 'narcotics_intel_tour_seen_v1'

const TOUR_STEPS: TourStep[] = [
  {
    id: 'dashboard',
    label: 'Overview',
    title: 'Analyst Dashboard',
    summary: 'Central view of monitored sources, flagged accounts, active cases, and recently scraped posts.',
    route: '/dashboard',
    routeLabel: 'Go to Dashboard',
    icon: <LayoutDashboard className="h-4 w-4 text-primary" />,
    points: [
      'Track source counts, high-risk detections, and 7-day scraping volume.',
      'Inspect recent posts directly from the feed or jump into Content Analysis.',
    ],
  },
  {
    id: 'content-analysis',
    label: 'Analysis',
    title: 'Content & Threat Scoring',
    summary: 'Run text through the NLP pipeline to score risk (0–100), detect slang keywords, and classify intent.',
    route: '/dashboard/content-analysis',
    routeLabel: 'Open Content Analysis',
    icon: <Search className="h-4 w-4 text-primary" />,
    points: [
      'Paste a message to compute its suspicion score and matched terms immediately.',
      'Works interactively in Guest Mode without writing to the database.',
    ],
  },
  {
    id: 'telegram-hub',
    label: 'Scraping',
    title: 'Telegram Scraping Hub',
    summary: 'Search public Telegram channels, inspect attached media, and open source posts directly on t.me.',
    route: '/admin/scraping',
    routeLabel: 'Open Telegram Hub',
    icon: <Radio className="h-4 w-4 text-primary" />,
    points: [
      'Query keywords across public Telegram feeds.',
      'Inspect attached images and click any Telegram link to verify the live post.',
    ],
  },
  {
    id: 'osint',
    label: 'OSINT',
    title: 'User Investigation',
    summary: 'Look up suspect handles across platforms using Sherlock and SpiderFoot.',
    route: '/dashboard/user-investigation',
    routeLabel: 'Open User Investigation',
    icon: <Users className="h-4 w-4 text-primary" />,
    points: [
      'Enter a username found in scraped chats to check linked accounts.',
      'Review returned profiles and risk indicators in one view.',
    ],
  },
  {
    id: 'cases',
    label: 'Cases',
    title: 'Cases & Evidence Linking',
    summary: 'Group suspect accounts, flagged posts, and investigation notes into structured cases.',
    route: '/dashboard/cases',
    routeLabel: 'Open Cases',
    icon: <FolderOpen className="h-4 w-4 text-primary" />,
    points: [
      'Set an Active Case to attach flagged items from search or analysis.',
      'Track analyst activity timelines per case.',
    ],
  },
  {
    id: 'reports',
    label: 'Reports',
    title: 'Case Reports',
    summary: 'Preview and export structured intelligence reports for any active or closed case.',
    route: '/dashboard/reports',
    routeLabel: 'Open Reports',
    icon: <FileText className="h-4 w-4 text-primary" />,
    points: [
      'Review linked evidence, keywords, and case metadata before exporting.',
      'Generate PDF reports from the selected investigation case.',
    ],
  },
]

export function SystemTour() {
  const { user, isGuest, loading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)

  useEffect(() => {
    const onStartTour = () => {
      setStepIndex(0)
      setOpen(true)
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('start-system-tour', onStartTour)
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('start-system-tour', onStartTour)
      }
    }
  }, [])

  useEffect(() => {
    if (loading || !user) return
    if (pathname === '/login' || pathname === '/' || pathname === '/unauthorized') return
    if (typeof window === 'undefined') return

    const seenKey = isGuest ? `${TOUR_STORAGE_KEY}_guest` : TOUR_STORAGE_KEY
    if (!localStorage.getItem(seenKey)) {
      const timer = setTimeout(() => {
        setStepIndex(0)
        setOpen(true)
      }, 450)
      return () => clearTimeout(timer)
    }
  }, [user, isGuest, loading, pathname])

  const markSeen = () => {
    if (typeof window !== 'undefined') {
      const seenKey = isGuest ? `${TOUR_STORAGE_KEY}_guest` : TOUR_STORAGE_KEY
      localStorage.setItem(seenKey, 'true')
    }
  }

  const steps = isGuest ? TOUR_STEPS.filter((s) => s.id !== 'telegram-hub') : TOUR_STEPS
  const safeIndex = Math.min(stepIndex, steps.length - 1)
  const currentStep = steps[safeIndex]
  const progressPercent = ((safeIndex + 1) / steps.length) * 100

  const handleClose = () => {
    markSeen()
    setOpen(false)
  }

  const handleNext = () => {
    if (safeIndex < steps.length - 1) {
      setStepIndex((prev) => prev + 1)
    } else {
      handleClose()
    }
  }

  const handlePrev = () => {
    if (safeIndex > 0) {
      setStepIndex((prev) => prev - 1)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose(); else setOpen(true) }}>
      <DialogContent className="bg-card border border-white/15 text-foreground max-w-lg p-0 overflow-hidden gap-0">
        {/* Top 2px primary progress bar */}
        <div className="w-full h-0.5 bg-white/10">
          <div
            className="h-full bg-primary transition-all duration-200"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="p-6 space-y-5">
          <DialogHeader className="space-y-3 text-left">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-muted-foreground">
                <span className="text-primary">
                  {String(safeIndex + 1).padStart(2, '0')} / {String(steps.length).padStart(2, '0')}
                </span>
                <span>·</span>
                <span>{currentStep.label}</span>
              </div>
              {isGuest && (
                <span className="text-[11px] rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-primary">
                  Read-only
                </span>
              )}
            </div>

            <DialogTitle className="text-lg font-semibold tracking-tight flex items-center gap-2.5 text-foreground">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-white/[0.04]">
                {currentStep.icon}
              </span>
              <span>{currentStep.title}</span>
            </DialogTitle>

            <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
              {currentStep.summary}
            </DialogDescription>
          </DialogHeader>

          {/* Compact points */}
          <ul className="space-y-2 rounded-lg border border-white/10 bg-white/[0.02] p-3.5 text-sm text-foreground/90">
            {currentStep.points.map((point, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                <span>{point}</span>
              </li>
            ))}
          </ul>

          {/* Step selector + direct jump */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {steps.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStepIndex(idx)}
                  aria-label={`Step ${idx + 1}: ${s.title}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === safeIndex
                      ? 'w-5 bg-primary'
                      : 'w-1.5 bg-white/20 hover:bg-white/40'
                  }`}
                />
              ))}
            </div>

            {currentStep.route && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => router.push(currentStep.route!)}
                className="h-8 border-white/15 bg-white/5 text-foreground hover:bg-white/10 text-xs"
              >
                {currentStep.routeLabel}
                <ArrowUpRight className="h-3.5 w-3.5 ml-1 text-primary" />
              </Button>
            )}
          </div>

          <DialogFooter className="flex items-center justify-between sm:justify-between gap-2 pt-4 border-t border-white/10">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClose}
              className="text-muted-foreground hover:text-foreground px-2"
            >
              Skip
            </Button>
            <div className="flex items-center gap-2">
              {stepIndex > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handlePrev}
                  className="border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                >
                  <ArrowLeft className="h-3.5 w-3.5 mr-1" />
                  Back
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                onClick={handleNext}
                className="bg-primary text-primary-foreground hover:bg-primary/90 font-medium"
              >
                {safeIndex === steps.length - 1 ? (
                  'Done'
                ) : (
                  <>
                    Next
                    <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </>
                )}
              </Button>
            </div>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
