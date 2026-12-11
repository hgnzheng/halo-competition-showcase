import { createFileRoute } from '@tanstack/react-router'
import Forecasts from '@/chronos/Forecasts'

export const Route = createFileRoute('/forecasts')({
  head: () => ({
    meta: [
      { title: 'CHRONOS · Forecasts' },
      { name: 'description', content: 'Compare binary clinical trial forecast scores across models and panels.' },
      { property: 'og:title', content: 'CHRONOS · Forecasts' },
      { property: 'og:description', content: 'Compare binary clinical trial forecast scores across models and panels.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: Forecasts,
})
