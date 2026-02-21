'use client'

import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { callAIAgent, uploadFiles, AIAgentResponse } from '@/lib/aiAgent'
import { uploadAndTrainDocument, getDocuments, deleteDocuments } from '@/lib/ragKnowledgeBase'
import {
  FiUpload, FiCalendar, FiBarChart2, FiSettings, FiClock, FiBookOpen,
  FiTarget, FiTrendingUp, FiCheckCircle, FiAlertTriangle, FiExternalLink,
  FiTrash2, FiFile, FiX, FiChevronRight, FiSend, FiPlay, FiAward,
  FiZap, FiRefreshCw
} from 'react-icons/fi'
import { HiOutlineAcademicCap, HiOutlineDocumentText, HiOutlineLightBulb } from 'react-icons/hi'
import { BsStars, BsCalendarCheck, BsGraphUp, BsClockHistory } from 'react-icons/bs'

// ─── Constants ───────────────────────────────────────────────────────────────
const RAG_ID = '699964c23dc9e9e52826cd78'
const MANAGER_AGENT_ID = '6999650b0fc64800c899bc78'
const CALENDAR_AGENT_ID = '699965351b86f70befdb2455'
const PROGRESS_AGENT_ID = '69996549a63b170a3b8171a9'

// ─── Theme Colors ────────────────────────────────────────────────────────────
const theme = {
  bg: 'hsl(160,30%,4%)',
  fg: 'hsl(160,20%,95%)',
  card: 'hsl(160,30%,6%)',
  cardFg: 'hsl(160,20%,95%)',
  popover: 'hsl(160,30%,9%)',
  primary: 'hsl(160,20%,95%)',
  primaryFg: 'hsl(160,30%,10%)',
  secondary: 'hsl(160,25%,12%)',
  secondaryFg: 'hsl(160,20%,95%)',
  accent: 'hsl(160,70%,40%)',
  accentFg: 'hsl(160,20%,98%)',
  muted: 'hsl(160,22%,15%)',
  mutedFg: 'hsl(160,15%,60%)',
  border: 'hsl(160,22%,15%)',
  input: 'hsl(160,22%,20%)',
  ring: 'hsl(160,70%,40%)',
  destructive: 'hsl(0,63%,31%)',
  sidebarBg: 'hsl(160,30%,5%)',
  sidebarBorder: 'hsl(160,22%,12%)',
  sidebarPrimary: 'hsl(160,70%,40%)',
  chart1: 'hsl(160,75%,50%)',
  chart2: 'hsl(142,65%,45%)',
  chart3: 'hsl(180,55%,50%)',
}

// ─── Types ───────────────────────────────────────────────────────────────────
interface Deadline {
  id: string
  subject: string
  date: string
  type: 'Assignment' | 'Exam' | 'Project'
}

interface UploadedFileInfo {
  name: string
  size: number
  type: string
  ragUploaded: boolean
  assetId?: string
}

interface StudySession {
  start_time: string
  end_time: string
  topic: string
  subject: string
  session_type: string
  difficulty: number
  priority: string
  notes?: string
}

interface ScheduleDay {
  day: string
  sessions: StudySession[]
}

interface MaterialItem {
  title: string
  type: string
  subject: string
  key_concepts: string[]
  difficulty: number
  estimated_hours: number
  deadline: string
  priority: string
}

interface ResourceItem {
  topic: string
  title: string
  url: string
  type: string
  source: string
  description: string
}

interface TopicCluster {
  cluster_name: string
  topics: string[]
}

interface StudyPlanData {
  study_plan_summary: string
  materials_analysis: {
    materials: MaterialItem[]
    total_study_hours: number
    topic_clusters: TopicCluster[]
  }
  weekly_schedule: ScheduleDay[]
  resources: ResourceItem[]
  total_sessions: number
  total_study_hours: number
  urgent_items: string[]
  recommendations: string[]
}

interface CalendarSyncData {
  calendar_sync: {
    events_created: number
    calendar_name: string
    events: { title: string; date: string; start_time: string; end_time: string; status: string }[]
  }
  teams_notification: {
    messages_sent: number
    channel_name: string
    team_name: string
    status: string
  }
  summary: string
  success: boolean
}

interface ProgressData {
  overall_completion: number
  subject_progress: { subject: string; completed: number; total: number; percentage: number; status: string }[]
  study_streak: number
  at_risk_deadlines: { subject: string; deadline: string; completion_percentage: number; sessions_remaining: number; risk_level: string }[]
  insights: string
  motivational_message: string
  schedule_adjustments: { action: string; subject: string; reason: string }[]
  summary: string
}

interface AppSettings {
  calendarName: string
  teamName: string
  channelName: string
  timeWindows: string[]
  sessionDuration: number
  breakDuration: number
}

// ─── Helper Functions ────────────────────────────────────────────────────────
function generateId(): string {
  return Math.random().toString(36).substring(2, 10)
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

function getDifficultyColor(d: number): string {
  if (d <= 2) return theme.chart2
  if (d <= 3) return 'hsl(45,80%,50%)'
  return 'hsl(0,70%,55%)'
}

function getPriorityColor(p: string): string {
  const lower = (p || '').toLowerCase()
  if (lower === 'urgent' || lower === 'critical') return 'hsl(0,70%,55%)'
  if (lower === 'high') return 'hsl(30,80%,55%)'
  return theme.chart2
}

function getStatusColor(s: string): string {
  const lower = (s || '').toLowerCase()
  if (lower.includes('risk') || lower === 'behind') return 'hsl(0,70%,55%)'
  if (lower.includes('track') || lower === 'on_track') return theme.chart2
  return 'hsl(45,80%,50%)'
}

function getFileIcon(type: string): string {
  if (type.includes('pdf')) return 'PDF'
  if (type.includes('word') || type.includes('docx')) return 'DOC'
  return 'TXT'
}

// ─── Main Page Component ─────────────────────────────────────────────────────
export default function StudyFlowAI() {
  // Navigation
  const [activeTab, setActiveTab] = useState<'dashboard' | 'progress' | 'settings'>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(true)

  // Dashboard state
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFileInfo[]>([])
  const [assetIds, setAssetIds] = useState<string[]>([])
  const [deadlines, setDeadlines] = useState<Deadline[]>([])
  const [newDeadline, setNewDeadline] = useState({ subject: '', date: '', type: 'Assignment' as const })
  const [studyPlan, setStudyPlan] = useState<StudyPlanData | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generateError, setGenerateError] = useState<string | null>(null)

  // Sync state
  const [syncResult, setSyncResult] = useState<CalendarSyncData | null>(null)
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [showSyncForm, setShowSyncForm] = useState(false)

  // Progress state
  const [progressData, setProgressData] = useState<ProgressData | null>(null)
  const [isUpdatingProgress, setIsUpdatingProgress] = useState(false)
  const [progressError, setProgressError] = useState<string | null>(null)
  const [completedSessions, setCompletedSessions] = useState<Set<string>>(new Set())

  // Settings
  const [settings, setSettings] = useState<AppSettings>({
    calendarName: 'primary',
    teamName: '',
    channelName: '',
    timeWindows: ['Morning', 'Afternoon'],
    sessionDuration: 50,
    breakDuration: 10,
  })
  const [settingsSaved, setSettingsSaved] = useState(false)

  // KB documents
  const [kbDocuments, setKbDocuments] = useState<any[]>([])
  const [isLoadingDocs, setIsLoadingDocs] = useState(false)

  // File upload ref
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadStatus, setUploadStatus] = useState<string | null>(null)

  // ─── Load persisted state ──────────────────────────────────────────────────
  useEffect(() => {
    try {
      const savedSessions = localStorage.getItem('sf_completedSessions')
      if (savedSessions) setCompletedSessions(new Set(JSON.parse(savedSessions)))
      const savedSettings = localStorage.getItem('sf_settings')
      if (savedSettings) setSettings(JSON.parse(savedSettings))
      const savedPlan = localStorage.getItem('sf_studyPlan')
      if (savedPlan) setStudyPlan(JSON.parse(savedPlan))
      const savedProgress = localStorage.getItem('sf_progressData')
      if (savedProgress) setProgressData(JSON.parse(savedProgress))
    } catch {}
  }, [])

  // Persist completed sessions
  useEffect(() => {
    localStorage.setItem('sf_completedSessions', JSON.stringify(Array.from(completedSessions)))
  }, [completedSessions])

  // Persist study plan
  useEffect(() => {
    if (studyPlan) localStorage.setItem('sf_studyPlan', JSON.stringify(studyPlan))
  }, [studyPlan])

  // Persist progress
  useEffect(() => {
    if (progressData) localStorage.setItem('sf_progressData', JSON.stringify(progressData))
  }, [progressData])

  // ─── File Upload Handlers ─────────────────────────────────────────────────
  const handleFiles = useCallback(async (files: FileList | File[]) => {
    const fileArray = Array.from(files)
    const validTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']
    const validFiles = fileArray.filter(f => validTypes.includes(f.type))

    if (validFiles.length === 0) {
      setUploadStatus('No valid files. Supported: PDF, DOCX, TXT')
      return
    }

    setIsUploading(true)
    setUploadStatus(`Uploading ${validFiles.length} file(s)...`)

    const newFileInfos: UploadedFileInfo[] = []
    const newAssetIds: string[] = []

    for (const file of validFiles) {
      try {
        // Upload to RAG knowledge base
        const ragResult = await uploadAndTrainDocument(RAG_ID, file)

        // Upload as asset for agent
        const assetResult = await uploadFiles(file)
        const aId = assetResult.success && assetResult.asset_ids?.length > 0 ? assetResult.asset_ids[0] : undefined

        newFileInfos.push({
          name: file.name,
          size: file.size,
          type: file.type,
          ragUploaded: ragResult.success,
          assetId: aId,
        })

        if (aId) newAssetIds.push(aId)
      } catch {
        newFileInfos.push({
          name: file.name,
          size: file.size,
          type: file.type,
          ragUploaded: false,
        })
      }
    }

    setUploadedFiles(prev => [...prev, ...newFileInfos])
    setAssetIds(prev => [...prev, ...newAssetIds])
    setIsUploading(false)
    setUploadStatus(`${newFileInfos.filter(f => f.ragUploaded).length}/${validFiles.length} files uploaded successfully`)
    setTimeout(() => setUploadStatus(null), 4000)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    if (e.dataTransfer.files.length > 0) handleFiles(e.dataTransfer.files)
  }, [handleFiles])

  const removeFile = (index: number) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== index))
  }

  // ─── Deadline Handlers ────────────────────────────────────────────────────
  const addDeadline = () => {
    if (!newDeadline.subject || !newDeadline.date) return
    setDeadlines(prev => [...prev, { ...newDeadline, id: generateId() }])
    setNewDeadline({ subject: '', date: '', type: 'Assignment' })
  }

  const removeDeadline = (id: string) => {
    setDeadlines(prev => prev.filter(d => d.id !== id))
  }

  // ─── Generate Study Plan ──────────────────────────────────────────────────
  const generatePlan = async () => {
    if (uploadedFiles.length === 0 && deadlines.length === 0) {
      setGenerateError('Please upload study materials or add deadlines first.')
      return
    }

    setIsGenerating(true)
    setGenerateError(null)

    const message = `Analyze the following study materials and create a comprehensive, deadline-driven study plan.

Materials uploaded: ${uploadedFiles.map(f => f.name).join(', ')}

Deadlines:
${deadlines.map(d => `- ${d.subject}: ${d.date} (${d.type})`).join('\n')}

Student Preferences:
- Preferred session duration: ${settings.sessionDuration} minutes
- Break duration: ${settings.breakDuration} minutes
- Preferred time windows: ${settings.timeWindows.join(', ')}

Please prioritize urgent assignments first, then fill remaining time with other study tasks. Create a weekly timetable and find relevant supplementary resources for each topic.`

    try {
      const result: AIAgentResponse = await callAIAgent(message, MANAGER_AGENT_ID, {
        assets: assetIds.length > 0 ? assetIds : undefined,
      })

      if (result.success) {
        const data = result.response?.result
        if (data && typeof data === 'object') {
          setStudyPlan(data as StudyPlanData)
        } else {
          setGenerateError('Received unexpected response format from agent.')
        }
      } else {
        setGenerateError(result.error || 'Failed to generate study plan.')
      }
    } catch (err: any) {
      setGenerateError(err.message || 'Network error while generating plan.')
    }

    setIsGenerating(false)
  }

  // ─── Sync to Calendar & Teams ─────────────────────────────────────────────
  const syncCalendarTeams = async () => {
    if (!studyPlan) return
    setIsSyncing(true)
    setSyncError(null)

    const scheduleJson = JSON.stringify(studyPlan.weekly_schedule || [])

    const message = `Sync the following study schedule to Google Calendar and send reminders via Microsoft Teams.

Calendar: "${settings.calendarName}"
Teams Team: "${settings.teamName}"
Teams Channel: "${settings.channelName}"

Study Schedule:
${scheduleJson}

For each session, create a calendar event with the topic as the title, include difficulty and priority in the description. Send a summary message to the Teams channel with the complete weekly schedule.`

    try {
      const result = await callAIAgent(message, CALENDAR_AGENT_ID)

      if (result.success) {
        const data = result.response?.result
        if (data && typeof data === 'object') {
          setSyncResult(data as CalendarSyncData)
          setShowSyncForm(false)
        } else {
          setSyncError('Unexpected response format.')
        }
      } else {
        setSyncError(result.error || 'Failed to sync.')
      }
    } catch (err: any) {
      setSyncError(err.message || 'Network error.')
    }

    setIsSyncing(false)
  }

  // ─── Update Progress ──────────────────────────────────────────────────────
  const toggleSession = (sessionKey: string) => {
    setCompletedSessions(prev => {
      const next = new Set(prev)
      if (next.has(sessionKey)) next.delete(sessionKey)
      else next.add(sessionKey)
      return next
    })
  }

  const calculateStreak = (): number => {
    return completedSessions.size > 0 ? Math.min(completedSessions.size, 30) : 0
  }

  const updateProgress = async () => {
    if (!studyPlan) return
    setIsUpdatingProgress(true)
    setProgressError(null)

    const sessions = (Array.isArray(studyPlan.weekly_schedule) ? studyPlan.weekly_schedule : []).flatMap((day: ScheduleDay) =>
      (Array.isArray(day.sessions) ? day.sessions : []).map((s: StudySession) => ({
        topic: s.topic,
        subject: s.subject,
        day: day.day,
        start_time: s.start_time,
        end_time: s.end_time,
        difficulty: s.difficulty,
        priority: s.priority,
        completed: completedSessions.has(`${day.day}-${s.start_time}-${s.topic}`),
      }))
    )

    const totalSessions = sessions.length
    const completedCount = sessions.filter(s => s.completed).length

    const message = `Analyze the following study progress and provide insights:

Total Sessions: ${totalSessions}
Completed: ${completedCount}
Study Streak: ${calculateStreak()} days

Session Details:
${JSON.stringify(sessions, null, 2)}

Deadlines:
${deadlines.map(d => `- ${d.subject}: ${d.date} (${d.type})`).join('\n')}

Provide overall completion percentage, per-subject progress, identify at-risk deadlines, give motivational insights, and suggest schedule adjustments.`

    try {
      const result = await callAIAgent(message, PROGRESS_AGENT_ID)

      if (result.success) {
        const data = result.response?.result
        if (data && typeof data === 'object') {
          setProgressData(data as ProgressData)
        } else {
          setProgressError('Unexpected response format.')
        }
      } else {
        setProgressError(result.error || 'Failed to update progress.')
      }
    } catch (err: any) {
      setProgressError(err.message || 'Network error.')
    }

    setIsUpdatingProgress(false)
  }

  // ─── Settings Handlers ────────────────────────────────────────────────────
  const saveSettings = () => {
    localStorage.setItem('sf_settings', JSON.stringify(settings))
    setSettingsSaved(true)
    setTimeout(() => setSettingsSaved(false), 3000)
  }

  const toggleTimeWindow = (window: string) => {
    setSettings(prev => ({
      ...prev,
      timeWindows: prev.timeWindows.includes(window)
        ? prev.timeWindows.filter(w => w !== window)
        : [...prev.timeWindows, window],
    }))
  }

  // ─── Load KB Documents ────────────────────────────────────────────────────
  const loadKbDocs = async () => {
    setIsLoadingDocs(true)
    try {
      const result = await getDocuments(RAG_ID)
      if (result.success && Array.isArray(result.documents)) {
        setKbDocuments(result.documents)
      }
    } catch {}
    setIsLoadingDocs(false)
  }

  const deleteKbDoc = async (fileName: string) => {
    try {
      await deleteDocuments(RAG_ID, [fileName])
      setKbDocuments(prev => prev.filter(d => d.fileName !== fileName))
    } catch {}
  }

  useEffect(() => {
    if (activeTab === 'settings') loadKbDocs()
  }, [activeTab])

  // ─── Computed values ──────────────────────────────────────────────────────
  const allSessions = useMemo(() => {
    if (!studyPlan || !Array.isArray(studyPlan.weekly_schedule)) return []
    return studyPlan.weekly_schedule.flatMap((day: ScheduleDay) =>
      (Array.isArray(day.sessions) ? day.sessions : []).map((s: StudySession) => ({
        ...s,
        day: day.day,
        key: `${day.day}-${s.start_time}-${s.topic}`,
      }))
    )
  }, [studyPlan])

  const completionPercent = useMemo(() => {
    if (allSessions.length === 0) return 0
    return Math.round((completedSessions.size / allSessions.length) * 100)
  }, [allSessions, completedSessions])

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={{ background: theme.bg, color: theme.fg, minHeight: '100vh', display: 'flex', fontFamily: "'Work Sans', 'Segoe UI', sans-serif", letterSpacing: '-0.01em', lineHeight: 1.5 }}>
      {/* ── Sidebar ─────────────────────────────────────────── */}
      <aside
        style={{
          width: sidebarOpen ? 240 : 60,
          background: theme.sidebarBg,
          borderRight: `1px solid ${theme.sidebarBorder}`,
          display: 'flex',
          flexDirection: 'column',
          transition: 'width 0.3s ease',
          flexShrink: 0,
          overflow: 'hidden',
        }}
      >
        {/* Logo */}
        <div
          style={{ padding: sidebarOpen ? '20px 20px 16px' : '20px 12px 16px', display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
          onClick={() => setSidebarOpen(prev => !prev)}
        >
          <div style={{ background: theme.accent, borderRadius: 10, width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <HiOutlineAcademicCap size={22} color={theme.primaryFg} />
          </div>
          {sidebarOpen && (
            <span style={{ fontWeight: 700, fontSize: 18, color: theme.fg, whiteSpace: 'nowrap' }}>StudyFlow AI</span>
          )}
        </div>

        {/* Nav Items */}
        <nav style={{ flex: 1, padding: '8px 8px' }}>
          {[
            { id: 'dashboard' as const, label: 'Dashboard', icon: FiBookOpen },
            { id: 'progress' as const, label: 'Progress', icon: FiBarChart2 },
            { id: 'settings' as const, label: 'Settings', icon: FiSettings },
          ].map(item => {
            const isActive = activeTab === item.id
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  width: '100%',
                  padding: sidebarOpen ? '10px 14px' : '10px 12px',
                  marginBottom: 4,
                  borderRadius: 10,
                  border: 'none',
                  cursor: 'pointer',
                  background: isActive ? theme.sidebarPrimary + '22' : 'transparent',
                  color: isActive ? theme.sidebarPrimary : theme.mutedFg,
                  fontSize: 14,
                  fontWeight: isActive ? 600 : 400,
                  transition: 'all 0.2s',
                  justifyContent: sidebarOpen ? 'flex-start' : 'center',
                  fontFamily: 'inherit',
                }}
              >
                <item.icon size={20} />
                {sidebarOpen && <span>{item.label}</span>}
              </button>
            )
          })}
        </nav>

        {/* Footer */}
        {sidebarOpen && (
          <div style={{ padding: '16px 20px', borderTop: `1px solid ${theme.sidebarBorder}`, fontSize: 11, color: theme.mutedFg }}>
            Powered by Lyzr AI
          </div>
        )}
      </aside>

      {/* ── Main Content ────────────────────────────────────── */}
      <main style={{ flex: 1, overflow: 'auto', minWidth: 0 }}>
        {/* Header */}
        <header style={{ padding: '16px 32px', borderBottom: `1px solid ${theme.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>
              {activeTab === 'dashboard' && 'Dashboard'}
              {activeTab === 'progress' && 'Progress Tracker'}
              {activeTab === 'settings' && 'Settings'}
            </h1>
            <p style={{ fontSize: 13, color: theme.mutedFg, margin: 0 }}>
              {activeTab === 'dashboard' && 'Upload materials, generate study plans, and sync schedules'}
              {activeTab === 'progress' && 'Track your study progress and get AI-powered insights'}
              {activeTab === 'settings' && 'Configure your calendar, Teams, and study preferences'}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 36, height: 36, borderRadius: '50%', background: theme.accent, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <HiOutlineAcademicCap size={18} color={theme.primaryFg} />
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div style={{ padding: '24px 32px' }}>
          {/* ═══════════ DASHBOARD ═══════════ */}
          {activeTab === 'dashboard' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 2fr) minmax(400px, 3fr)', gap: 24 }}>
              {/* Left Panel - Upload & Input */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                {/* File Upload Dropzone */}
                <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                  <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <FiUpload size={16} style={{ color: theme.accent }} />
                    Upload Study Materials
                  </h3>
                  <div
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    style={{
                      border: `2px dashed ${isDragging ? theme.accent : theme.border}`,
                      borderRadius: 10,
                      padding: '28px 16px',
                      textAlign: 'center',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      background: isDragging ? theme.accent + '10' : 'transparent',
                    }}
                  >
                    <FiUpload size={28} style={{ color: theme.mutedFg, marginBottom: 8 }} />
                    <p style={{ fontSize: 13, color: theme.mutedFg, margin: 0 }}>
                      Drag & drop files here or click to browse
                    </p>
                    <p style={{ fontSize: 11, color: theme.mutedFg, margin: '4px 0 0', opacity: 0.7 }}>
                      PDF, DOCX, TXT supported
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                      style={{ display: 'none' }}
                      onChange={(e) => e.target.files && handleFiles(e.target.files)}
                    />
                  </div>

                  {/* Upload Status */}
                  {(isUploading || uploadStatus) && (
                    <div style={{ marginTop: 10, fontSize: 12, color: isUploading ? theme.accent : theme.mutedFg, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {isUploading && <FiRefreshCw size={12} style={{ animation: 'spin 1s linear infinite' }} />}
                      {uploadStatus || 'Uploading...'}
                    </div>
                  )}

                  {/* File List */}
                  {uploadedFiles.length > 0 && (
                    <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {uploadedFiles.map((file, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', background: theme.secondary, borderRadius: 8, fontSize: 12 }}>
                          <span style={{ background: theme.accent + '30', color: theme.accent, padding: '2px 6px', borderRadius: 4, fontWeight: 600, fontSize: 10, fontFamily: 'monospace' }}>
                            {getFileIcon(file.type)}
                          </span>
                          <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.name}</span>
                          <span style={{ color: theme.mutedFg, fontSize: 10 }}>{formatFileSize(file.size)}</span>
                          {file.ragUploaded && <FiCheckCircle size={12} style={{ color: theme.chart2 }} />}
                          <button onClick={() => removeFile(i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: theme.mutedFg, padding: 2, display: 'flex' }}>
                            <FiX size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Deadline Input Form */}
                <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                  <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <FiCalendar size={16} style={{ color: theme.accent }} />
                    Deadlines & Exams
                  </h3>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <input
                      type="text"
                      placeholder="Subject name"
                      value={newDeadline.subject}
                      onChange={e => setNewDeadline(p => ({ ...p, subject: e.target.value }))}
                      style={{
                        background: theme.input,
                        border: `1px solid ${theme.border}`,
                        borderRadius: 8,
                        padding: '8px 12px',
                        color: theme.fg,
                        fontSize: 13,
                        outline: 'none',
                        fontFamily: 'inherit',
                      }}
                    />
                    <input
                      type="date"
                      value={newDeadline.date}
                      onChange={e => setNewDeadline(p => ({ ...p, date: e.target.value }))}
                      style={{
                        background: theme.input,
                        border: `1px solid ${theme.border}`,
                        borderRadius: 8,
                        padding: '8px 12px',
                        color: theme.fg,
                        fontSize: 13,
                        outline: 'none',
                        fontFamily: 'inherit',
                        colorScheme: 'dark',
                      }}
                    />
                    <select
                      value={newDeadline.type}
                      onChange={e => setNewDeadline(p => ({ ...p, type: e.target.value as any }))}
                      style={{
                        background: theme.input,
                        border: `1px solid ${theme.border}`,
                        borderRadius: 8,
                        padding: '8px 12px',
                        color: theme.fg,
                        fontSize: 13,
                        outline: 'none',
                        fontFamily: 'inherit',
                      }}
                    >
                      <option value="Assignment">Assignment</option>
                      <option value="Exam">Exam</option>
                      <option value="Project">Project</option>
                    </select>
                    <button
                      onClick={addDeadline}
                      disabled={!newDeadline.subject || !newDeadline.date}
                      style={{
                        background: theme.secondary,
                        color: theme.fg,
                        border: `1px solid ${theme.border}`,
                        borderRadius: 8,
                        padding: '8px 12px',
                        cursor: newDeadline.subject && newDeadline.date ? 'pointer' : 'not-allowed',
                        fontSize: 13,
                        fontWeight: 600,
                        opacity: newDeadline.subject && newDeadline.date ? 1 : 0.5,
                        fontFamily: 'inherit',
                      }}
                    >
                      Add Deadline
                    </button>
                  </div>

                  {deadlines.length > 0 && (
                    <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {deadlines.map(d => (
                        <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', background: theme.secondary, borderRadius: 8, fontSize: 12 }}>
                          <span style={{ background: d.type === 'Exam' ? 'hsl(0,60%,40%)' : d.type === 'Project' ? 'hsl(200,60%,40%)' : theme.accent, color: '#fff', padding: '2px 6px', borderRadius: 4, fontWeight: 600, fontSize: 10 }}>
                            {d.type}
                          </span>
                          <span style={{ flex: 1 }}>{d.subject}</span>
                          <span style={{ color: theme.mutedFg }}>{d.date}</span>
                          <button onClick={() => removeDeadline(d.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: theme.mutedFg, padding: 2, display: 'flex' }}>
                            <FiX size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Generate Button */}
                <button
                  onClick={generatePlan}
                  disabled={isGenerating}
                  style={{
                    background: theme.accent,
                    color: theme.primaryFg,
                    border: 'none',
                    borderRadius: 10,
                    padding: '14px 20px',
                    cursor: isGenerating ? 'wait' : 'pointer',
                    fontSize: 15,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 10,
                    fontFamily: 'inherit',
                    transition: 'all 0.2s',
                    opacity: isGenerating ? 0.7 : 1,
                    boxShadow: '0 4px 16px hsla(160,70%,40%,0.25)',
                  }}
                >
                  {isGenerating ? (
                    <>
                      <FiRefreshCw size={18} style={{ animation: 'spin 1s linear infinite' }} />
                      Generating Study Plan...
                    </>
                  ) : (
                    <>
                      <BsStars size={18} />
                      Generate Study Plan
                    </>
                  )}
                </button>

                {generateError && (
                  <div style={{ background: theme.destructive + '20', border: `1px solid ${theme.destructive}`, borderRadius: 8, padding: '10px 14px', fontSize: 12, color: 'hsl(0,80%,70%)' }}>
                    <FiAlertTriangle size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                    {generateError}
                  </div>
                )}
              </div>

              {/* Right Panel - Study Plan Display */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                {isGenerating ? (
                  /* Loading Skeleton */
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {[1, 2, 3, 4].map(i => (
                      <div key={i} style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                        <div style={{ height: 16, width: '40%', background: theme.muted, borderRadius: 6, marginBottom: 12, animation: 'pulse 1.5s infinite' }} />
                        <div style={{ height: 12, width: '80%', background: theme.muted, borderRadius: 4, marginBottom: 8, animation: 'pulse 1.5s infinite', animationDelay: '0.2s' }} />
                        <div style={{ height: 12, width: '60%', background: theme.muted, borderRadius: 4, animation: 'pulse 1.5s infinite', animationDelay: '0.4s' }} />
                      </div>
                    ))}
                  </div>
                ) : !studyPlan ? (
                  /* Empty State */
                  <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: '60px 40px', textAlign: 'center' }}>
                    <HiOutlineDocumentText size={48} style={{ color: theme.mutedFg, marginBottom: 16 }} />
                    <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>No Study Plan Yet</h3>
                    <p style={{ fontSize: 13, color: theme.mutedFg, maxWidth: 360, margin: '0 auto' }}>
                      Upload your study materials and add deadlines, then click "Generate Study Plan" to get a personalized, AI-powered study schedule.
                    </p>
                  </div>
                ) : (
                  /* Study Plan Content */
                  <>
                    {/* Summary Card */}
                    <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                      <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <BsStars size={16} style={{ color: theme.accent }} />
                        Study Plan Summary
                      </h3>
                      <p style={{ fontSize: 13, color: theme.mutedFg, lineHeight: 1.6, margin: 0 }}>
                        {studyPlan.study_plan_summary || 'Your personalized study plan has been generated.'}
                      </p>
                      <div style={{ display: 'flex', gap: 16, marginTop: 14 }}>
                        <div style={{ background: theme.secondary, borderRadius: 8, padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                          <FiClock size={14} style={{ color: theme.accent }} />
                          <span style={{ fontWeight: 600 }}>{studyPlan.total_study_hours || 0}</span>
                          <span style={{ color: theme.mutedFg }}>hours</span>
                        </div>
                        <div style={{ background: theme.secondary, borderRadius: 8, padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                          <FiTarget size={14} style={{ color: theme.accent }} />
                          <span style={{ fontWeight: 600 }}>{studyPlan.total_sessions || 0}</span>
                          <span style={{ color: theme.mutedFg }}>sessions</span>
                        </div>
                      </div>
                    </div>

                    {/* Urgent Items */}
                    {Array.isArray(studyPlan.urgent_items) && studyPlan.urgent_items.length > 0 && (
                      <div style={{ background: 'hsl(0,60%,15%)', border: '1px solid hsl(0,50%,30%)', borderRadius: 12, padding: '14px 18px' }}>
                        <h4 style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6, color: 'hsl(0,80%,70%)' }}>
                          <FiAlertTriangle size={14} />
                          Urgent Items
                        </h4>
                        <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: 'hsl(0,50%,80%)' }}>
                          {studyPlan.urgent_items.map((item, i) => (
                            <li key={i} style={{ marginBottom: 4 }}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Weekly Timetable */}
                    {Array.isArray(studyPlan.weekly_schedule) && studyPlan.weekly_schedule.length > 0 && (
                      <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                        <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                          <FiCalendar size={16} style={{ color: theme.accent }} />
                          Weekly Timetable
                        </h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                          {studyPlan.weekly_schedule.map((day: ScheduleDay, di: number) => (
                            <div key={di}>
                              <h4 style={{ fontSize: 13, fontWeight: 600, color: theme.accent, marginBottom: 8, textTransform: 'capitalize' }}>
                                {day.day}
                              </h4>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                {Array.isArray(day.sessions) && day.sessions.map((session: StudySession, si: number) => (
                                  <div key={si} style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 10,
                                    padding: '8px 12px',
                                    background: theme.secondary,
                                    borderRadius: 8,
                                    borderLeft: `3px solid ${getPriorityColor(session.priority)}`,
                                    fontSize: 12,
                                  }}>
                                    <div style={{ color: theme.mutedFg, fontSize: 11, fontFamily: 'monospace', minWidth: 90 }}>
                                      {session.start_time} - {session.end_time}
                                    </div>
                                    <div style={{ flex: 1 }}>
                                      <div style={{ fontWeight: 600, fontSize: 13 }}>{session.topic}</div>
                                      <div style={{ color: theme.mutedFg, fontSize: 11 }}>{session.subject}</div>
                                    </div>
                                    <span style={{
                                      background: getDifficultyColor(session.difficulty) + '25',
                                      color: getDifficultyColor(session.difficulty),
                                      padding: '2px 7px',
                                      borderRadius: 4,
                                      fontSize: 10,
                                      fontWeight: 600,
                                    }}>
                                      {session.difficulty <= 2 ? 'Easy' : session.difficulty <= 3 ? 'Medium' : 'Hard'}
                                    </span>
                                    <span style={{
                                      background: theme.muted,
                                      color: theme.mutedFg,
                                      padding: '2px 7px',
                                      borderRadius: 4,
                                      fontSize: 10,
                                    }}>
                                      {session.session_type}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Materials Analysis */}
                    {studyPlan.materials_analysis && Array.isArray(studyPlan.materials_analysis.materials) && studyPlan.materials_analysis.materials.length > 0 && (
                      <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                        <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                          <HiOutlineDocumentText size={16} style={{ color: theme.accent }} />
                          Materials Analysis
                        </h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                          {studyPlan.materials_analysis.materials.map((mat: MaterialItem, i: number) => (
                            <div key={i} style={{ padding: '12px 14px', background: theme.secondary, borderRadius: 8 }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                                <span style={{ fontWeight: 600, fontSize: 13 }}>{mat.title}</span>
                                <span style={{ background: getPriorityColor(mat.priority) + '25', color: getPriorityColor(mat.priority), padding: '2px 7px', borderRadius: 4, fontSize: 10, fontWeight: 600 }}>
                                  {mat.priority}
                                </span>
                              </div>
                              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                                <span style={{ background: theme.muted, color: theme.mutedFg, padding: '2px 6px', borderRadius: 4, fontSize: 10 }}>{mat.type}</span>
                                <span style={{ background: theme.muted, color: theme.mutedFg, padding: '2px 6px', borderRadius: 4, fontSize: 10 }}>{mat.subject}</span>
                                <span style={{ color: theme.mutedFg, fontSize: 10, display: 'flex', alignItems: 'center', gap: 3 }}>
                                  <FiClock size={10} /> {mat.estimated_hours}h
                                </span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 6 }}>
                                <span style={{ fontSize: 10, color: theme.mutedFg }}>Difficulty:</span>
                                {[1, 2, 3, 4, 5].map(n => (
                                  <div key={n} style={{
                                    width: 16,
                                    height: 4,
                                    borderRadius: 2,
                                    background: n <= mat.difficulty ? getDifficultyColor(mat.difficulty) : theme.muted,
                                  }} />
                                ))}
                              </div>
                              {Array.isArray(mat.key_concepts) && mat.key_concepts.length > 0 && (
                                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                  {mat.key_concepts.slice(0, 5).map((c, ci) => (
                                    <span key={ci} style={{ background: theme.accent + '15', color: theme.accent, padding: '1px 6px', borderRadius: 4, fontSize: 10 }}>
                                      {c}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {mat.deadline && (
                                <div style={{ marginTop: 6, fontSize: 10, color: theme.mutedFg }}>
                                  Deadline: {mat.deadline}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                        {studyPlan.materials_analysis.total_study_hours > 0 && (
                          <div style={{ marginTop: 12, fontSize: 12, color: theme.mutedFg }}>
                            Total estimated study time: <strong style={{ color: theme.fg }}>{studyPlan.materials_analysis.total_study_hours} hours</strong>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Resource Suggestions */}
                    {Array.isArray(studyPlan.resources) && studyPlan.resources.length > 0 && (
                      <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                        <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                          <HiOutlineLightBulb size={16} style={{ color: theme.accent }} />
                          Recommended Resources
                        </h3>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
                          {studyPlan.resources.map((res: ResourceItem, i: number) => (
                            <div key={i} style={{ padding: '12px 14px', background: theme.secondary, borderRadius: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 }}>
                                <span style={{ fontWeight: 600, fontSize: 12, lineHeight: 1.4 }}>{res.title}</span>
                                {res.url && (
                                  <a href={res.url} target="_blank" rel="noopener noreferrer" style={{ color: theme.accent, flexShrink: 0 }}>
                                    <FiExternalLink size={12} />
                                  </a>
                                )}
                              </div>
                              <div style={{ display: 'flex', gap: 4 }}>
                                <span style={{ background: theme.accent + '20', color: theme.accent, padding: '1px 6px', borderRadius: 4, fontSize: 9, fontWeight: 600, textTransform: 'capitalize' }}>
                                  {res.type}
                                </span>
                                <span style={{ background: theme.muted, color: theme.mutedFg, padding: '1px 6px', borderRadius: 4, fontSize: 9 }}>
                                  {res.topic}
                                </span>
                              </div>
                              <p style={{ fontSize: 11, color: theme.mutedFg, margin: 0, lineHeight: 1.5 }}>{res.description}</p>
                              <span style={{ fontSize: 10, color: theme.mutedFg }}>Source: {res.source}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Recommendations */}
                    {Array.isArray(studyPlan.recommendations) && studyPlan.recommendations.length > 0 && (
                      <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                        <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                          <FiZap size={16} style={{ color: theme.accent }} />
                          Recommendations
                        </h3>
                        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: theme.mutedFg }}>
                          {studyPlan.recommendations.map((rec, i) => (
                            <li key={i} style={{ marginBottom: 6, lineHeight: 1.5 }}>{rec}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Sync to Calendar & Teams */}
                    {!syncResult ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {!showSyncForm ? (
                          <button
                            onClick={() => setShowSyncForm(true)}
                            style={{
                              background: theme.secondary,
                              color: theme.fg,
                              border: `1px solid ${theme.border}`,
                              borderRadius: 10,
                              padding: '12px 20px',
                              cursor: 'pointer',
                              fontSize: 14,
                              fontWeight: 600,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 8,
                              fontFamily: 'inherit',
                              transition: 'all 0.2s',
                            }}
                          >
                            <BsCalendarCheck size={16} />
                            Sync to Calendar & Teams
                          </button>
                        ) : (
                          <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                            <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                              <BsCalendarCheck size={16} style={{ color: theme.accent }} />
                              Sync Configuration
                            </h3>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                              <div>
                                <label style={{ fontSize: 11, color: theme.mutedFg, display: 'block', marginBottom: 4 }}>Google Calendar Name</label>
                                <input
                                  type="text"
                                  value={settings.calendarName}
                                  onChange={e => setSettings(p => ({ ...p, calendarName: e.target.value }))}
                                  placeholder="primary"
                                  style={{ width: '100%', background: theme.input, border: `1px solid ${theme.border}`, borderRadius: 8, padding: '8px 12px', color: theme.fg, fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }}
                                />
                              </div>
                              <div>
                                <label style={{ fontSize: 11, color: theme.mutedFg, display: 'block', marginBottom: 4 }}>Microsoft Teams - Team Name</label>
                                <input
                                  type="text"
                                  value={settings.teamName}
                                  onChange={e => setSettings(p => ({ ...p, teamName: e.target.value }))}
                                  placeholder="My Team"
                                  style={{ width: '100%', background: theme.input, border: `1px solid ${theme.border}`, borderRadius: 8, padding: '8px 12px', color: theme.fg, fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }}
                                />
                              </div>
                              <div>
                                <label style={{ fontSize: 11, color: theme.mutedFg, display: 'block', marginBottom: 4 }}>Microsoft Teams - Channel Name</label>
                                <input
                                  type="text"
                                  value={settings.channelName}
                                  onChange={e => setSettings(p => ({ ...p, channelName: e.target.value }))}
                                  placeholder="General"
                                  style={{ width: '100%', background: theme.input, border: `1px solid ${theme.border}`, borderRadius: 8, padding: '8px 12px', color: theme.fg, fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }}
                                />
                              </div>
                              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                                <button
                                  onClick={syncCalendarTeams}
                                  disabled={isSyncing}
                                  style={{
                                    flex: 1,
                                    background: theme.accent,
                                    color: theme.primaryFg,
                                    border: 'none',
                                    borderRadius: 8,
                                    padding: '10px 16px',
                                    cursor: isSyncing ? 'wait' : 'pointer',
                                    fontSize: 13,
                                    fontWeight: 600,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 6,
                                    fontFamily: 'inherit',
                                    opacity: isSyncing ? 0.7 : 1,
                                  }}
                                >
                                  {isSyncing ? <><FiRefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> Syncing...</> : <><FiSend size={14} /> Sync Now</>}
                                </button>
                                <button
                                  onClick={() => setShowSyncForm(false)}
                                  style={{
                                    background: theme.secondary,
                                    color: theme.fg,
                                    border: `1px solid ${theme.border}`,
                                    borderRadius: 8,
                                    padding: '10px 16px',
                                    cursor: 'pointer',
                                    fontSize: 13,
                                    fontFamily: 'inherit',
                                  }}
                                >
                                  Cancel
                                </button>
                              </div>
                              {syncError && (
                                <div style={{ fontSize: 12, color: 'hsl(0,80%,70%)', display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <FiAlertTriangle size={12} /> {syncError}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      /* Sync Success */
                      <div style={{ background: theme.accent + '15', border: `1px solid ${theme.accent}40`, borderRadius: 12, padding: '16px 20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                          <FiCheckCircle size={18} style={{ color: theme.chart2 }} />
                          <span style={{ fontWeight: 600, fontSize: 14 }}>Successfully Synced</span>
                        </div>
                        <p style={{ fontSize: 13, color: theme.mutedFg, margin: '0 0 10px' }}>{syncResult.summary}</p>
                        <div style={{ display: 'flex', gap: 16, fontSize: 12 }}>
                          <span>
                            <strong style={{ color: theme.accent }}>{syncResult.calendar_sync?.events_created || 0}</strong> calendar events created
                          </span>
                          <span>
                            <strong style={{ color: theme.accent }}>{syncResult.teams_notification?.messages_sent || 0}</strong> Teams messages sent
                          </span>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* ═══════════ PROGRESS ═══════════ */}
          {activeTab === 'progress' && (
            <div style={{ maxWidth: 800, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
              {!studyPlan ? (
                /* Empty State */
                <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: '60px 40px', textAlign: 'center' }}>
                  <FiBarChart2 size={48} style={{ color: theme.mutedFg, marginBottom: 16 }} />
                  <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>No Progress Data Yet</h3>
                  <p style={{ fontSize: 13, color: theme.mutedFg, maxWidth: 360, margin: '0 auto' }}>
                    Generate a study plan on the Dashboard first, then come back here to track your progress.
                  </p>
                  <button
                    onClick={() => setActiveTab('dashboard')}
                    style={{ marginTop: 16, background: theme.accent, color: theme.primaryFg, border: 'none', borderRadius: 8, padding: '10px 20px', cursor: 'pointer', fontSize: 13, fontWeight: 600, fontFamily: 'inherit' }}
                  >
                    Go to Dashboard
                  </button>
                </div>
              ) : (
                <>
                  {/* Top Stats Row */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
                    {/* Progress Ring */}
                    <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20, textAlign: 'center' }}>
                      <div style={{ position: 'relative', width: 100, height: 100, margin: '0 auto 10px' }}>
                        <svg width="100" height="100" viewBox="0 0 100 100">
                          <circle cx="50" cy="50" r="42" fill="none" stroke={theme.muted} strokeWidth="8" />
                          <circle
                            cx="50" cy="50" r="42" fill="none"
                            stroke={theme.accent}
                            strokeWidth="8"
                            strokeLinecap="round"
                            strokeDasharray={`${(progressData?.overall_completion ?? completionPercent) * 2.64} ${264 - (progressData?.overall_completion ?? completionPercent) * 2.64}`}
                            strokeDashoffset="66"
                            style={{ transition: 'stroke-dasharray 0.8s ease' }}
                          />
                        </svg>
                        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', fontSize: 22, fontWeight: 700 }}>
                          {progressData?.overall_completion ?? completionPercent}%
                        </div>
                      </div>
                      <div style={{ fontSize: 12, color: theme.mutedFg }}>Overall Completion</div>
                    </div>

                    {/* Study Streak */}
                    <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                      <FiAward size={32} style={{ color: theme.accent, marginBottom: 8 }} />
                      <div style={{ fontSize: 28, fontWeight: 700, color: theme.accent }}>{progressData?.study_streak ?? calculateStreak()}</div>
                      <div style={{ fontSize: 12, color: theme.mutedFg }}>Day Study Streak</div>
                    </div>

                    {/* Sessions Summary */}
                    <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                      <FiCheckCircle size={32} style={{ color: theme.chart2, marginBottom: 8 }} />
                      <div style={{ fontSize: 28, fontWeight: 700 }}>
                        {completedSessions.size}<span style={{ fontSize: 14, color: theme.mutedFg }}>/{allSessions.length}</span>
                      </div>
                      <div style={{ fontSize: 12, color: theme.mutedFg }}>Sessions Completed</div>
                    </div>
                  </div>

                  {/* Session Checklist */}
                  <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                    <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <FiTarget size={16} style={{ color: theme.accent }} />
                      Study Sessions
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 400, overflowY: 'auto' }}>
                      {allSessions.map((session, i) => {
                        const isCompleted = completedSessions.has(session.key)
                        return (
                          <div
                            key={i}
                            onClick={() => toggleSession(session.key)}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              padding: '8px 12px',
                              background: isCompleted ? theme.accent + '10' : theme.secondary,
                              borderRadius: 8,
                              cursor: 'pointer',
                              borderLeft: `3px solid ${isCompleted ? theme.chart2 : theme.muted}`,
                              transition: 'all 0.2s',
                              fontSize: 12,
                            }}
                          >
                            <div style={{
                              width: 18, height: 18, borderRadius: 4,
                              border: `2px solid ${isCompleted ? theme.chart2 : theme.mutedFg}`,
                              background: isCompleted ? theme.chart2 : 'transparent',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              flexShrink: 0, transition: 'all 0.2s',
                            }}>
                              {isCompleted && <FiCheckCircle size={12} color={theme.primaryFg} />}
                            </div>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: 600, fontSize: 13, textDecoration: isCompleted ? 'line-through' : 'none', opacity: isCompleted ? 0.6 : 1 }}>{session.topic}</div>
                              <div style={{ color: theme.mutedFg, fontSize: 11 }}>
                                {session.day} | {session.start_time} - {session.end_time} | {session.subject}
                              </div>
                            </div>
                            <span style={{
                              background: getDifficultyColor(session.difficulty) + '25',
                              color: getDifficultyColor(session.difficulty),
                              padding: '2px 7px', borderRadius: 4, fontSize: 10, fontWeight: 600,
                            }}>
                              {session.difficulty <= 2 ? 'Easy' : session.difficulty <= 3 ? 'Medium' : 'Hard'}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {/* Update Progress Button */}
                  <button
                    onClick={updateProgress}
                    disabled={isUpdatingProgress}
                    style={{
                      background: theme.accent,
                      color: theme.primaryFg,
                      border: 'none',
                      borderRadius: 10,
                      padding: '14px 20px',
                      cursor: isUpdatingProgress ? 'wait' : 'pointer',
                      fontSize: 15,
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 10,
                      fontFamily: 'inherit',
                      opacity: isUpdatingProgress ? 0.7 : 1,
                      boxShadow: '0 4px 16px hsla(160,70%,40%,0.25)',
                    }}
                  >
                    {isUpdatingProgress ? (
                      <><FiRefreshCw size={18} style={{ animation: 'spin 1s linear infinite' }} /> Analyzing Progress...</>
                    ) : (
                      <><BsGraphUp size={18} /> Update Progress</>
                    )}
                  </button>

                  {progressError && (
                    <div style={{ background: theme.destructive + '20', border: `1px solid ${theme.destructive}`, borderRadius: 8, padding: '10px 14px', fontSize: 12, color: 'hsl(0,80%,70%)' }}>
                      <FiAlertTriangle size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} /> {progressError}
                    </div>
                  )}

                  {/* AI Progress Insights */}
                  {progressData && (
                    <>
                      {/* Subject Progress */}
                      {Array.isArray(progressData.subject_progress) && progressData.subject_progress.length > 0 && (
                        <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                          <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                            <FiTrendingUp size={16} style={{ color: theme.accent }} />
                            Subject Progress
                          </h3>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            {progressData.subject_progress.map((sp, i) => (
                              <div key={i}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                                  <span style={{ fontSize: 13, fontWeight: 600 }}>{sp.subject}</span>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <span style={{ fontSize: 12, color: theme.mutedFg }}>{sp.completed}/{sp.total}</span>
                                    <span style={{
                                      background: getStatusColor(sp.status) + '25',
                                      color: getStatusColor(sp.status),
                                      padding: '1px 6px', borderRadius: 4, fontSize: 10, fontWeight: 600,
                                    }}>
                                      {sp.status}
                                    </span>
                                  </div>
                                </div>
                                <div style={{ height: 6, background: theme.muted, borderRadius: 3, overflow: 'hidden' }}>
                                  <div style={{
                                    height: '100%',
                                    width: `${Math.min(sp.percentage, 100)}%`,
                                    background: getStatusColor(sp.status),
                                    borderRadius: 3,
                                    transition: 'width 0.5s ease',
                                  }} />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* At-Risk Deadlines */}
                      {Array.isArray(progressData.at_risk_deadlines) && progressData.at_risk_deadlines.length > 0 && (
                        <div style={{ background: 'hsl(0,60%,15%)', border: '1px solid hsl(0,50%,30%)', borderRadius: 12, padding: 20 }}>
                          <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8, color: 'hsl(0,80%,70%)' }}>
                            <FiAlertTriangle size={16} />
                            At-Risk Deadlines
                          </h3>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {progressData.at_risk_deadlines.map((ar, i) => (
                              <div key={i} style={{ padding: '10px 12px', background: 'hsl(0,50%,12%)', borderRadius: 8, fontSize: 12 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                                  <span style={{ fontWeight: 600, color: 'hsl(0,80%,80%)' }}>{ar.subject}</span>
                                  <span style={{
                                    background: ar.risk_level === 'high' ? 'hsl(0,60%,30%)' : 'hsl(45,60%,30%)',
                                    color: ar.risk_level === 'high' ? 'hsl(0,80%,80%)' : 'hsl(45,80%,80%)',
                                    padding: '2px 6px', borderRadius: 4, fontSize: 10, fontWeight: 600,
                                  }}>
                                    {ar.risk_level}
                                  </span>
                                </div>
                                <div style={{ color: 'hsl(0,40%,70%)', fontSize: 11 }}>
                                  Deadline: {ar.deadline} | {ar.completion_percentage}% done | {ar.sessions_remaining} sessions left
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Motivational Message */}
                      {progressData.motivational_message && (
                        <div style={{ background: theme.accent + '12', border: `1px solid ${theme.accent}30`, borderRadius: 12, padding: '16px 20px', display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                          <FiAward size={20} style={{ color: theme.accent, flexShrink: 0, marginTop: 2 }} />
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>Keep Going!</div>
                            <p style={{ fontSize: 13, color: theme.mutedFg, margin: 0, lineHeight: 1.6 }}>{progressData.motivational_message}</p>
                          </div>
                        </div>
                      )}

                      {/* Insights */}
                      {progressData.insights && (
                        <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                          <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                            <HiOutlineLightBulb size={16} style={{ color: theme.accent }} />
                            AI Insights
                          </h3>
                          <p style={{ fontSize: 13, color: theme.mutedFg, margin: 0, lineHeight: 1.6 }}>{progressData.insights}</p>
                        </div>
                      )}

                      {/* Schedule Adjustments */}
                      {Array.isArray(progressData.schedule_adjustments) && progressData.schedule_adjustments.length > 0 && (
                        <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                          <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                            <FiRefreshCw size={16} style={{ color: theme.accent }} />
                            Suggested Adjustments
                          </h3>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {progressData.schedule_adjustments.map((adj, i) => (
                              <div key={i} style={{ padding: '10px 12px', background: theme.secondary, borderRadius: 8, fontSize: 12 }}>
                                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 2 }}>
                                  <span style={{ color: theme.accent }}>{adj.action}</span> - {adj.subject}
                                </div>
                                <div style={{ color: theme.mutedFg }}>{adj.reason}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Summary */}
                      {progressData.summary && (
                        <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: '14px 18px', fontSize: 13, color: theme.mutedFg, lineHeight: 1.6 }}>
                          <strong style={{ color: theme.fg }}>Summary:</strong> {progressData.summary}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {/* ═══════════ SETTINGS ═══════════ */}
          {activeTab === 'settings' && (
            <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* Google Calendar */}
              <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FiCalendar size={16} style={{ color: theme.accent }} />
                  Google Calendar
                </h3>
                <div>
                  <label style={{ fontSize: 12, color: theme.mutedFg, display: 'block', marginBottom: 4 }}>Calendar Name</label>
                  <input
                    type="text"
                    value={settings.calendarName}
                    onChange={e => setSettings(p => ({ ...p, calendarName: e.target.value }))}
                    placeholder="primary"
                    style={{ width: '100%', background: theme.input, border: `1px solid ${theme.border}`, borderRadius: 8, padding: '8px 12px', color: theme.fg, fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }}
                  />
                </div>
                <div style={{ marginTop: 14 }}>
                  <label style={{ fontSize: 12, color: theme.mutedFg, display: 'block', marginBottom: 8 }}>Preferred Time Windows</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {['Morning', 'Afternoon', 'Evening'].map(tw => {
                      const isActive = settings.timeWindows.includes(tw)
                      return (
                        <button
                          key={tw}
                          onClick={() => toggleTimeWindow(tw)}
                          style={{
                            padding: '6px 16px',
                            borderRadius: 8,
                            border: `1px solid ${isActive ? theme.accent : theme.border}`,
                            background: isActive ? theme.accent + '20' : 'transparent',
                            color: isActive ? theme.accent : theme.mutedFg,
                            fontSize: 12,
                            fontWeight: isActive ? 600 : 400,
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                            transition: 'all 0.2s',
                          }}
                        >
                          {tw}
                        </button>
                      )
                    })}
                  </div>
                  <div style={{ fontSize: 10, color: theme.mutedFg, marginTop: 4 }}>
                    Morning: 6-12 | Afternoon: 12-17 | Evening: 17-22
                  </div>
                </div>
              </div>

              {/* Microsoft Teams */}
              <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FiSend size={16} style={{ color: theme.accent }} />
                  Microsoft Teams
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, color: theme.mutedFg, display: 'block', marginBottom: 4 }}>Team Name</label>
                    <input
                      type="text"
                      value={settings.teamName}
                      onChange={e => setSettings(p => ({ ...p, teamName: e.target.value }))}
                      placeholder="Enter team name"
                      style={{ width: '100%', background: theme.input, border: `1px solid ${theme.border}`, borderRadius: 8, padding: '8px 12px', color: theme.fg, fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, color: theme.mutedFg, display: 'block', marginBottom: 4 }}>Channel Name</label>
                    <input
                      type="text"
                      value={settings.channelName}
                      onChange={e => setSettings(p => ({ ...p, channelName: e.target.value }))}
                      placeholder="General"
                      style={{ width: '100%', background: theme.input, border: `1px solid ${theme.border}`, borderRadius: 8, padding: '8px 12px', color: theme.fg, fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }}
                    />
                  </div>
                </div>
              </div>

              {/* Study Preferences */}
              <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <BsClockHistory size={16} style={{ color: theme.accent }} />
                  Study Preferences
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <label style={{ fontSize: 12, color: theme.mutedFg }}>Session Duration</label>
                      <span style={{ fontSize: 12, fontWeight: 600, color: theme.accent }}>{settings.sessionDuration} min</span>
                    </div>
                    <input
                      type="range"
                      min={25}
                      max={120}
                      step={5}
                      value={settings.sessionDuration}
                      onChange={e => setSettings(p => ({ ...p, sessionDuration: Number(e.target.value) }))}
                      style={{ width: '100%', accentColor: theme.accent }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: theme.mutedFg }}>
                      <span>25 min</span>
                      <span>120 min</span>
                    </div>
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <label style={{ fontSize: 12, color: theme.mutedFg }}>Break Duration</label>
                      <span style={{ fontSize: 12, fontWeight: 600, color: theme.accent }}>{settings.breakDuration} min</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={30}
                      step={5}
                      value={settings.breakDuration}
                      onChange={e => setSettings(p => ({ ...p, breakDuration: Number(e.target.value) }))}
                      style={{ width: '100%', accentColor: theme.accent }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: theme.mutedFg }}>
                      <span>5 min</span>
                      <span>30 min</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Save Settings */}
              <button
                onClick={saveSettings}
                style={{
                  background: theme.accent,
                  color: theme.primaryFg,
                  border: 'none',
                  borderRadius: 10,
                  padding: '12px 20px',
                  cursor: 'pointer',
                  fontSize: 14,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  boxShadow: '0 4px 16px hsla(160,70%,40%,0.25)',
                }}
              >
                Save Settings
              </button>
              {settingsSaved && (
                <div style={{ fontSize: 12, color: theme.chart2, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <FiCheckCircle size={14} /> Settings saved successfully
                </div>
              )}

              {/* Knowledge Base Management */}
              <div style={{ background: theme.card, border: `1px solid ${theme.border}`, borderRadius: 12, padding: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                  <h3 style={{ fontSize: 15, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                    <FiFile size={16} style={{ color: theme.accent }} />
                    Knowledge Base Documents
                  </h3>
                  <button
                    onClick={loadKbDocs}
                    disabled={isLoadingDocs}
                    style={{
                      background: theme.secondary,
                      border: `1px solid ${theme.border}`,
                      borderRadius: 6,
                      padding: '4px 10px',
                      cursor: 'pointer',
                      color: theme.fg,
                      fontSize: 11,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      fontFamily: 'inherit',
                    }}
                  >
                    <FiRefreshCw size={11} style={isLoadingDocs ? { animation: 'spin 1s linear infinite' } : {}} /> Refresh
                  </button>
                </div>
                {kbDocuments.length === 0 ? (
                  <div style={{ fontSize: 12, color: theme.mutedFg, textAlign: 'center', padding: '20px 0' }}>
                    {isLoadingDocs ? 'Loading documents...' : 'No documents uploaded yet'}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {kbDocuments.map((doc, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: theme.secondary, borderRadius: 8, fontSize: 12 }}>
                        <span style={{ background: theme.accent + '30', color: theme.accent, padding: '2px 6px', borderRadius: 4, fontWeight: 600, fontSize: 10, fontFamily: 'monospace', textTransform: 'uppercase' }}>
                          {doc.fileType || 'file'}
                        </span>
                        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{doc.fileName}</span>
                        <span style={{
                          background: doc.status === 'active' ? theme.chart2 + '25' : theme.muted,
                          color: doc.status === 'active' ? theme.chart2 : theme.mutedFg,
                          padding: '1px 6px', borderRadius: 4, fontSize: 10,
                        }}>
                          {doc.status}
                        </span>
                        <button
                          onClick={() => deleteKbDoc(doc.fileName)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: theme.mutedFg, padding: 2, display: 'flex' }}
                        >
                          <FiTrash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ── Global Styles ─────────────────────────────────────── */}
      <style jsx global>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 0.7; }
        }
        * {
          box-sizing: border-box;
        }
        body {
          margin: 0;
          padding: 0;
        }
        ::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        ::-webkit-scrollbar-track {
          background: ${theme.bg};
        }
        ::-webkit-scrollbar-thumb {
          background: ${theme.muted};
          border-radius: 3px;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: ${theme.mutedFg};
        }
        input[type="range"] {
          -webkit-appearance: none;
          height: 6px;
          border-radius: 3px;
          background: ${theme.muted};
          outline: none;
        }
        input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: ${theme.accent};
          cursor: pointer;
        }

        @media (max-width: 768px) {
          aside {
            width: 60px !important;
          }
          main > div > div[style*="gridTemplateColumns"] {
            grid-template-columns: 1fr !important;
          }
          main > header, main > div {
            padding-left: 16px !important;
            padding-right: 16px !important;
          }
        }
      `}</style>
    </div>
  )
}
