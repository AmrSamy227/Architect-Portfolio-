import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import SplitText from './reactbits/SplitText';
import TiltedCard from './reactbits/TiltedCard';

const VIEW_OPTIONS = [
  { id: 'grid', label: 'شبكة', icon: 'fa-table-cells-large' },
  { id: 'list', label: 'قائمة', icon: 'fa-bars-staggered' },
  { id: 'cols', label: 'أعمدة', icon: 'fa-table-columns' },
];

const PROJECTS_PER_PAGE = 9;

export default function Portfolio({ projects, onSelectProject }) {
  const [activeFilter, setActiveFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [viewMode, setViewMode] = useState('grid');
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const carouselRef = useRef(null);

  useEffect(() => {
    const touchMq = window.matchMedia('(hover: none), (pointer: coarse)');
    const mobMq = window.matchMedia('(max-width: 768px)');
    const update = () => {
      setIsTouchDevice(touchMq.matches);
      setIsMobile(mobMq.matches);
    };
    update();
    touchMq.addEventListener?.('change', update);
    mobMq.addEventListener?.('change', update);
    return () => {
      touchMq.removeEventListener?.('change', update);
      mobMq.removeEventListener?.('change', update);
    };
  }, []);

  const categories = [...new Set(projects.map((p) => p.category).filter(Boolean))];
  const filtered =
    activeFilter === 'all'
      ? projects
      : projects.filter((proj) => proj.category === activeFilter);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PROJECTS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * PROJECTS_PER_PAGE,
    safePage * PROJECTS_PER_PAGE
  );

  const initialSlide =
    paginated.length > 2 ? Math.floor((paginated.length - 1) / 2) : 0;

  const centerSlideInCarousel = useCallback((idx, smooth = false) => {
    const container = carouselRef.current;
    const targetCard = container?.children[idx];
    if (!container || !targetCard) return;
    const containerRect = container.getBoundingClientRect();
    const cardRect = targetCard.getBoundingClientRect();
    const delta =
      cardRect.left +
      cardRect.width / 2 -
      (containerRect.left + containerRect.width / 2);
    container.scrollTo({
      left: container.scrollLeft + delta,
      behavior: smooth ? 'smooth' : 'auto',
    });
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeFilter]);

  useEffect(() => {
    setActiveSlide(initialSlide);
    if (!isMobile || !carouselRef.current) return;
    const raf = requestAnimationFrame(() => {
      centerSlideInCarousel(initialSlide, false);
    });
    return () => cancelAnimationFrame(raf);
  }, [activeFilter, safePage, isMobile, initialSlide, centerSlideInCarousel]);

  const handleCarouselScroll = useCallback(() => {
    const el = carouselRef.current;
    if (!el || !isMobile) return;
    const containerRect = el.getBoundingClientRect();
    const containerCenter = containerRect.left + containerRect.width / 2;

    let closestIdx = 0;
    let closestDist = Infinity;
    const cards = el.children;
    for (let i = 0; i < cards.length; i++) {
      const rect = cards[i].getBoundingClientRect();
      const cardCenter = rect.left + rect.width / 2;
      const dist = Math.abs(cardCenter - containerCenter);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = i;
      }
    }
    setActiveSlide(closestIdx);
  }, [isMobile]);

  const scrollToSlide = (idx) => {
    setActiveSlide(idx);
    centerSlideInCarousel(idx, true);
  };

  return (
    <section id="portfolio" className="portfolio-section">
      <div className="container">
        <motion.div
          className="section-header"
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
        >
          <b className="no">03</b>
          <div>
            <span className="lbl">معرض المشاريع</span>
            <h3>
              <SplitText text="نماذج من أعمالنا السابقة" triggerOnScroll delay={0.05} />
            </h3>
          </div>
        </motion.div>

        <div className="portfolio-toolbar">
          <div className="filter-buttons">
            <button
              type="button"
              className={`filter-btn ${activeFilter === 'all' ? 'active' : ''}`}
              onClick={() => setActiveFilter('all')}
            >
              جميع المشاريع
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`filter-btn ${activeFilter === cat ? 'active' : ''}`}
                onClick={() => setActiveFilter(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="view-switch">
            {VIEW_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={viewMode === opt.id ? 'active' : ''}
                onClick={() => setViewMode(opt.id)}
              >
                <i className={`fa-solid ${opt.icon}`} /> {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div
          ref={carouselRef}
          className={`projects-grid v-${viewMode} ${
            isMobile ? 'projects-peek-carousel' : ''
          }`}
          onScroll={handleCarouselScroll}
        >
          {paginated.length === 0 ? (
            <p
              style={{
                textAlign: 'center',
                gridColumn: '1 / -1',
                color: 'var(--mute)',
              }}
            >
              لا توجد مشاريع في هذا القسم حالياً.
            </p>
          ) : (
            paginated.map((proj, i) => {
              const isActiveCard = isMobile && activeSlide === i;
              const globalIndex = (safePage - 1) * PROJECTS_PER_PAGE + i;
              return (
                <motion.article
                  key={proj.id}
                  layout={!isMobile}
                  className={`project-card ${isActiveCard ? 'is-peek-active' : ''}`}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{
                    layout: { duration: 0.55, ease: [0.2, 0.8, 0.2, 1] },
                    opacity: { duration: 0.5, delay: (i % 3) * 0.06 },
                    y: { duration: 0.5, delay: (i % 3) * 0.06 },
                  }}
                  onClick={() => {
                    if (isMobile && !isActiveCard) {
                      scrollToSlide(i);
                    } else {
                      onSelectProject(proj);
                    }
                  }}
                >
                  <div className="project-img-wrap">
                    <TiltedCard
                      imageSrc={proj.coverImage}
                      altText={proj.title}
                      containerWidth="100%"
                      containerHeight="100%"
                      imageWidth="100%"
                      imageHeight="100%"
                      rotateAmplitude={isTouchDevice ? 0 : 9}
                      scaleOnHover={isTouchDevice ? 1 : 1.04}
                      showMobileWarning={false}
                      showTooltip={false}
                      displayOverlayContent={true}
                      overlayContent={
                        <div className="project-img-badges">
                          <span className="project-category-badge">{proj.category}</span>
                          <span className="project-scale-badge" dir="ltr">
                            {String(globalIndex + 1).padStart(2, '0')} · {proj.scale || '1:100'}
                          </span>
                        </div>
                      }
                      radius={12}
                      shadow={false}
                      glareColor="#f7cd8b"
                      glareOpacity={0.22}
                    />
                  </div>

                  <div className="project-body">
                    {proj.client && (
                      <span className="project-client">
                        <i className="fa-solid fa-building" /> {proj.client}
                      </span>
                    )}
                    <h4>{proj.title}</h4>
                    <p>{proj.description}</p>

                    <div className="project-card-footer">
                      <span className="project-duration">
                        <i className="fa-regular fa-clock" /> {proj.duration || 'غير محدد'}
                      </span>
                      <span className="view-details-link">
                        استعراض الماكيت <i className="fa-solid fa-arrow-left" />
                      </span>
                    </div>
                  </div>
                  <span className="bar" />
                </motion.article>
              );
            })
          )}
        </div>

        {isMobile && paginated.length > 1 && (
          <div className="peek-dots" role="tablist" aria-label="مؤشر المشاريع">
            {paginated.map((proj, idx) => (
              <button
                key={proj.id}
                type="button"
                role="tab"
                aria-selected={activeSlide === idx}
                aria-label={`مشروع ${idx + 1}: ${proj.title}`}
                className={`peek-dot ${activeSlide === idx ? 'is-active' : ''}`}
                onClick={() => scrollToSlide(idx)}
              />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <nav className="portfolio-pagination" aria-label="صفحات المشاريع">
            <button
              type="button"
              className="portfolio-page-btn"
              disabled={safePage <= 1}
              onClick={() => {
                setCurrentPage((p) => Math.max(1, p - 1));
                document.getElementById('portfolio')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              <i className="fa-solid fa-arrow-right" /> السابق
            </button>
            <div className="portfolio-page-nums">
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  className={`portfolio-page-num ${safePage === pageNum ? 'is-active' : ''}`}
                  onClick={() => {
                    setCurrentPage(pageNum);
                    document.getElementById('portfolio')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  {pageNum}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="portfolio-page-btn"
              disabled={safePage >= totalPages}
              onClick={() => {
                setCurrentPage((p) => Math.min(totalPages, p + 1));
                document.getElementById('portfolio')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              التالي <i className="fa-solid fa-arrow-left" />
            </button>
          </nav>
        )}
      </div>
    </section>
  );
}
