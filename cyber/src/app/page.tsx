'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  Shield,
  LogOut,
  Eye,
  Loader2,
  Radio,
  Search,
  Users,
  FolderOpen,
  FileText,
  Lock,
} from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { useAuth } from '@/contexts/AuthContext'

const CAPABILITIES = [
  {
    icon: Radio,
    title: 'Telegram Scraping & Global Search',
    desc: 'Ingest public Telegram channels via Telethon MTProto with web-preview fallback, search keywords across public feeds, and jump straight to live posts on t.me.',
  },
  {
    icon: Search,
    title: 'NLP Threat Scoring & Media Inspection',
    desc: 'Score scraped or pasted messages from 0–100, extract narcotics slang, classify buyer/seller intent, and run Computer Vision checks on attached images.',
  },
  {
    icon: Users,
    title: 'OSINT User Investigation',
    desc: 'Correlate suspect handles and aliases across social networks using integrated Sherlock and SpiderFoot lookups to map linked accounts.',
  },
  {
    icon: FolderOpen,
    title: 'Case Management & PDF Reports',
    desc: 'Attach flagged messages and media directly to active investigation cases, track analyst activity logs, and export structured PDF intelligence reports.',
  },
]

const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'Collect',
    detail: 'Scrape target Telegram channels or run global keyword searches for slang and suspect handles.',
  },
  {
    step: '02',
    title: 'Analyze',
    detail: 'Every message passes through the NLP threat engine for risk scoring (0–100), keyword tagging, and intent detection.',
  },
  {
    step: '03',
    title: 'Investigate',
    detail: 'Inspect attached media files and cross-reference suspect usernames across external platforms via OSINT tools.',
  },
  {
    step: '04',
    title: 'Report',
    detail: 'Link verified evidence to an active case and generate downloadable PDF case reports for review.',
  },
]

const TECH_STACK = [
  'Next.js 15',
  'Flask REST API',
  'Telethon MTProto',
  'NLP Threat Scoring',
  'Computer Vision',
  'Sherlock & SpiderFoot',
  'JWT Role-Based Auth',
]

export default function HomePage() {
  const { user, systemUser, isGuest, signOut, signInAsGuest } = useAuth()
  const router = useRouter()
  const [guestLoading, setGuestLoading] = useState(false)

  // Determine dashboard URL based on user role
  const getDashboardUrl = () => {
    if (isGuest) {
      return '/dashboard'
    }
    if (systemUser?.role === 'Admin') {
      return '/admin'
    }
    return '/dashboard'
  }

  const handleGuestDemo = async () => {
    setGuestLoading(true)
    try {
      const res = await signInAsGuest()
      if (!res?.error) {
        router.push('/dashboard')
      }
    } finally {
      setGuestLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground bg-[radial-gradient(1100px_520px_at_50%_-10%,rgba(0,255,223,0.08),transparent)]">
      <SiteHeader />

      {/* Hero */}
      <section className="relative">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0nNDAnIGhlaWdodD0nNDAnIHhtbG5zPSdodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2Zyc+PHBhdGggZD0nTTAgMjBoNDBNIDIwIDB2NDBNIDAgMGg0MCcgc3Ryb2tlPSdyZ2JhKDI1NSwyNTUsMjU1LDAuMDQpJyBmaWxsPSdub25lJyBzdHJva2Utd2lkdGg9JzAuNScvPjwvc3ZnPg==')] opacity-40 pointer-events-none" />
        <div className="container mx-auto px-6 py-16 md:py-24">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary mb-6">
              <Shield className="h-3.5 w-3.5" />
              Cyber Narcotics Intelligence Platform
            </div>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight md:leading-[1.1]">
              Combating Digital Narcotics Trafficking
            </h1>
            <p className="mt-5 text-base md:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
              An open-source intelligence and threat-analysis workspace for monitoring public Telegram channels,
              scoring suspicious content with NLP, investigating suspect handles, and documenting case evidence.
            </p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
              <Link
                href={getDashboardUrl()}
                className="animated-gradient-border-button inline-flex items-center gap-2 rounded-md border border-white/10 bg-black/40 px-6 py-3 font-medium shadow-lg hover:bg-black/30"
              >
                <span className="inline-flex items-center gap-2">
                  <Shield className="h-4 w-4 text-primary" />
                  Launch Dashboard
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!user ? (
                <>
                  <button
                    type="button"
                    disabled={guestLoading}
                    onClick={handleGuestDemo}
                    className="inline-flex items-center gap-2 rounded-md border border-primary/30 bg-primary/10 px-6 py-3 font-medium text-primary hover:bg-primary/20 transition"
                  >
                    {guestLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                    {guestLoading ? 'Starting Guest Mode...' : 'Guest Mode'}
                  </button>
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/5 px-6 py-3 font-medium text-foreground hover:bg-white/10"
                  >
                    Sign in
                  </Link>
                </>
              ) : (
                <button
                  type="button"
                  onClick={async () => { await signOut(); location.href = '/login' }}
                  className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/5 px-6 py-3 font-medium text-foreground hover:bg-white/10"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Core Modules */}
      <section className="py-14 border-t border-white/10">
        <div className="container mx-auto px-6 max-w-6xl">
          <div className="max-w-2xl">
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">Platform Capabilities</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Built around four connected modules that move raw social-channel posts into structured case evidence.
            </p>
          </div>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-5">
            {CAPABILITIES.map((card) => {
              const Icon = card.icon
              return (
                <div
                  key={card.title}
                  className="rounded-xl border border-white/10 bg-white/[0.02] p-6 hover:border-primary/30 transition-colors"
                >
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-primary">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-foreground">{card.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{card.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Investigation Pipeline */}
      <section className="py-14 border-t border-white/10">
        <div className="container mx-auto px-6 max-w-6xl">
          <div className="max-w-2xl">
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">How It Works</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              End-to-end intelligence workflow from public channel discovery to exportable case reports.
            </p>
          </div>
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PIPELINE_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-white/10 bg-white/[0.02] p-5"
              >
                <div className="text-xs font-mono text-primary">{item.step}</div>
                <h3 className="mt-2 text-base font-semibold text-foreground">{item.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Access & Stack */}
      <section className="py-14 border-t border-white/10">
        <div className="container mx-auto px-6 max-w-6xl">
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-6 md:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-primary">
                <Lock className="h-3.5 w-3.5" />
                Role-Based Access &amp; Read-Only Guest Mode
              </div>
              <h3 className="text-xl font-semibold text-foreground">Explore Without Creating an Account</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Use Guest Mode to browse the Analyst Dashboard, test live NLP content scoring, and search public
                Telegram feeds in read-only mode. Sign in with an Analyst or Admin account to manage cases, save
                scraped evidence, and export PDF reports.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 lg:max-w-sm lg:justify-end">
              {TECH_STACK.map((tech) => (
                <span
                  key={tech}
                  className="rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-mono text-muted-foreground"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-white/10 py-6">
        <div className="container mx-auto px-6 max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <FileText className="h-3.5 w-3.5 text-primary" />
            <span>Narcotics Intelligence Platform — Cyber Threat Monitoring &amp; OSINT</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hover:text-foreground transition-colors">
              Sign in
            </Link>
            <Link href={getDashboardUrl()} className="hover:text-foreground transition-colors">
              Dashboard
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
