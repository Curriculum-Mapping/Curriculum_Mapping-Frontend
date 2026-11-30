import type { ReactNode } from 'react'

interface PageHeaderProps {
  action?: ReactNode
  description: string
  eyebrow: string
  title: string
}

export default function PageHeader({ action, description, eyebrow, title }: PageHeaderProps) {
  return (
    <header className="ui-page-header">
      <div>
        <span className="eyebrow blue">{eyebrow}</span>
        <h1 className="ui-page-header__title">{title}</h1>
        <p className="ui-page-header__description">{description}</p>
      </div>
      {action}
    </header>
  )
}
