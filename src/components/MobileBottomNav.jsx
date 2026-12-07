import { useEffect, useState } from 'react';

export default function MobileBottomNav({
  routePage,
  waUrl,
  projectWaUrl,
  onBackToPortfolio,
}) {
  const [activeTab, setActiveTab] = useState('home');

  useEffect(() => {
    if (routePage === 'services') {
      setActiveTab('services');
      return;
    }
    if (routePage === 'project') {
      setActiveTab('portfolio');
      return;
    }

    const updateActiveOnScroll = () => {
      const y = window.scrollY + 160;
      const contactTop = document.getElementById('contact')?.offsetTop ?? Infinity;
      const portfolioTop = document.getElementById('portfolio')?.offsetTop ?? Infinity;
      const servicesTop = document.getElementById('services')?.offsetTop ?? Infinity;

      if (y >= contactTop) setActiveTab('contact');
      else if (y >= portfolioTop) setActiveTab('portfolio');
      else if (y >= servicesTop) setActiveTab('services');
      else setActiveTab('home');
    };

    updateActiveOnScroll();
    window.addEventListener('scroll', updateActiveOnScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateActiveOnScroll);
  }, [routePage]);

  const goTo = (hash, tab) => {
    setActiveTab(tab);
    if (hash === '#/services') {
      window.location.hash = '#/services';
      return;
    }
    if (hash === '#') {
      window.location.hash = '';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.location.hash = hash;
    setTimeout(() => {
      const id = hash.replace('#', '');
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  if (routePage === 'project') {
    return (
      <nav className="mob-bottom-shell" aria-label="تنقل المشروع">
        <div className="mob-bottom-bar mob-bottom-bar--project">
          <button
            type="button"
            className="mob-back-pill"
            onClick={onBackToPortfolio}
          >
            <i className="fa-solid fa-arrow-right" />
            <span>كل الأعمال</span>
          </button>

          <button
            type="button"
            className="mob-nav-btn"
            onClick={() => goTo('#contact', 'contact')}
          >
            <i className="fa-regular fa-envelope" />
            <span>تواصل</span>
          </button>

          <a
            href={projectWaUrl || waUrl}
            target="_blank"
            rel="noreferrer"
            className="mob-wa-action"
          >
            <i className="fa-brands fa-whatsapp" />
            <span>اطلب مشابه</span>
          </a>
        </div>
      </nav>
    );
  }

  return (
    <nav className="mob-bottom-shell" aria-label="التنقل الرئيسي للموبايل">
      <div className="mob-bottom-bar">
        <button
          type="button"
          className={`mob-nav-btn ${activeTab === 'home' ? 'is-active' : ''}`}
          onClick={() => goTo('#', 'home')}
        >
          <i className="fa-solid fa-house" />
          <span>الرئيسية</span>
        </button>

        <button
          type="button"
          className={`mob-nav-btn ${activeTab === 'portfolio' ? 'is-active' : ''}`}
          onClick={() => goTo('#portfolio', 'portfolio')}
        >
          <i className="fa-solid fa-layer-group" />
          <span>الأعمال</span>
        </button>

        <button
          type="button"
          className={`mob-nav-btn ${activeTab === 'services' ? 'is-active' : ''}`}
          onClick={() => goTo('#/services', 'services')}
        >
          <i className="fa-solid fa-compass-drafting" />
          <span>الخدمات</span>
        </button>

        <button
          type="button"
          className={`mob-nav-btn ${activeTab === 'contact' ? 'is-active' : ''}`}
          onClick={() => goTo('#contact', 'contact')}
        >
          <i className="fa-solid fa-phone" />
          <span>تواصل</span>
        </button>

        <a
          href={waUrl}
          target="_blank"
          rel="noreferrer"
          className="mob-wa-action"
          aria-label="اطلب ماكيت عبر واتساب"
        >
          <i className="fa-brands fa-whatsapp" />
          <span>واتساب</span>
        </a>
      </div>
    </nav>
  );
}
