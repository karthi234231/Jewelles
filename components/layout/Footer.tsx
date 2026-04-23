"use client";

import FontSizeToggle from '@/components/common/FontSizeToggle';
import { useLanguage } from '@/context/LanguageContext';
import '../../styles/components/footer.css';

const Footer = () => {
  const { t } = useLanguage();

  return (
    <footer>
      <div className="footer-container">
        {/* Accessibility + Text Size row */}
        <div className="footer-top-bar">
          <FontSizeToggle />
        </div>

        <div className="footer-grid">
          {/* Business Info */}
          <div>
            <h3>JOJEWELLS</h3>
            <p className="text-gray-400">
              Sanjana Estates, Bhimavaram<br />
              Andhra Pradesh &ndash; 534202
            </p>
          </div>

          {/* Contact Info */}
          <div>
            <h3>Contact</h3>
            <p className="text-gray-400 mb-2">
              Phone:{' '}
              <a
                href="tel:+919553627999"
                aria-label="Call us at +91 9553627999"
                className="footer-tel-link"
              >
                +91 9553627999
              </a>
            </p>
            <a
              href="https://wa.me/919553627999"
              target="_blank"
              rel="noopener noreferrer"
              className="contact-btn"
              aria-label="Chat with us on WhatsApp"
            >
              Chat on WhatsApp
            </a>
          </div>

          {/* Quick Links */}
          <div>
            <h3>Quick Links</h3>
            <nav aria-label="Footer quick links">
              <ul className="footer-quick-links">
                <li><a href="/">{t('home')}</a></li>
                <li><a href="/collections">{t('collections')}</a></li>
                <li><a href="/cart">{t('cart')}</a></li>
                <li><a href="/wishlist">{t('wishlist')}</a></li>
                <li><a href="/how-to-order">How to Order</a></li>
                <li><a href="/blog">Blog</a></li>
              </ul>
            </nav>
          </div>

          {/* Social + Hours */}
          <div>
            <h3>Follow Us</h3>
            <a
              href="https://instagram.com/karthii_k1"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-instagram-link"
              aria-label="Follow us on Instagram @karthii_k1"
            >
              {/* Instagram icon */}
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
              </svg>
              <span>Instagram</span>
            </a>

            <div className="mt-4">
              <h4>Opening Hours</h4>
              <p className="text-gray-400 text-sm">Weekdays: 10:00 AM &ndash; 10:00 PM</p>
              <p className="text-gray-400 text-sm">Weekends: 10:00 AM &ndash; 9:00 PM</p>
              <p className="text-gray-400 text-sm">Closed on Sundays</p>
            </div>
          </div>
        </div>

        {/* Copyright */}
        <div className="footer-bottom">
          <p>&copy; 2026 JoJewells Luxury Brand. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
