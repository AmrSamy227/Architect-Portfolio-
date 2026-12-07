import { lazy, Suspense, useEffect, useState } from 'react';
import { motion, useScroll, useSpring } from 'motion/react';
import { fetchSiteDataFromSupabase, loadAppData } from './data/siteData';
import { trackSiteEvent } from './lib/siteActivity';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import About from './components/About';
import Services from './components/Services';
import Portfolio from './components/Portfolio';
import ClientsTestimonials from './components/ClientsTestimonials';
import Contact from './components/Contact';
import Footer from './components/Footer';
import FloatingActions from './components/FloatingActions';
import MobileBottomNav from './components/MobileBottomNav';
import ProjectDetail from './components/ProjectDetail';
import ServicesPage from './components/ServicesPage';

const AdminPanel = lazy(() => import('./components/AdminPanel'));

const MARQUEE_ITEMS = [
  { icon: 'fa-ruler-combined', text: 'مقاييس رسم دقيقة 1:50 — 1:500' },
  { icon: 'fa-cubes', text: 'قطع ليزر أكريليك وطباعة 3D' },
  { icon: 'fa-lightbulb', text: 'إضاءة LED تفاعلية لمراحل البيع' },
  { icon: 'fa-compass-drafting', text: 'مطابقة هندسية للوحات CAD & 3D Max' },
  { icon: 'fa-city', text: 'ماكيتات كمبوندات وأبراج ومولات' },
  { icon: 'fa-truck-fast', text: 'شحن آمن وتركيب في المعارض' },
];

function parseRoute() {
  const hash = window.location.hash || '';
  if (hash === '#/admin') return { page: 'admin', projectId: null };
  if (hash === '#/services') return { page: 'services', projectId: null };
  const match = hash.match(/^#\/project\/(\d+)/);
  if (match) return { page: 'project', projectId: Number(match[1]) };
  return { page: 'home', projectId: null };
}

export default function App() {
  const [appData, setAppData] = useState(loadAppData);
  const [route, setRoute] = useState(parseRoute);

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 26,
    restDelta: 0.001,
  });

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseRoute());
    };
    const onKeyDown = (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        window.location.hash = '#/admin';
      }
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Reactive scroll-state class for smooth animated scrollbars & progress glow
  useEffect(() => {
    let scrollTimer = null;
    const root = document.documentElement;
    const onAnyScroll = () => {
      if (!root.classList.contains('is-scrolling')) {
        root.classList.add('is-scrolling');
      }
      if (scrollTimer) window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => {
        root.classList.remove('is-scrolling');
      }, 450);
    };
    document.addEventListener('scroll', onAnyScroll, { passive: true, capture: true });
    return () => {
      if (scrollTimer) window.clearTimeout(scrollTimer);
      root.classList.remove('is-scrolling');
      document.removeEventListener('scroll', onAnyScroll, { capture: true });
    };
  }, []);

  // Track anonymous page views & contact link interactions (WhatsApp, Phone, Email)
  useEffect(() => {
    if (route.page === 'admin') return;
    if (route.page === 'home') {
      trackSiteEvent('page_view', { targetId: 'home', targetLabel: 'الصفحة الرئيسية' });
    } else if (route.page === 'services') {
      trackSiteEvent('page_view', { targetId: 'services', targetLabel: 'صفحة الخدمات' });
    }
  }, [route.page]);

  useEffect(() => {
    const onGlobalLinkClick = (e) => {
      const anchor = e.target?.closest?.('a');
      if (!anchor) return;
      const href = anchor.getAttribute('href') || '';
      if (href.includes('wa.me/')) {
        trackSiteEvent('whatsapp_click', {
          targetId: window.location.hash || 'home',
          targetLabel: anchor.textContent?.trim().slice(0, 80) || 'واتساب',
        });
      } else if (href.startsWith('tel:')) {
        trackSiteEvent('phone_click', {
          targetId: href.replace('tel:', ''),
          targetLabel: 'نسخ / اتصال هاتفي',
        });
      } else if (href.startsWith('mailto:')) {
        trackSiteEvent('email_click', {
          targetId: href.replace('mailto:', ''),
          targetLabel: 'بريد إلكتروني',
        });
      }
    };
    document.addEventListener('click', onGlobalLinkClick, true);
    return () => document.removeEventListener('click', onGlobalLinkClick, true);
  }, []);

  useEffect(() => {
    let active = true;
    fetchSiteDataFromSupabase().then((remote) => {
      if (active && remote) {
        setAppData(remote);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (route.page === 'home') {
      const { brandName, engineerName } = appData.profile;
      document.title = `${brandName} | ${engineerName}`;

      const hash = window.location.hash;
      if (hash && !hash.startsWith('#/') && hash.length > 1) {
        const targetId = hash.slice(1);
        const timer = window.setTimeout(() => {
          const el = document.getElementById(targetId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 90);
        return () => window.clearTimeout(timer);
      }
    }
  }, [appData.profile, route.page]);

  const openProjectPage = (proj) => {
    window.location.hash = `#/project/${proj.id}`;
  };

  const goHomeToPortfolio = () => {
    window.location.hash = '';
    setTimeout(() => {
      document.getElementById('portfolio')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  if (route.page === 'admin') {
    return (
      <Suspense
        fallback={
          <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--bg)', color: 'var(--mute)' }}>
            جاري تحميل لوحة الإدارة...
          </div>
        }
      >
        <AdminPanel
          appData={appData}
          onUpdateData={setAppData}
          onBack={() => {
            window.location.hash = '';
          }}
        />
      </Suspense>
    );
  }

  const profile = appData.profile;
  const cleanWa = (profile.whatsapp || '').replace(/[^0-9]/g, '');
  const waUrl = `https://wa.me/${cleanWa}?text=${encodeURIComponent(
    `مرحباً ${profile.engineerName}، أرغب في الاستفسار عن تنفيذ ماكيت معماري.`
  )}`;

  const activeProject =
    route.page === 'project'
      ? appData.projects.find((p) => p.id === route.projectId) ||
        appData.projects[0]
      : null;

  if (route.page === 'services') {
    return (
      <>
        <motion.div className="scroll-progress-bar" style={{ scaleX }} />
        <Navbar profile={profile} waUrl={waUrl} />
        <ServicesPage
          waUrl={waUrl}
          onBackHome={() => {
            window.location.hash = '';
          }}
        />
        <Footer
          profile={profile}
          onOpenAdmin={() => {
            window.location.hash = '#/admin';
          }}
        />
        <FloatingActions waUrl={waUrl} />
        <MobileBottomNav
          routePage="services"
          waUrl={waUrl}
          onBackToPortfolio={goHomeToPortfolio}
        />
      </>
    );
  }

  if (activeProject) {
    const projectWaUrl = `https://wa.me/${cleanWa}?text=${encodeURIComponent(
      `مرحباً ${profile.engineerName}، أعجبني مشروع "${activeProject.title}" وأرغب في الاستفسار عن تنفيذ ماكيت مشابه.`
    )}`;
    return (
      <>
        <motion.div className="scroll-progress-bar" style={{ scaleX }} />
        <Navbar profile={profile} waUrl={waUrl} darkHero />
        <ProjectDetail
          project={activeProject}
          projects={appData.projects}
          profile={profile}
          waUrl={waUrl}
          onSelectProject={openProjectPage}
          onBackHome={goHomeToPortfolio}
        />
        <Footer
          profile={profile}
          onOpenAdmin={() => {
            window.location.hash = '#/admin';
          }}
        />
        <FloatingActions waUrl={waUrl} />
        <MobileBottomNav
          routePage="project"
          waUrl={waUrl}
          projectWaUrl={projectWaUrl}
          onBackToPortfolio={goHomeToPortfolio}
        />
      </>
    );
  }

  return (
    <>
      <motion.div className="scroll-progress-bar" style={{ scaleX }} />
      <Navbar profile={profile} waUrl={waUrl} />
      <Hero profile={profile} />
      <div className="arch-marquee" aria-label="مميزات الاستوديو">
        <div className="arch-marquee-viewport">
          <div className="arch-marquee-track">
            {[0, 1].map((dup) => (
              <div key={dup} className="arch-marquee-group" aria-hidden={dup === 1}>
                {MARQUEE_ITEMS.map((item, idx) => (
                  <span key={`${dup}-${idx}`} className="arch-marquee-item">
                    <span className="arch-marquee-sep" aria-hidden="true">✦</span>
                    <span>{item.text}</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <About profile={profile} />
      <Services
        services={appData.services}
        onOpenServicesPage={() => {
          window.location.hash = '#/services';
        }}
      />
      <Portfolio
        projects={appData.projects}
        onSelectProject={openProjectPage}
      />
      <ClientsTestimonials
        clients={appData.clients}
        testimonials={appData.testimonials}
      />
      <Contact profile={profile} cleanWa={cleanWa} waUrl={waUrl} />
      <Footer
        profile={profile}
        onOpenAdmin={() => {
          window.location.hash = '#/admin';
        }}
      />
      <FloatingActions waUrl={waUrl} />
      <MobileBottomNav
        routePage="home"
        waUrl={waUrl}
        onBackToPortfolio={goHomeToPortfolio}
      />
    </>
  );
}
