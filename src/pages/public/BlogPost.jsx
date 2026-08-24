import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSeo } from '../../utils/seo';
import { SCHOOL_NAME } from '../../utils/constants';
import { BlogService } from '../../services/blogService';
import RevealOnScroll from '../../components/public/RevealOnScroll';
import { BookIcon, CalendarIcon, ChevronRightIcon } from '../../components/icons/Icons';

function formatDate(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function BlogPost() {
  const { slug } = useParams();
  const [post, setPost] = useState(undefined); // undefined = loading, null = not found
  const [related, setRelated] = useState([]);

  useEffect(() => {
    setPost(undefined);
    BlogService.getPublishedBySlug(slug)
      .then(setPost)
      .catch(() => setPost(null));
  }, [slug]);

  useEffect(() => {
    if (post) {
      BlogService.listPublished(4)
        .then((all) => setRelated(all.filter((p) => p.id !== post.id).slice(0, 3)))
        .catch(() => setRelated([]));
    }
  }, [post]);

  useSeo({
    title: post ? (post.metaTitle || post.title) : 'Blog',
    description: post ? (post.metaDescription || post.excerpt) : `News, tips and stories from ${SCHOOL_NAME}.`,
    path: `/blogs/${slug}`,
    image: post?.coverImage || undefined,
    jsonLd: post ? {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.metaDescription || post.excerpt,
      datePublished: post.publishedAt ? new Date(post.publishedAt).toISOString() : undefined,
      dateModified: post.updatedAt ? new Date(post.updatedAt).toISOString() : undefined,
      author: post.authorName ? { '@type': 'Person', name: post.authorName } : undefined,
      image: post.coverImage || undefined,
    } : null,
  });

  if (post === undefined) {
    return (
      <section className="pub-section">
        <p className="muted" style={{ textAlign: 'center', padding: '40px 0' }}>Loading post...</p>
      </section>
    );
  }

  if (post === null) {
    return (
      <section className="pub-section pub-404">
        <BookIcon size={40} />
        <h2>Post not found</h2>
        <p>This post may have been unpublished or the link is incorrect.</p>
        <Link to="/blogs" className="pub-btn pub-btn-primary" style={{ marginTop: 18 }}>
          <ChevronRightIcon size={14} /> Back to Blog
        </Link>
      </section>
    );
  }

  return (
    <article>
      <section className="pub-section tight pub-blog-post-head">
        <RevealOnScroll as="div" className="pub-blog-post-head-inner">
          {post.tags?.length > 0 && (
            <div className="pub-blog-tags" style={{ justifyContent: 'center', marginBottom: 14 }}>
              {post.tags.map((t) => <span key={t} className="pub-blog-tag">{t}</span>)}
            </div>
          )}
          <h1>{post.title}</h1>
          <div className="pub-blog-post-meta">
            {post.authorName && <span>By {post.authorName}</span>}
            <span><CalendarIcon size={13} /> {formatDate(post.publishedAt)}</span>
          </div>
        </RevealOnScroll>
      </section>

      {post.coverImage && (
        <div className="pub-section tight" style={{ paddingTop: 0 }}>
          <div className="pub-blog-post-cover" style={{ backgroundImage: `url(${post.coverImage})` }} />
        </div>
      )}

      <section className="pub-section tight">
        <RevealOnScroll as="div" className="pub-blog-post-content">
          {(post.content || '').split(/\n{2,}/).map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </RevealOnScroll>

        <div style={{ maxWidth: 780, margin: '40px auto 0', textAlign: 'center' }}>
          <Link to="/blogs" className="pub-btn pub-btn-secondary">
            <ChevronRightIcon size={14} /> Back to all posts
          </Link>
        </div>
      </section>

      {related.length > 0 && (
        <section className="pub-section tight" style={{ borderTop: '1px solid var(--pub-border)' }}>
          <RevealOnScroll as="div" className="pub-section-head">
            <h2>More from the blog</h2>
          </RevealOnScroll>
          <div className="pub-blog-grid">
            {related.map((p) => (
              <Link key={p.id} to={`/blogs/${p.slug}`} className="pub-card pub-blog-card">
                {p.coverImage ? (
                  <div className="pub-blog-card-cover" style={{ backgroundImage: `url(${p.coverImage})` }} />
                ) : (
                  <div className="pub-blog-card-cover pub-blog-card-cover-placeholder">
                    <BookIcon size={30} />
                  </div>
                )}
                <div className="pub-blog-card-body">
                  <h3>{p.title}</h3>
                  {p.excerpt && <p>{p.excerpt}</p>}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
