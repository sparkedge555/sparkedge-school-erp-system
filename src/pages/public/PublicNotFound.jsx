import React from 'react';
import { Link } from 'react-router-dom';
import { useSeo } from '../../utils/seo';
import { NotFoundIllustration } from '../../components/public/Illustrations';

export default function PublicNotFound() {
  useSeo({ title: 'Page Not Found', description: 'The page you\u2019re looking for doesn\u2019t exist.', path: '/404' });

  return (
    <section className="pub-404">
      <NotFoundIllustration style={{ maxWidth: 320, margin: '0 auto' }} />
      <h2>This page has wandered off.</h2>
      <p style={{ maxWidth: 380, margin: '0 auto 24px' }}>
        The page you’re looking for doesn’t exist or may have moved.
      </p>
      <Link to="/" className="pub-btn pub-btn-primary">Back to Home</Link>
    </section>
  );
}
