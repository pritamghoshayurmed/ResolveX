import { Navigate, Route, Routes } from "react-router-dom"
import { AppShell } from "@/components/layout/AppShell"
import { ProtectedRoute, PublicOnlyRoute } from "@/auth/ProtectedRoute"
import { Landing } from "@/pages/Landing"
import { Login } from "@/pages/Login"
import { Signup } from "@/pages/Signup"
import { Dashboard } from "@/pages/Dashboard"
import { Conversations } from "@/pages/Conversations"
import { Calls } from "@/pages/Calls"
import { Tickets } from "@/pages/Tickets"
import { KnowledgeBase } from "@/pages/KnowledgeBase"
import { VoiceAgent } from "@/pages/VoiceAgent"
import { ChatAgent } from "@/pages/ChatAgent"
import { Integrations } from "@/pages/Integrations"
import { Team } from "@/pages/Team"
import { Settings } from "@/pages/Settings"
import { AcceptInvite } from "@/pages/AcceptInvite"

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <Login />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/signup"
        element={
          <PublicOnlyRoute>
            <Signup />
          </PublicOnlyRoute>
        }
      />
      <Route
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/conversations" element={<Conversations />} />
        <Route path="/calls" element={<Calls />} />
        <Route path="/tickets" element={<Tickets />} />
        <Route path="/knowledge-base" element={<KnowledgeBase />} />
        <Route path="/voice-agent" element={<VoiceAgent />} />
        <Route path="/chat-agent" element={<ChatAgent />} />
        <Route path="/ai-agents" element={<Navigate to="/chat-agent" replace />} />
        <Route path="/integrations" element={<Integrations />} />
        <Route path="/team" element={<Team />} />
        <Route path="/invite/:token" element={<AcceptInvite />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  )
}
