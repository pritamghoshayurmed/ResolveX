import type { ReactNode } from "react"
import { Navigate, useLocation } from "react-router-dom"
import { LogoMark } from "@/components/layout/Sidebar"
import { useAuth } from "./AuthProvider"

export function AuthLoading() {
  return (
    <div className="flex h-dvh items-center justify-center bg-[#f7f8fb]">
      <div className="flex flex-col items-center gap-3">
        <LogoMark className="size-9 animate-pulse" />
        <p className="text-[13px] font-medium text-[#64748b]">Loading your workspace...</p>
      </div>
    </div>
  )
}

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const location = useLocation()

  if (status === "loading") return <AuthLoading />
  if (status === "anonymous") {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  return <>{children}</>
}

export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  if (status === "loading") return <AuthLoading />
  if (status === "authenticated") return <Navigate to="/dashboard" replace />
  return <>{children}</>
}
