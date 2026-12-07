import { useEffect, useState } from 'react';
import Magnet from './reactbits/Magnet';
import GooeyNav from './reactbits/GooeyNav';

const NAV_ITEMS = [
  { label: 'من نحن', href: '#about' },
  { label: 'خدماتنا', href: '#/services' },
  { label: 'سابقة الأعمال', href: '#portfolio' },
  { label: 'تواصل معنا', href: '#contact' },
];

export default function Navbar({ profile, waUrl, darkHero = false }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('menu-open', menuOpen);
    document.documentElement.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.classList.remove('menu-open');
      document.documentElement.style.overflow = '';
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  const handleNavClick = (_index, item) => {
    if (item.href === '#/services') {
      window.location.hash = '#/services';
      return;
    }
    if (
      window.location.hash.startsWith('#/project/') ||
      window.location.hash === '#/services'
    ) {
      window.location.hash = item.href;
    }
  };

  return (
    <>
      <nav className={`navbar ${scrolled ? 'scrolled' : ''} ${darkHero ? 'navbar--on-dark' : ''}`}>
        <div className="container nav-content">
          <a href="#" className="brand">
            {profile.logoUrl && profile.logoUrl.trim() !== '' ? (
              <img src={profile.logoUrl} alt="Logo" className="brand-logo-img" />
            ) : (
              <div className="brand-icon">
                <i className="fa-solid fa-compass-drafting" />
              </div>
            )}
            <div className="brand-text">
              <h1>{profile.brandName}</h1>
              <span>{profile.engineerName}</span>
            </div>
          </a>

          <div className="nav-gooey-wrap">
            <GooeyNav
              items={NAV_ITEMS}
              initialActiveIndex={window.location.hash === '#/services' ? 1 : 0}
              theme="light"
              size="md"
              frame
              particleCount={15}
              spread={56}
              animationTime={600}
              timeVariance={300}
              gooeyness={0.5}
              wobble={0.5}
              hoverEffect
              pillColor="#17150f"
              onChange={handleNavClick}
              style={{
                '--gn-frame': 'rgba(244, 240, 230, 0.88)',
                '--gn-frame-edge': 'rgba(23, 21, 15, 0.1)',
                '--gn-ink': '#17150f',
                '--gn-muted': '#5b5447',
                fontFamily: 'var(--ff)',
                fontWeight: 600,
              }}
            />
          </div>

          <Magnet padding={30} magnetStrength={4}>
            <a href={waUrl} target="_blank" rel="noreferrer" className="btn btn-primary">
              <i className="fa-brands fa-whatsapp" /> اطلب ماكيت
            </a>
          </Magnet>

          <button
            type="button"
            className="menu-btn"
            aria-label="القائمة"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </nav>

      <div className="mobile-menu">
        <a className="m-link" href="#about" onClick={closeMenu}>
          من نحن <small>01</small>
        </a>
        <a className="m-link" href="#/services" onClick={closeMenu}>
          خدماتنا <small>02</small>
        </a>
        <a className="m-link" href="#portfolio" onClick={closeMenu}>
          سابقة الأعمال <small>03</small>
        </a>
        <a className="m-link" href="#contact" onClick={closeMenu}>
          تواصل معنا <small>04</small>
        </a>
        <a
          href={waUrl}
          target="_blank"
          rel="noreferrer"
          className="btn btn-whatsapp"
          onClick={closeMenu}
        >
          <i className="fa-brands fa-whatsapp" /> اطلب ماكيت
        </a>
      </div>
    </>
  );
}
