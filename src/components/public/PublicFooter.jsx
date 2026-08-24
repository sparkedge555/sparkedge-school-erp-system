import React from 'react';
import { Link } from 'react-router-dom';
import { SCHOOL_NAME, SCHOOL_PHONE, SCHOOL_EMAIL, SOCIAL_LINKS } from '../../utils/constants';
import { MailIcon, PhoneIcon, SparkIcon, ChevronRightIcon, socialIconFor } from '../icons/Icons';
import SparkEdgeBadge from '../SparkEdgeBadge';

export default function PublicFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="pub-footer">
      <div className="pub-footer-inner">
        <div className="pub-footer-col pub-footer-brand">
          <div className="pub-footer-logo">
            <img src="/sparkedge-logo.svg" alt={`${SCHOOL_NAME} logo`} width="32" height="32" />
            <span>{SCHOOL_NAME}</span>
          </div>
          <p>
            Nurturing curious minds and building strong foundations —
            academics, character and confidence, all under one roof.
          </p>

          {/* Social handles — set each platform's `url` in utils/constants.js
              (SOCIAL_LINKS). Any entry left with an empty url is skipped, so
              only the networks the school actually uses show up here. */}
          <div className="pub-footer-socials">
            {SOCIAL_LINKS.filter((s) => s.url).map((s) => {
              const SocialGlyph = socialIconFor(s.key);
              if (!SocialGlyph) return null;
              return (
                <a
                  key={s.key}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="pub-footer-social-btn"
                >
                  <SocialGlyph size={16} />
                </a>
              );
            })}
          </div>
        </div>

        <div className="pub-footer-col">
          <h4>Explore</h4>
          <Link to="/about"><ChevronRightIcon size={13} /> About Us</Link>
          <Link to="/principal-desk"><ChevronRightIcon size={13} /> Principal's Desk</Link>
          <Link to="/admission"><ChevronRightIcon size={13} /> Admission</Link>
          <Link to="/fee"><ChevronRightIcon size={13} /> Fee Structure</Link>
          <Link to="/gallery"><ChevronRightIcon size={13} /> Gallery</Link>
          <Link to="/blogs"><ChevronRightIcon size={13} /> Blog</Link>
          <Link to="/notice"><ChevronRightIcon size={13} /> Notices</Link>
        </div>

        <div className="pub-footer-col">
          <h4>Company</h4>
          <Link to="/contact"><ChevronRightIcon size={13} /> Contact Us</Link>
          <Link to="/privacy"><ChevronRightIcon size={13} /> Privacy Policy</Link>
          <Link to="/terms"><ChevronRightIcon size={13} /> Terms & Conditions</Link>
          <Link to="/login"><ChevronRightIcon size={13} /> Portal Login</Link>
        </div>

        <div className="pub-footer-col">
          <h4>Get in touch</h4>
          <p className="pub-footer-contact"><PhoneIcon size={14} /> <a href={`tel:${SCHOOL_PHONE.replace(/\s+/g, '')}`}>{SCHOOL_PHONE}</a></p>
          <p className="pub-footer-contact"><MailIcon size={14} /> <a href={`mailto:${SCHOOL_EMAIL}`}>{SCHOOL_EMAIL}</a></p>
          <p className="pub-footer-contact-note">
            Update this with your real contact details from the Contact page.
          </p>
          <Link to="/admission" className="pub-btn pub-btn-primary pub-footer-apply-btn">
            Apply for Admission <ChevronRightIcon size={14} />
          </Link>
        </div>
      </div>

      <div className="pub-footer-bottom">
        <span>© {year} {SCHOOL_NAME}. All rights reserved.</span>
        <span className="pub-footer-powered"><SparkIcon size={13} /> Website by <SparkEdgeBadge /></span>
      </div>
    </footer>
  );
}
