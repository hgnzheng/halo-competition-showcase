import { createFileRoute } from '@tanstack/react-router'
import { Partners } from '@/chronos/Partners'

export const Route = createFileRoute('/partners')({
  head: () => ({
    meta: [
      { title: 'CHRONOS · Partners' },
      { name: 'description', content: 'Partner evaluations and results from the CHRONOS post-training showcase.' },
      { property: 'og:title', content: 'CHRONOS · Partners' },
      { property: 'og:description', content: 'Partner evaluations and results from the CHRONOS post-training showcase.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: Partners,
})
