import { createFileRoute } from '@tanstack/react-router'
import Optimization from '@/chronos/Optimization'

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: 'CHRONOS · Optimization' },
      { name: 'description', content: 'Measured training speed, peak memory and throughput across post-training tracks.' },
      { property: 'og:title', content: 'CHRONOS · Optimization' },
      { property: 'og:description', content: 'Measured training speed, peak memory and throughput across post-training tracks.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: Optimization,
})
