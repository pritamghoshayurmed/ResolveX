import { useAuth } from "@/auth/AuthProvider"
import { cn } from "@/lib/utils"

function planLabel(plan: string): string {
  return `${plan.charAt(0).toUpperCase()}${plan.slice(1)} plan`
}

export function WorkspaceSwitcher({ collapsed = false }: { collapsed?: boolean }) {
  const { organization } = useAuth()

  return (
    <div
      className={cn(
        "flex items-center text-left",
        collapsed ? "justify-center py-1.5" : "min-w-0 flex-1 gap-2.5 px-2 py-1.5",
      )}
      title={collapsed ? `${organization.name} (${planLabel(organization.plan)})` : undefined}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[8px] bg-[#0f172a] text-white shadow-xs">
        <svg viewBox="0 0 32 32" fill="none" className="size-4" aria-hidden>
          <path d="M6 4h5.2L26 28h-5.2L6 4Z" fill="#ffffff" />
          <path d="M26 4h-5.2L6 28h5.2L26 4Z" fill="#93c5fd" />
        </svg>
      </span>
      {!collapsed && (
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-semibold leading-tight text-[#0f172a]">
            {organization.name}
          </span>
          <span className="mt-0.5 block truncate text-[11.5px] leading-tight text-[#6b7280]">
            {planLabel(organization.plan)}
          </span>
        </span>
      )}
    </div>
  )
}
