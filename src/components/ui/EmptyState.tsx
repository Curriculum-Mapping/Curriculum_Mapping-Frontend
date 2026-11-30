import type { ReactNode } from 'react'

interface EmptyStateProps {
  action?: ReactNode
  compact?: boolean
  description: string
  icon: ReactNode
  title: string
}

export default function EmptyState({ action, compact = false, description, icon, title }: EmptyStateProps) {
  return (
    <div className={`ui-empty-state${compact ? ' ui-empty-state--compact' : ''}`}>
      <span className="ui-empty-state__icon">{icon}</span>
      <h2 className="ui-empty-state__title">{title}</h2>
      <p className="ui-empty-state__description">{description}</p>
      {action}
    </div>
  )
}
