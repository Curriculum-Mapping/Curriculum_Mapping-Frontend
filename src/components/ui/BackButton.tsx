import { ArrowLeft } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import Button from './Button'

interface BackButtonProps {
  feature: string
  onNavigate?: (goBack: () => void) => void
}

export default function BackButton({ feature, onNavigate }: BackButtonProps) {
  const navigate = useNavigate()
  const { state } = useLocation()
  if (state?.featureBack !== feature) return null

  return <Button variant="ghost" className="ui-back-button" onClick={() => {
    const goBack = () => navigate(-1)
    if (onNavigate) onNavigate(goBack)
    else goBack()
  }}><ArrowLeft size={16} aria-hidden="true" />Back</Button>
}
