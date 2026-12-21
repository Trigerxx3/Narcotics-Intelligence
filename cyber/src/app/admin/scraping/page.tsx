'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { 
  Download,
  Upload,
  Play,
  Pause,
  Square,
  RefreshCw,
  Settings,
  Eye,
  Calendar,
  Clock,
  Globe,
  Search,
  Plus,
  Edit,
  Trash2,
  AlertTriangle,
  CheckCircle,
  Activity,
  BarChart3,
  Filter,
  ExternalLink,
  Shield,
  FileImage,
  FolderPlus,
  Crosshair,
  Sparkles
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { apiClient } from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { useActiveCase } from '@/contexts/ActiveCaseContext'

interface ScrapingJob {
  id: string
  name: string
  platform: 'telegram' | 'instagram' | 'whatsapp'
  target: string
  targetType: 'channel' | 'group' | 'profile' | 'hashtag'
  status: 'running' | 'paused' | 'stopped' | 'error' | 'completed'
  schedule: string
  lastRun: string
  nextRun: string
  totalScraped: number
  newItems: number
  errors: number
  isActive: boolean
  settings: {
    maxItems: number
    interval: number
    keywords: string[]
    includeMedia: boolean
    includeComments: boolean
  }
  createdAt: string
  updatedAt: string
}

interface ScrapedContent {
  id: string
  jobId: string
  platform: string
  author: string
  text: string
  url: string
  mediaUrls: string[]
  timestamp: string
  scrapedAt: string
  keywordMatches: string[]
  sentiment: number
  suspicion_score?: number
  intent?: string
  risk_level?: string
  engagement: {
    likes: number
    shares: number
    comments: number
  }
  processed: boolean
  flagged: boolean
}

interface ScrapingStats {
  totalJobs: number
  activeJobs: number
  pausedJobs: number
  totalContent: number
  todayScraped: number
  averagePerDay: number
  platforms: {
    telegram: { jobs: number; content: number }
    instagram: { jobs: number; content: number }
    whatsapp: { jobs: number; content: number }
  }
  topSources: Array<{
    name: string
    platform: string
    content: number
  }>
}

export default function DataScraping() {
  const { toast } = useToast()
  const { systemUser } = useAuth()
  const { activeCase } = useActiveCase()
  const [activeTab, setActiveTab] = useState('search')
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedPlatform, setSelectedPlatform] = useState('all')
  const [selectedStatus, setSelectedStatus] = useState('all')
  
  // Data states
  const [stats, setStats] = useState<ScrapingStats | null>(null)
  const [jobs, setJobs] = useState<ScrapingJob[]>([])
  const [content, setContent] = useState<ScrapedContent[]>([])
  const [deleteTarget, setDeleteTarget] = useState<ScrapedContent | null>(null)
  
  // Dialog states
  const [showContentDialog, setShowContentDialog] = useState(false)
  const [selectedContent, setSelectedContent] = useState<ScrapedContent | null>(null)

  // Media Inspection Modal States
  const [showMediaDialog, setShowMediaDialog] = useState(false)
  const [inspectMediaItem, setInspectMediaItem] = useState<any>(null)
  const [inspectMediaLoading, setInspectMediaLoading] = useState(false)
  const [inspectMediaResult, setInspectMediaResult] = useState<any>(null)
  
  // Real scraping states
  const [realScrapePlatform, setRealScrapePlatform] = useState<'telegram' | 'instagram'>('telegram')
  const [realScrapeChannel, setRealScrapeChannel] = useState('')
  const [realScrapeLimit, setRealScrapeLimit] = useState('10')
  const [realScrapeKeywords, setRealScrapeKeywords] = useState('')
  const [realScrapeLoading, setRealScrapeLoading] = useState(false)
  const [realScrapeResult, setRealScrapeResult] = useState<any>(null)

  // Global Telegram Search states
  const [globalQuery, setGlobalQuery] = useState('')
  const [globalLimit, setGlobalLimit] = useState('20')
  const [globalSearchType, setGlobalSearchType] = useState('all')
  const [globalLoading, setGlobalLoading] = useState(false)
  const [globalResults, setGlobalResults] = useState<any>(null)
  const [linkingHitId, setLinkingHitId] = useState<string | number | null>(null)

  useEffect(() => {
    loadData()
    const interval = setInterval(loadData, 30000)
    return () => clearInterval(interval)
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      const [statsResponse, jobsResponse, contentResponse] = await Promise.all([
        apiClient.getScrapingStats(),
        apiClient.getScrapingJobs(),
        apiClient.getScrapedContent({ limit: 100 })
      ])
      
      setStats(statsResponse as ScrapingStats)
      setJobs(jobsResponse as ScrapingJob[])
      setContent(contentResponse as ScrapedContent[])
    } catch (error: any) {
      console.warn('Scraping data fetch note:', error)
      setStats({
        totalJobs: 0,
        activeJobs: 0,
        pausedJobs: 0,
        totalContent: 0,
        todayScraped: 0,
        averagePerDay: 0,
        platforms: {
          telegram: { jobs: 0, content: 0 },
          instagram: { jobs: 0, content: 0 },
          whatsapp: { jobs: 0, content: 0 }
        },
        topSources: []
      })
      setJobs([])
      setContent([])
    } finally {
      setLoading(false)
    }
  }

  // Global Telegram Search
  const handleGlobalSearch = async (presetQuery?: string) => {
    const q = (presetQuery !== undefined ? presetQuery : globalQuery).trim()
    if (!q) {
      toast({
        title: 'Query Required',
        description: 'Please enter a keyword, slang term, or suspect username.',
        variant: 'destructive'
      })
      return
    }

    if (presetQuery !== undefined) {
      setGlobalQuery(presetQuery)
    }

    setGlobalLoading(true)
    setGlobalResults(null)

    try {
      const response: any = await apiClient.searchTelegramGlobal(
        q,
        parseInt(globalLimit) || 20,
        globalSearchType
      )
      setGlobalResults(response)
      toast({
        title: 'Global Telegram Search Complete',
        description: `Found ${response.total_messages_found || 0} messages across Telegram network.`
      })
    } catch (err: any) {
      toast({
        title: 'Search Failed',
        description: err.message || 'Could not complete global search.',
        variant: 'destructive'
      })
    } finally {
      setGlobalLoading(false)
    }
  }

  // Media Inspection (Computer Vision)
  const handleInspectMedia = async (item: any) => {
    setInspectMediaItem(item)
    setInspectMediaResult(null)
    setShowMediaDialog(true)
    setInspectMediaLoading(true)

    try {
      const channel = item.channel || item.channel_title || 'telegram'
      const messageId = item.id ? parseInt(String(item.id)) : undefined
      const mediaUrl = item.media_url || (item.mediaUrls && item.mediaUrls[0])

      const response: any = await apiClient.inspectTelegramMedia(channel, messageId, mediaUrl)
      if (response && response.inspection) {
        setInspectMediaResult(response.inspection)
      }
    } catch (err: any) {
      toast({
        title: 'Media Inspection Failed',
        description: err.message || 'Could not inspect media file.',
        variant: 'destructive'
      })
    } finally {
      setInspectMediaLoading(false)
    }
  }

  // Link Hit to Active Case
  const handleLinkHitToCase = async (hit: any) => {
    if (!activeCase?.id) {
      toast({
        title: 'No Active Case',
        description: 'Please select or activate an investigation case in the Cases dashboard first.',
        variant: 'destructive'
      })
      return
    }

    setLinkingHitId(hit.id)
    try {
      const hitData = {
        text: hit.text,
        author: hit.author || 'Unknown',
        channel: hit.channel_title || hit.channel || 'Telegram',
        url: hit.url,
        case_id: activeCase.id,
        suspicion_score: hit.suspicion_score || 0,
        intent: hit.intent || 'Unknown',
        keywords: hit.matched_keywords || hit.keywordMatches || []
      }

      const res: any = await apiClient.saveTelegramHitToCase(hitData)
      toast({
        title: 'Evidence Linked!',
        description: `Successfully attached Telegram hit to Case #${activeCase.id} (${activeCase.title || 'Active Case'}).`
      })
      loadData()
    } catch (err: any) {
      toast({
        title: 'Case Linking Error',
        description: err.message || 'Could not link evidence to case.',
        variant: 'destructive'
      })
    } finally {
      setLinkingHitId(null)
    }
  }

  // Live Channel Scraping
  const handleRealScrape = async () => {
    if (!realScrapeChannel.trim()) {
      toast({
        title: 'Validation Error',
        description: realScrapePlatform === 'telegram' ? 'Please enter a channel name' : 'Please enter an Instagram username',
        variant: 'destructive'
      })
      return
    }

    setRealScrapeLoading(true)
    setRealScrapeResult(null)

    try {
      let response: any
      if (realScrapePlatform === 'telegram') {
        const keywordList = realScrapeKeywords
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean)

        response = await apiClient.scrapeTelegramChannel(
          realScrapeChannel.trim(),
          parseInt(realScrapeLimit) || 10,
          keywordList,
          activeCase?.id
        )
        setRealScrapeResult(response)
        toast({
          title: 'Intelligence Ingestion Complete!',
          description: `Triaged ${response.saved_to_db || 0} messages from @${response.channel}. ${response.linked_case_count ? `Linked ${response.linked_case_count} items to Case #${activeCase?.id}` : ''}`,
        })
      } else {
        response = await apiClient.scrapeInstagramProfile(
          realScrapeChannel.trim(),
          parseInt(realScrapeLimit) || 10
        )
        setRealScrapeResult(response)
        toast({
          title: 'Instagram Scrape Complete!',
          description: `Fetched posts from @${realScrapeChannel.trim()}`,
        })
      }

      loadData()
    } catch (error: any) {
      toast({
        title: 'Scraping Failed',
        description: error.message || 'Scrape operation failed.',
        variant: 'destructive'
      })
    } finally {
      setRealScrapeLoading(false)
    }
  }

  const handleDeleteContent = async (contentId: string) => {
    try {
      await apiClient.deleteScrapedContent(contentId)
      setContent(prev => prev.filter(item => item.id !== contentId))
      setDeleteTarget(null)
      toast({
        title: 'Success',
        description: 'Content deleted successfully'
      })
      loadData()
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to delete content',
        variant: 'destructive'
      })
    }
  }

  const getPlatformColor = (platform: string) => {
    switch (platform.toLowerCase()) {
      case 'telegram':
        return 'text-blue-400 border-blue-400/50 bg-blue-500/10'
      case 'instagram':
        return 'text-pink-400 border-pink-400/50 bg-pink-500/10'
      case 'whatsapp':
        return 'text-green-400 border-green-400/50 bg-green-500/10'
      default:
        return 'text-gray-400 border-gray-400/50 bg-gray-500/10'
    }
  }

  const getThreatBadge = (score?: number, riskLevel?: string) => {
    const s = score !== undefined ? score : 0
    if (s >= 75 || riskLevel === 'CRITICAL') {
      return <Badge className="bg-red-500/20 text-red-400 border border-red-500/50 font-mono">⚠️ {s}/100 CRITICAL</Badge>
    }
    if (s >= 50 || riskLevel === 'HIGH') {
      return <Badge className="bg-orange-500/20 text-orange-400 border border-orange-500/50 font-mono">⚡ {s}/100 HIGH</Badge>
    }
    if (s >= 25 || riskLevel === 'MEDIUM') {
      return <Badge className="bg-yellow-500/20 text-yellow-400 border border-yellow-500/50 font-mono">🔍 {s}/100 MED</Badge>
    }
    return <Badge className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/50 font-mono">✓ {s}/100 LOW</Badge>
  }

  const getTelegramUrl = (item: any): string | null => {
    if (!item) return null
    if (item.url && typeof item.url === 'string' && item.url.startsWith('http')) {
      return item.url
    }
    const channel = (item.channel || item.channel_title || item.author || item.channel_id || '').replace('@', '').trim()
    if (channel && channel.toLowerCase() !== 'unknown' && channel.toLowerCase() !== 'telegram' && channel !== 'scraped-telegram') {
      if (item.id && !isNaN(Number(item.id))) {
        return `https://t.me/${channel}/${item.id}`
      }
      return `https://t.me/${channel}`
    }
    if (item.url && typeof item.url === 'string' && item.url.length > 3) {
      return item.url.startsWith('t.me') ? `https://${item.url}` : item.url
    }
    return null
  }

  const filteredContent = content.filter(item => {
    const matchesSearch = item.text.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.author.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesPlatform = selectedPlatform === 'all' || item.platform.toLowerCase() === selectedPlatform.toLowerCase()
    const matchesStatus = selectedStatus === 'all' || 
                         (selectedStatus === 'flagged' && item.flagged) ||
                         (selectedStatus === 'normal' && !item.flagged)
    
    return matchesSearch && matchesPlatform && matchesStatus
  })

  return (
    <div className="space-y-6">
      {/* Top Banner & Active Case Indicator */}
      <div className="flex justify-between items-center bg-white/5 border border-white/10 p-4 rounded-xl">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Shield className="h-6 w-6 text-cyan-400" />
            Telegram Intelligence & Scraping Hub
          </h1>
          <p className="text-gray-400 text-sm">
            Global network discovery, real-time message stream extraction, and automated CV/NLP evidence analysis.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {activeCase ? (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs">
              <Crosshair className="h-4 w-4 animate-pulse text-cyan-400" />
              <span>Active Case: <strong>#{activeCase.id} - {activeCase.title || 'Investigation'}</strong></span>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-500/10 border border-gray-500/30 text-gray-400 text-xs">
              <span>No Active Case Selected</span>
            </div>
          )}
          <Button onClick={loadData} variant="outline" size="sm" className="border-white/20 text-white">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4 bg-white/10 p-1 rounded-xl">
          <TabsTrigger value="search" className="data-[state=active]:bg-cyan-600 data-[state=active]:text-white">
            <Globe className="h-4 w-4 mr-2" />
            Global Telegram Search
          </TabsTrigger>
          <TabsTrigger value="scrape" className="data-[state=active]:bg-blue-600 data-[state=active]:text-white">
            <Download className="h-4 w-4 mr-2" />
            Channel Ingestion
          </TabsTrigger>
          <TabsTrigger value="content" className="data-[state=active]:bg-purple-600 data-[state=active]:text-white">
            <Activity className="h-4 w-4 mr-2" />
            Intelligence Feed ({content.length})
          </TabsTrigger>
          <TabsTrigger value="analytics" className="data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
            <BarChart3 className="h-4 w-4 mr-2" />
            Analytics
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: GLOBAL TELEGRAM SEARCH */}
        <TabsContent value="search" className="space-y-6 mt-6">
          <Card className="bg-white/5 border-white/10">
            <CardHeader>
              <CardTitle className="text-white text-lg flex items-center gap-2">
                <Search className="h-5 w-5 text-cyan-400" />
                Global Telegram Network Search
              </CardTitle>
              <CardDescription className="text-gray-400">
                Search Telegram's entire network for public channels, discussion groups, and messages matching narcotics keywords, suspect handles, or drug slang.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-3">
                <div className="flex-1 relative">
                  <Input
                    placeholder="Enter keywords (e.g. cocaine, weed, delivery, wickr, cartel, pills)..."
                    value={globalQuery}
                    onChange={(e) => setGlobalQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleGlobalSearch()}
                    className="bg-white/10 border-white/20 text-white pl-10 h-11"
                  />
                  <Search className="h-4 w-4 text-gray-400 absolute left-3 top-3.5" />
                </div>
                <Select value={globalLimit} onValueChange={setGlobalLimit}>
                  <SelectTrigger className="w-28 bg-white/10 border-white/20 text-white h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-black border-white/20">
                    <SelectItem value="10">10 results</SelectItem>
                    <SelectItem value="20">20 results</SelectItem>
                    <SelectItem value="50">50 results</SelectItem>
                  </SelectContent>
                </Select>
                <Button 
                  onClick={() => handleGlobalSearch()}
                  disabled={globalLoading}
                  className="bg-cyan-600 hover:bg-cyan-700 text-white h-11 px-6 font-semibold"
                >
                  {globalLoading ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Searching Network...
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4 mr-2" />
                      Search Telegram
                    </>
                  )}
                </Button>
              </div>

              {/* Quick Keywords Chips */}
              <div className="flex items-center gap-2 flex-wrap pt-2">
                <span className="text-xs text-gray-400 flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-cyan-400" /> Quick Slang Presets:
                </span>
                {[
                  'cocaine', 'weed delivery', 'mdma crystal', 'xanax bars', 
                  'cartel news', 'wickr seller', 'cryptocurrency escrow', 'pharmacy'
                ].map((keyword) => (
                  <button
                    key={keyword}
                    onClick={() => handleGlobalSearch(keyword)}
                    className="text-xs px-2.5 py-1 rounded-full bg-white/5 hover:bg-cyan-500/20 text-gray-300 hover:text-cyan-300 border border-white/10 transition"
                  >
                    #{keyword}
                  </button>
                ))}
              </div>

              {/* Threat Summary Banner if Results Found */}
              {globalResults && (
                <div className="grid grid-cols-4 gap-4 mt-6 pt-4 border-t border-white/10">
                  <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-center">
                    <div className="text-xl font-bold text-red-400 font-mono">
                      {globalResults.threat_summary?.critical || 0}
                    </div>
                    <div className="text-xs text-red-300">Critical Threats (75+)</div>
                  </div>
                  <div className="p-3 bg-orange-500/10 border border-orange-500/30 rounded-lg text-center">
                    <div className="text-xl font-bold text-orange-400 font-mono">
                      {globalResults.threat_summary?.high || 0}
                    </div>
                    <div className="text-xs text-orange-300">High Risk (50-74)</div>
                  </div>
                  <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg text-center">
                    <div className="text-xl font-bold text-yellow-400 font-mono">
                      {globalResults.threat_summary?.medium || 0}
                    </div>
                    <div className="text-xs text-yellow-300">Medium Risk (25-49)</div>
                  </div>
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-center">
                    <div className="text-xl font-bold text-emerald-400 font-mono">
                      {globalResults.threat_summary?.low || 0}
                    </div>
                    <div className="text-xs text-emerald-300">Low Risk (&lt;25)</div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Search Results Feed */}
          {globalResults && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-white flex items-center justify-between">
                <span>Discovered Intelligence Stream ({globalResults.messages?.length || 0})</span>
                <span className="text-xs text-gray-400 font-normal">Sorted by NLP Threat Score</span>
              </h3>

              {globalResults.messages?.length === 0 ? (
                <div className="p-8 text-center bg-white/5 border border-white/10 rounded-xl text-gray-400">
                  No messages matched query "{globalQuery}". Try searching for alternative slang terms or target channel handles.
                </div>
              ) : (
                <div className="grid gap-4">
                  {globalResults.messages.map((hit: any, idx: number) => (
                    <Card key={idx} className="bg-white/5 border-white/10 hover:border-cyan-500/30 transition">
                      <CardContent className="p-5">
                        <div className="flex justify-between items-start gap-4">
                          <div className="space-y-2 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              {getThreatBadge(hit.suspicion_score, hit.risk_level)}
                              <Badge variant="outline" className="text-xs border-purple-500/40 text-purple-300">
                                Intent: {hit.intent || 'Unknown'}
                              </Badge>
                              <span className="text-xs text-gray-400">
                                Source: <strong className="text-white">{hit.channel_title || 'Telegram Group'}</strong>
                              </span>
                              {getTelegramUrl(hit) ? (
                                <a
                                  href={getTelegramUrl(hit)!}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs text-cyan-300 hover:text-cyan-200 hover:underline flex items-center gap-1"
                                  title="Inspect on Telegram"
                                >
                                  @{hit.author || hit.channel_title || 'channel'}
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              ) : (
                                hit.author && hit.author !== 'Unknown' && (
                                  <span className="text-xs text-cyan-300">@{hit.author}</span>
                                )
                              )}
                              {hit.date && (
                                <span className="text-xs text-gray-500">{new Date(hit.date).toLocaleString()}</span>
                              )}
                            </div>

                            <p className="text-sm text-gray-100 leading-relaxed font-sans bg-black/40 p-3 rounded-lg border border-white/5">
                              {hit.text}
                            </p>

                            {/* Detected Keywords */}
                            {hit.matched_keywords && hit.matched_keywords.length > 0 && (
                              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                                <span className="text-xs text-gray-400">Detected:</span>
                                {hit.matched_keywords.map((kw: string, kidx: number) => (
                                  <Badge key={kidx} variant="outline" className="text-xs text-red-400 border-red-500/30 bg-red-500/10">
                                    {kw}
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Action Buttons */}
                          <div className="flex flex-col gap-2 shrink-0">
                            {hit.media && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleInspectMedia(hit)}
                                className="border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/20 text-xs"
                              >
                                <FileImage className="h-3.5 w-3.5 mr-1.5" />
                                Inspect Media
                              </Button>
                            )}

                            <Button
                              size="sm"
                              onClick={() => handleLinkHitToCase(hit)}
                              disabled={linkingHitId === hit.id || !activeCase}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                            >
                              {linkingHitId === hit.id ? (
                                <RefreshCw className="h-3.5 w-3.5 animate-spin mr-1" />
                              ) : (
                                <FolderPlus className="h-3.5 w-3.5 mr-1.5" />
                              )}
                              Link to Case
                            </Button>

                            {getTelegramUrl(hit) && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => window.open(getTelegramUrl(hit)!, '_blank')}
                                className="border-blue-500/40 text-blue-300 hover:bg-blue-500/20 text-xs"
                                title="Inspect post directly on Telegram"
                              >
                                <ExternalLink className="h-3.5 w-3.5 mr-1" />
                                Inspect Telegram
                              </Button>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}
        </TabsContent>

        {/* TAB 2: CHANNEL INGESTION */}
        <TabsContent value="scrape" className="space-y-6 mt-6">
          <Card className="bg-blue-500/10 border-blue-500/20">
            <CardHeader>
              <CardTitle className="text-blue-400 text-lg flex items-center gap-2">
                <Download className="h-5 w-5" />
                Live Channel & Profile Ingestion
              </CardTitle>
              <CardDescription className="text-gray-300">
                Scrape live feeds from targeted Telegram channels or Instagram accounts directly into the database.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div>
                  <Label className="text-white text-sm">Platform</Label>
                  <Select value={realScrapePlatform} onValueChange={(v: 'telegram' | 'instagram') => setRealScrapePlatform(v)}>
                    <SelectTrigger className="bg-white/10 border-white/20 text-white mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-black border-white/20">
                      <SelectItem value="telegram">Telegram</SelectItem>
                      <SelectItem value="instagram">Instagram</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="channel-input" className="text-white text-sm">
                    {realScrapePlatform === 'telegram' ? 'Channel Handle (without @)' : 'Instagram Username'}
                  </Label>
                  <Input
                    id="channel-input"
                    placeholder={realScrapePlatform === 'telegram' ? 'worldnews, durov, etc.' : 'profile username'}
                    value={realScrapeChannel}
                    onChange={(e) => setRealScrapeChannel(e.target.value)}
                    className="bg-white/10 border-white/20 text-white mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="limit-input" className="text-white text-sm">Message Count</Label>
                  <Input
                    id="limit-input"
                    type="number"
                    placeholder="10"
                    value={realScrapeLimit}
                    onChange={(e) => setRealScrapeLimit(e.target.value)}
                    className="bg-white/10 border-white/20 text-white mt-1"
                    min="1"
                    max="100"
                  />
                </div>
              </div>

              {realScrapePlatform === 'telegram' && (
                <div className="mt-4">
                  <Label htmlFor="keyword-input" className="text-white text-sm">
                    Filter by Keywords (Optional - comma separated)
                  </Label>
                  <Input
                    id="keyword-input"
                    placeholder="cocaine, pills, delivery, weed (Leave blank to scrape all)"
                    value={realScrapeKeywords}
                    onChange={(e) => setRealScrapeKeywords(e.target.value)}
                    className="bg-white/10 border-white/20 text-white mt-1"
                  />
                </div>
              )}

              <div className="mt-5 flex justify-end">
                <Button
                  onClick={handleRealScrape}
                  disabled={!realScrapeChannel || realScrapeLoading}
                  className="bg-blue-600 hover:bg-blue-700 text-white h-11 px-8 font-semibold"
                >
                  {realScrapeLoading ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Ingesting & Triaging...
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4 mr-2" />
                      Start Ingestion
                    </>
                  )}
                </Button>
              </div>

              {realScrapeResult && (
                <div className="mt-4 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-lg">
                  <p className="text-emerald-300 font-semibold text-sm">
                    ✅ Successfully ingested and triaged {realScrapeResult.saved_to_db || 0} messages from @{realScrapeResult.channel}
                  </p>
                  <p className="text-gray-300 text-xs mt-1">
                    Threat Engine Processed: {realScrapeResult.total_messages || 0} | 
                    High-Risk Flagged: {realScrapeResult.high_risk_count || 0} | 
                    Linked to Active Case: {realScrapeResult.linked_case_count ? `Yes (${realScrapeResult.linked_case_count} items)` : 'None'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: INTELLIGENCE FEED */}
        <TabsContent value="content" className="space-y-4 mt-6">
          <div className="flex gap-4 items-center">
            <div className="flex-1">
              <Input
                placeholder="Search ingested content or author..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-white/10 border-white/20 text-white"
              />
            </div>
            <Select value={selectedPlatform} onValueChange={setSelectedPlatform}>
              <SelectTrigger className="w-40 bg-white/10 border-white/20 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-black border-white/20">
                <SelectItem value="all">All Platforms</SelectItem>
                <SelectItem value="telegram">Telegram</SelectItem>
                <SelectItem value="instagram">Instagram</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-lg border border-white/10 overflow-hidden bg-white/5">
            <Table>
              <TableHeader>
                <TableRow className="border-white/10">
                  <TableHead className="text-gray-400">Threat Score</TableHead>
                  <TableHead className="text-gray-400">Content</TableHead>
                  <TableHead className="text-gray-400">Platform</TableHead>
                  <TableHead className="text-gray-400">Author</TableHead>
                  <TableHead className="text-gray-400">Keywords</TableHead>
                  <TableHead className="text-gray-400">Date</TableHead>
                  <TableHead className="text-gray-400">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredContent.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-gray-400">
                      No scraped intelligence items found. Use the Global Search or Channel Ingestion tabs above.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredContent.map((item) => (
                    <TableRow key={item.id} className="border-white/10">
                      <TableCell>
                        {getThreatBadge(item.suspicion_score, item.risk_level)}
                      </TableCell>
                      <TableCell>
                        <div className="max-w-md">
                          <div className="text-white text-sm line-clamp-2">{item.text}</div>
                          {item.intent && item.intent !== 'Unknown' && (
                            <div className="text-xs text-purple-400 mt-1">Intent: {item.intent}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={getPlatformColor(item.platform)}>
                          {item.platform}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-gray-300 font-mono text-xs">{item.author}</TableCell>
                      <TableCell className="text-gray-300 font-mono text-xs">
                        {getTelegramUrl(item) ? (
                          <a
                            href={getTelegramUrl(item)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-cyan-400 hover:text-cyan-300 hover:underline flex items-center gap-1"
                            title="Inspect on Telegram"
                          >
                            <span>{item.author}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <span>{item.author}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {item.keywordMatches.slice(0, 3).map((keyword: string, idx: number) => (
                            <Badge key={idx} variant="outline" className="text-xs text-red-400 border-red-400/40 bg-red-500/10">
                              {keyword}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-gray-400 text-xs">
                        {new Date(item.scrapedAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1.5 items-center">
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => {
                              setSelectedContent(item)
                              setShowContentDialog(true)
                            }}
                            className="h-8 w-8 p-0 text-gray-300 hover:text-white"
                            title="View Intelligence Details"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {getTelegramUrl(item) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => window.open(getTelegramUrl(item)!, '_blank')}
                              className="h-8 w-8 p-0 text-blue-400 hover:text-blue-300 hover:bg-blue-500/10"
                              title="Inspect on Telegram"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          )}
                          {item.mediaUrls && item.mediaUrls.length > 0 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleInspectMedia(item)}
                              className="h-8 w-8 p-0 text-cyan-400 hover:text-cyan-300"
                              title="Inspect Media"
                            >
                              <FileImage className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleLinkHitToCase(item)}
                            disabled={!activeCase}
                            className="h-8 w-8 p-0 text-emerald-400 hover:text-emerald-300"
                            title="Link to Active Case"
                          >
                            <FolderPlus className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => setDeleteTarget(item)}
                            className="h-8 w-8 p-0 text-red-400 hover:text-red-300"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* TAB 4: ANALYTICS */}
        <TabsContent value="analytics" className="space-y-4 mt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="bg-white/5 border-white/10">
              <CardHeader>
                <CardTitle className="text-white">Platform Distribution</CardTitle>
              </CardHeader>
              <CardContent>
                {stats && Object.entries(stats.platforms).map(([platform, data]) => (
                  <div key={platform} className="flex justify-between items-center mb-3">
                    <span className="text-gray-400 capitalize">{platform}</span>
                    <div className="text-white font-mono">
                      {data.content} messages analyzed
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="bg-white/5 border-white/10">
              <CardHeader>
                <CardTitle className="text-white">Monitored Intelligence Sources</CardTitle>
              </CardHeader>
              <CardContent>
                {stats?.topSources.length === 0 ? (
                  <p className="text-gray-400 text-sm">No monitored channels recorded yet.</p>
                ) : (
                  stats?.topSources.map((source, idx) => (
                    <div key={idx} className="flex justify-between items-center mb-3">
                      <div>
                        <span className="text-white font-medium">{source.name}</span>
                        <Badge variant="outline" className={`ml-2 ${getPlatformColor(source.platform)}`}>
                          {source.platform}
                        </Badge>
                      </div>
                      <span className="text-gray-400 text-sm">{source.content} items</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* MEDIA & FILE INSPECTION DIALOG */}
      <Dialog open={showMediaDialog} onOpenChange={setShowMediaDialog}>
        <DialogContent className="bg-black/95 border-white/20 max-w-2xl text-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileImage className="h-5 w-5 text-cyan-400" />
              Media & File Inspection
            </DialogTitle>
            <DialogDescription className="text-gray-400">
              Automated computer-vision analysis for attached photos, documents, and videos.
            </DialogDescription>
          </DialogHeader>

          {inspectMediaLoading ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-3">
              <RefreshCw className="h-8 w-8 animate-spin text-cyan-400" />
              <p className="text-sm text-gray-400">Analyzing visual indicators & drug packaging heuristics...</p>
            </div>
          ) : inspectMediaResult ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-white/5 border border-white/10 rounded-lg">
                  <div className="text-xs text-gray-400 mb-1">CV Visual Detection</div>
                  <div className="text-lg font-semibold text-white">
                    {inspectMediaResult.label || 'Visual Evidence'}
                  </div>
                </div>

                <div className="p-4 bg-white/5 border border-white/10 rounded-lg">
                  <div className="text-xs text-gray-400 mb-1">Visual Threat Score</div>
                  <div>
                    {getThreatBadge(inspectMediaResult.risk_score)}
                  </div>
                </div>
              </div>

              {inspectMediaResult.file_name && (
                <div className="text-xs text-gray-400">
                  Inspected Asset: <code className="text-cyan-300">{inspectMediaResult.file_name}</code>
                </div>
              )}

              {inspectMediaItem?.media_url && (
                <div className="rounded-lg overflow-hidden border border-white/10 max-h-64 flex items-center justify-center bg-black">
                  <img 
                    src={inspectMediaItem.media_url} 
                    alt="Inspection preview" 
                    className="max-h-64 object-contain"
                  />
                </div>
              )}

              <div className="p-3 bg-cyan-500/10 border border-cyan-500/20 rounded-lg text-xs text-cyan-300">
                Confidence: {(inspectMediaResult.confidence * 100).toFixed(1)}% • 
                Status: {inspectMediaResult.is_flagged ? '⚠️ Flagged for Narcotics Evidence' : '✓ Normal Visual Content'}
              </div>

              {getTelegramUrl(inspectMediaItem) && (
                <div className="p-3 bg-white/5 border border-white/10 rounded-lg flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-gray-400">Telegram Source Link</div>
                    <div className="text-xs font-mono text-cyan-300 truncate mt-0.5">
                      {getTelegramUrl(inspectMediaItem)}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => window.open(getTelegramUrl(inspectMediaItem)!, '_blank')}
                    className="border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/20 text-xs shrink-0"
                  >
                    <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                    Open Telegram Post
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="py-6 text-center text-gray-400">
              No media inspection data returned.
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowMediaDialog(false)}>
              Close
            </Button>
            {getTelegramUrl(inspectMediaItem) && (
              <Button 
                variant="outline" 
                onClick={() => window.open(getTelegramUrl(inspectMediaItem)!, '_blank')}
                className="border-blue-500/40 text-blue-300 hover:bg-blue-500/20"
              >
                <ExternalLink className="h-4 w-4 mr-1.5" />
                View on Telegram
              </Button>
            )}
            {activeCase && inspectMediaItem && (
              <Button 
                onClick={() => {
                  handleLinkHitToCase(inspectMediaItem)
                  setShowMediaDialog(false)
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <FolderPlus className="h-4 w-4 mr-1.5" />
                Attach as Case Evidence
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Content Detail Dialog */}
      <Dialog open={showContentDialog} onOpenChange={setShowContentDialog}>
        <DialogContent className="bg-black border-white/20 max-w-3xl text-white">
          <DialogHeader>
            <DialogTitle>Content Intelligence Report</DialogTitle>
          </DialogHeader>
          {selectedContent && (
            <div className="space-y-4">
              <div className="flex gap-2 items-center">
                {getThreatBadge(selectedContent.suspicion_score, selectedContent.risk_level)}
                <Badge variant="outline" className={getPlatformColor(selectedContent.platform)}>
                  {selectedContent.platform}
                </Badge>
                {selectedContent.intent && (
                  <Badge variant="outline" className="border-purple-500/50 text-purple-300">
                    Intent: {selectedContent.intent}
                  </Badge>
                )}
              </div>

              <div>
                <Label className="text-gray-400">Message Text</Label>
                <div className="bg-white/5 p-4 rounded-lg text-white mt-1 text-sm font-sans">
                  {selectedContent.text}
                </div>
              </div>

              <div>
                <Label className="text-gray-400">Matched Slang / Threat Keywords</Label>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {selectedContent.keywordMatches?.map((kw: string, i: number) => (
                    <Badge key={i} variant="outline" className="text-red-400 border-red-500/40 bg-red-500/10">
                      {kw}
                    </Badge>
                  ))}
                </div>
              </div>

              {getTelegramUrl(selectedContent) && (
                <div className="p-3.5 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <Label className="text-blue-300 text-xs font-semibold uppercase tracking-wider">
                        Telegram Post Direct URL
                      </Label>
                      <div className="text-sm font-mono text-cyan-300 truncate mt-1 select-all">
                        {getTelegramUrl(selectedContent)}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => window.open(getTelegramUrl(selectedContent)!, '_blank')}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs shrink-0"
                    >
                      <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                      Inspect on Telegram
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowContentDialog(false)}>
              Close
            </Button>
            {getTelegramUrl(selectedContent) && (
              <Button 
                variant="outline" 
                onClick={() => window.open(getTelegramUrl(selectedContent)!, '_blank')}
                className="border-blue-500/40 text-blue-300 hover:bg-blue-500/20"
              >
                <ExternalLink className="h-4 w-4 mr-1.5" />
                Inspect on Telegram
              </Button>
            )}
            {activeCase && selectedContent && (
              <Button 
                onClick={() => {
                  handleLinkHitToCase(selectedContent)
                  setShowContentDialog(false)
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <FolderPlus className="h-4 w-4 mr-1.5" />
                Link to Case #{activeCase.id}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent className="bg-black border-white/20">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Delete scraped intelligence?</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400">
              This action cannot be undone. This will permanently remove the item from the database.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteTarget && handleDeleteContent(deleteTarget.id)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
