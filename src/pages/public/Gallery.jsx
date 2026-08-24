import React, { useEffect, useState } from 'react';
import { useSeo } from '../../utils/seo';
import { SCHOOL_NAME, GALLERY_TAGS } from '../../utils/constants';
import { GalleryService } from '../../services/galleryService';
import RevealOnScroll from '../../components/public/RevealOnScroll';
import {
  StudentsIcon,
} from '../../components/icons/Icons';

const CATEGORIES = ['All', ...GALLERY_TAGS];

export default function Gallery() {
  const [active, setActive] = useState('All');
  const [lightbox, setLightbox] = useState(null);
  const [galleryItems, setGalleryItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useSeo({
    title: 'Photo Gallery',
    description: `A glimpse into life at ${SCHOOL_NAME} — campus, classrooms, sports, activities and events.`,
    path: '/gallery',
  });

  useEffect(() => {
    GalleryService.listPublished()
      .then((items) => setGalleryItems(items.map((it) => ({ ...it, category: it.tag }))))
      .catch(() => setGalleryItems([]))
      .finally(() => setLoading(false));
  }, []);

  const items = active === 'All' ? galleryItems : galleryItems.filter((i) => i.category === active);

  return (
    <>
      <section className="pub-hero" style={{ paddingBottom: 0 }}>
        <div className="pub-hero-inner" style={{ gridTemplateColumns: '1fr', textAlign: 'center' }}>
          <div className="pub-hero-copy" style={{ margin: '0 auto' }}>
            <span className="pub-eyebrow"><StudentsIcon size={13} /> School Life</span>
            <h1>Our <span className="accent">Photo Gallery</span></h1>
            <p style={{ margin: '0 auto 30px' }}>
              A glimpse into everyday life at {SCHOOL_NAME} — our campus, classrooms, sports days
              and celebrations, all in one place.
            </p>
          </div>
        </div>
      </section>

      <section className="pub-section tight">
        <RevealOnScroll as="div" className="pub-gallery-tabs">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              className={`pub-gallery-tab${active === c ? ' active' : ''}`}
              onClick={() => setActive(c)}
            >
              {c}
            </button>
          ))}
        </RevealOnScroll>

        {loading ? (
          <p className="muted" style={{ textAlign: 'center', padding: '30px 0' }}>Loading photos...</p>
        ) : (
          <div className="pub-gallery-grid">
            {items.map((item, i) => (
              <RevealOnScroll key={item.id} delay={(i % 6) * 60}>
                <button
                  type="button"
                  className="pub-gallery-item"
                  onClick={() => setLightbox(item)}
                  aria-label={`View ${item.title}`}
                >
                  <img src={item.imageUrl} alt={item.title} loading="lazy" />
                  <div className="pub-gallery-caption">
                    <span className="pub-gallery-cat">{item.category}</span>
                    <h4>{item.title}</h4>
                  </div>
                </button>
              </RevealOnScroll>
            ))}
          </div>
        )}

        {!loading && items.length === 0 && (
          <div className="pub-empty">
            <StudentsIcon size={30} />
            <p>No photos in this category yet — check back soon.</p>
          </div>
        )}
      </section>

      {lightbox && (
        <div className="pub-lightbox-overlay" onClick={() => setLightbox(null)}>
          <div className="pub-lightbox-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="pub-lightbox-close" onClick={() => setLightbox(null)} aria-label="Close">×</button>
            <img src={lightbox.imageUrl} alt={lightbox.title} />
            <div className="pub-lightbox-info">
              <span className="pub-gallery-cat">{lightbox.category}</span>
              <h3>{lightbox.title}</h3>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

