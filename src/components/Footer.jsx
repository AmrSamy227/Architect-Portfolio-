import { useRef, useState } from 'react';

export default function Footer({ profile, onOpenAdmin }) {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef(null);

  const handleStealthTap = () => {
    tapCountRef.current += 1;
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      onOpenAdmin?.();
      return;
    }
    tapTimerRef.current = setTimeout(() => {
      tapCountRef.current = 0;
    }, 2200);
  };

  const navigateToSection = (hash) => {
    window.location.hash = hash;
    if (hash !== '#/services' && hash !== '#/admin') {
      setTimeout(() => {
        const id = hash.replace('#', '');
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  const handleSubscribe = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail('');
    setTimeout(() => setSubscribed(false), 3500);
  };

  return (
    <footer className="site-footer">
      {/* Subtle isometric wireframe watermark */}
      <svg
        className="footer-cube-bg"
        viewBox="0 0 260 260"
        fill="none"
        aria-hidden="true"
      >
        <polygon
          points="130,18 238,80 238,204 130,248 22,204 22,80"
          stroke="rgba(250,248,243,0.06)"
          strokeWidth="1.2"
        />
        <polyline
          points="22,80 130,142 238,80"
          stroke="rgba(250,248,243,0.06)"
          strokeWidth="1.2"
        />
        <line
          x1="130"
          y1="142"
          x2="130"
          y2="248"
          stroke="rgba(250,248,243,0.06)"
          strokeWidth="1.2"
        />
        <line
          x1="76"
          y1="49"
          x2="184"
          y2="111"
          stroke="rgba(181,138,86,0.08)"
          strokeWidth="1"
        />
      </svg>

      <div className="container">
        <div className="footer-top-grid">
          {/* Brand & Newsletter */}
          <div className="footer-brand-col">
            <a href="#" className="footer-brand">
              <span className="footer-brand-mark">
                <i className="fa-solid fa-compass-drafting" />
              </span>
              <strong>{profile.brandName}</strong>
            </a>
            <p className="footer-tagline">
              ماكيتات معمارية وهندسية من القاهرة، بدقة المقياس وتفاصيل تُقنع
              المستثمر.
            </p>

            <div className="footer-newsletter">
              <h4>أخبار الورشة</h4>
              <p>
                رسائل قليلة في السنة: مشاريع جديدة، وصور من الورشة، ومواعيد
                المعارض.
              </p>
              <form className="footer-sub-form" onSubmit={handleSubscribe}>
                <input
                  type="email"
                  required
                  placeholder="البريد الإلكتروني"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-label="البريد الإلكتروني"
                />
                <button type="submit" className="footer-sub-btn">
                  {subscribed ? 'تم الاشتراك ✓' : 'اشترك'}
                  {!subscribed && <i className="fa-solid fa-arrow-left" />}
                </button>
              </form>
            </div>
          </div>

          {/* Navigation Columns */}
          <div className="footer-links-col">
            <span className="footer-col-label">الصفحات</span>
            <div className="footer-links-grid">
              <ul>
                <li>
                  <button type="button" onClick={() => navigateToSection('#portfolio')}>
                    الأعمال
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateToSection('#/services')}>
                    الخدمات
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateToSection('#about')}>
                    من نحن
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateToSection('#contact')}>
                    تواصل معنا
                  </button>
                </li>
              </ul>
              <ul>
                <li>
                  <button type="button" onClick={() => navigateToSection('#about')}>
                    الاستوديو
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateToSection('#services')}>
                    مراحل التنفيذ
                  </button>
                </li>
              </ul>
            </div>
          </div>

          {/* Studio Location & Hours */}
          <div className="footer-studio-col">
            <span className="footer-city">
              <i className="fa-solid fa-sun" /> القاهرة
            </span>
            <strong>الاستوديو والورشة</strong>
            <p>{profile.location}</p>
            <span className="footer-hours">
              السبت إلى الخميس، 9:00 ص إلى 6:00 م
            </span>
          </div>
        </div>

        <div className="footer-bottom-bar">
          <p onClick={handleStealthTap} style={{ userSelect: 'none' }}>
            {profile.brandName} {new Date().getFullYear()} &copy; | تنفيذ{' '}
            {profile.engineerName}
          </p>
          <div className="footer-bottom-links">
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
            {profile.instagram && (
              <a href={profile.instagram} target="_blank" rel="noreferrer">
                إنستغرام
              </a>
            )}
            {profile.facebook && (
              <a href={profile.facebook} target="_blank" rel="noreferrer">
                فيسبوك
              </a>
            )}
            {profile.linkedin && (
              <a href={profile.linkedin} target="_blank" rel="noreferrer">
                لينكدإن
              </a>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
