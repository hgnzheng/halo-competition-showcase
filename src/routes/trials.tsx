import { createFileRoute } from '@tanstack/react-router'
import Trials from '@/chronos/Trials'

export const Route = createFileRoute('/trials')({
  head: () => ({
    meta: [
      { title: 'CHRONOS · Trial explorer' },
      { name: 'description', content: 'Explore trial cases, evidence excerpts and model forecasts, then reveal the outcome.' },
      { property: 'og:title', content: 'CHRONOS · Trial explorer' },
      { property: 'og:description', content: 'Explore trial cases, evidence excerpts and model forecasts, then reveal the outcome.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: Trials,
})
