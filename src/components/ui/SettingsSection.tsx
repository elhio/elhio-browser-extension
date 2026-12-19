import type { ReactNode } from "react"

export interface SettingsSectionProps {
  /** Lets a link open the settings at this card (see `useScrollToCard`). */
  id?: string
  title: string
  action?: ReactNode
  children: ReactNode
}

export default function SettingsSection({
  id,
  title,
  action,
  children,
}: SettingsSectionProps) {
  return (
    <div id={id} className="scroll-mt-4 flex flex-col rounded-lg border border-gray-200 shadow-sm bg-white dark:bg-[#1a1a1a] mb-2">
      {/* Section Header */}
      <div className="flex items-center justify-between px-5 py-2.5">
        <h2 className="text-base font-semibold tracking-tight text-gray-900">
          {title}
        </h2>
        <div>{action}</div>
      </div>

      {/* Section Body */}
      <div className="px-5 py-2 border-t border-gray-200">
        {children}
      </div>
    </div>
  )
}