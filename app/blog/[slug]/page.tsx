import fs from 'fs'
import path from 'path'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Container from '@/components/Container'
import Prose from '@/components/Prose'
import AudioPlayer from '@/components/AudioPlayer'
import VideoPlayer from '@/components/VideoPlayer'
import AilBadge from '@/components/AilBadge'
import { getAll, getBySlug } from '@/lib/markdown'

export async function generateStaticParams() {
  const posts = await getAll('posts')
  return posts.map(p => ({ slug: p.slug }))
}

// A wrong or old link should be a plain 404, not a server error from a missing file.
function postExists(slug: string) {
  return fs.existsSync(path.join(process.cwd(), 'content', 'posts', `${slug}.md`))
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  if (!postExists(params.slug)) return {}
  const post = await getBySlug('posts', `${params.slug}.md`)
  const title = post.meta.title
  const description = post.meta.description || `${title} — by Wally Kroeker`
  const url = `https://wallykroeker.com/blog/${params.slug}`

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: 'article',
      publishedTime: new Date(post.meta.date).toISOString(),
      authors: ['Wally Kroeker'],
    },
    twitter: {
      card: 'summary',
      title,
      description,
    },
  }
}

export default async function PostPage({ params }: { params: { slug: string } }) {
  if (!postExists(params.slug)) notFound()
  const post = await getBySlug('posts', `${params.slug}.md`)
  const hasAudio = fs.existsSync(path.join(process.cwd(), 'public', 'audio', 'blog', `${params.slug}.mp3`))

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.meta.title,
    datePublished: new Date(post.meta.date).toISOString(),
    dateModified: new Date(post.meta.date).toISOString(),
    author: {
      '@type': 'Person',
      name: 'Wally Kroeker',
      url: 'https://wallykroeker.com/about',
    },
    publisher: {
      '@type': 'Person',
      name: 'Wally Kroeker',
    },
    description: post.meta.description || post.meta.title,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `https://wallykroeker.com/blog/${params.slug}`,
    },
  }

  return (
    <section className="border-t border-zinc-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <Container>
        <div className="py-10">
          <div className="text-sm text-zinc-400">{new Date(post.meta.date).toLocaleDateString()}</div>
          <h1 className="text-2xl font-semibold">{post.meta.title}</h1>
          {post.meta.ail !== undefined && (
            <div className="mt-3">
              <AilBadge level={post.meta.ail} />
            </div>
          )}
          {hasAudio && (
            <div className="mt-6 max-w-3xl">
              <AudioPlayer
                audioSrc={`/audio/blog/${params.slug}.mp3`}
                title={post.meta.title}
              />
            </div>
          )}
          {post.meta.video && (
            <VideoPlayer
              src={post.meta.video}
              poster={post.meta.poster}
              title={post.meta.title}
            />
          )}
          <div className="mt-8">
            <Prose html={post.html} />
          </div>
        </div>
      </Container>
    </section>
  )
}
