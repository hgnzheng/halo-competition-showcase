import { createFileRoute } from '@tanstack/react-router'
import { Code } from '@/chronos/Partners'

export const Route = createFileRoute('/code')({
  head: () => ({
    meta: [
      { title: 'CHRONOS · Secure code' },
      { name: 'description', content: 'Defensive code evaluation results for the post-training showcase.' },
      { property: 'og:title', content: 'CHRONOS · Secure code' },
      { property: 'og:description', content: 'Defensive code evaluation results for the post-training showcase.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: Code,
})
