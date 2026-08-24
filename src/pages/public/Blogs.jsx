import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSeo } from '../../utils/seo';
import { SCHOOL_NAME } from '../../utils/constants';
import { BlogService } from '../../services/blogService';
import RevealOnScroll from '../../components/public/RevealOnScroll';
import { BookIcon, ChevronRightIcon, CalendarIcon } from '../../components/icons/Icons';

function formatDate(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function Blogs() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useSeo({
    title: 'Blog',
    description: `News, tips and stories from ${SCHOOL_NAME} — updates from the classroom, campus life and school announcements.`,
    path: '/blogs',
  });

  useEffect(() => {
    BlogService.listPublished(60)
      .then(setPosts)
      .catch(() => setPosts([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <section className="pub-hero" style={{ paddingBottom: 0 }}>
        <div className="pub-hero-inner" style={{ gridTemplateColumns: '1fr', textAlign: 'center' }}>
          <div className="pub-hero-copy" style={{ margin: '0 auto' }}>
            <span className="pub-eyebrow"><BookIcon size={13} /> From the School</span>
            <h1>Our <span className="accent">Blog</span></h1>
            <p>Updates, tips and stories from {SCHOOL_NAME} — straight from our team.</p>
          </div>
        </div>
      </section>

      <section className="pub-section">
        {loading ? (
          <p className="muted" style={{ textAlign: 'center', padding: '20px 0' }}>Loading posts...</p>
        ) : posts.length === 0 ? (
          <div className="pub-empty">
            <BookIcon size={32} />
            <p>No blog posts published yet — please check back soon.</p>
          </div>
        ) : (
          <div className="pub-blog-grid">
            {posts.map((post, i) => (
              <RevealOnScroll key={post.id} delay={(i % 3) * 60}>
                <Link to={`/blogs/${post.slug}`} className="pub-card pub-blog-card">
                  {post.coverImage ? (
                    <div className="pub-blog-card-cover" style={{ backgroundImage: `url(${post.coverImage})` }} />
                  ) : (
                    <div className="pub-blog-card-cover pub-blog-card-cover-placeholder">
                      <BookIcon size={30} />
                    </div>
                  )}
                  <div className="pub-blog-card-body">
                    {post.tags?.length > 0 && (
                      <div className="pub-blog-tags">
                        {post.tags.slice(0, 3).map((t) => <span key={t} className="pub-blog-tag">{t}</span>)}
                      </div>
                    )}
                    <h3>{post.title}</h3>
                    {post.excerpt && <p>{post.excerpt}</p>}
                    <div className="pub-blog-card-meta">
                      <span><CalendarIcon size={13} /> {formatDate(post.publishedAt)}</span>
                      <span className="pub-blog-read-more">Read more <ChevronRightIcon size={13} /></span>
                    </div>
                  </div>
                </Link>
              </RevealOnScroll>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
