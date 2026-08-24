import React, { useEffect, useRef, useState } from 'react';

/**
 * Fades + slides its children into view the first time they scroll into
 * the viewport. Pure CSS transition driven by a single 'is-visible' class
 * toggled via IntersectionObserver — no animation library needed.
 * Wrap any section/card on the public site with this for a subtle,
 * premium entrance effect.
 */
export default function RevealOnScroll({ children, className = '', delay = 0, as: Tag = 'div' }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -40px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      className={`reveal-on-scroll${visible ? ' is-visible' : ''} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}
