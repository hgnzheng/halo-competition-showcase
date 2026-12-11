import { createFileRoute } from '@tanstack/react-router'
import App from '@/chronos/App'

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: 'CHRONOS · Post-training showcase' },
      { name: 'description', content: 'Measured training speed, peak memory and throughput across post-training tracks.' },
      { property: 'og:title', content: 'CHRONOS · Post-training showcase' },
      { property: 'og:description', content: 'Measured training speed, peak memory and throughput across post-training tracks.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: App,
})
