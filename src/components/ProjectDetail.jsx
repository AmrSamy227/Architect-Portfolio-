import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import SplitText from './reactbits/SplitText';
import Magnet from './reactbits/Magnet';
import { trackSiteEvent } from '../lib/siteActivity';

const DEFAULT_PRINCIPLES = [
  {
    num: '01',
    title: 'التخطيط',
    desc: 'توزيع الكتل والمباني على المخطط العمراني بدقة المقياس.',
  },
  {
    num: '02',
    title: 'اللاندسكيب',
    desc: 'بحيرات صناعية ومسطحات خضراء وطرق داخلية متكاملة.',
  },
  {
    num: '03',
    title: 'الإضاءة',
    desc: 'إضاءة LED ذكية مقسمة على مراحل البيع والتسليم.',
  },
  {
    num: '04',
    title: 'التشطيب',
    desc: 'أكريليك وراتنج وخشب بتشطيب يدوي عالي الدقة.',
  },
];

export default function ProjectDetail({
  project,
  projects,
  profile,
  waUrl,
  onSelectProject,
  onBackHome,
}) {
  const images =
    project.gallery && project.gallery.length > 0
      ? project.gallery
      : [project.coverImage];

  const [heroImgIdx, setHeroImgIdx] = useState(0);

  useEffect(() => {
    setHeroImgIdx(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.title = `${project.title} | ${profile.brandName}`;
  }, [project, profile.brandName]);

  // Track project_view keyed strictly on project.id so background data refresh never double-counts
  useEffect(() => {
    if (!project?.id) return;
    trackSiteEvent('project_view', {
      targetId: String(project.id),
      targetLabel: project.title,
    });
  }, [project?.id, project?.title]);

  const currentIdx = projects.findIndex((p) => p.id === project.id);
  const prevProject =
    projects[(currentIdx - 1 + projects.length) % projects.length];
  const nextProject = projects[(currentIdx + 1) % projects.length];

  const cleanWa = (profile.whatsapp || '').replace(/[^0-9]/g, '');
  const projectWaUrl = `https://wa.me/${cleanWa}?text=${encodeURIComponent(
    `مرحباً ${profile.engineerName}، أعجبني مشروع "${project.title}" وأرغب في الاستفسار عن تنفيذ ماكيت مشابه.`
  )}`;

  const principles = project.principles || DEFAULT_PRINCIPLES;

  // Ensure at least 3 gallery slots for the editorial 1+2 layout
  const mainGalleryImg = images[0];
  const subGalleryImg1 =
    images[1] ||
    'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=900&q=80';
  const subGalleryImg2 =
    images[2] ||
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80';

  return (
    <div className="pd-page">
      {/* Dark Architectural Hero */}
      <header className="pd-hero">
        <div className="container">
          <div className="pd-top-specs">
            <div>
              <span>01</span>
              <strong>{project.title}</strong>
            </div>
            <div>
              <span>02</span>
              <strong>{profile.location}</strong>
            </div>
            <div>
              <span>03</span>
              <strong dir="ltr">مقياس {project.scale || '1:100'}</strong>
            </div>
            <div>
              <span>04</span>
              <strong>{project.year || '2026'}</strong>
            </div>
          </div>

          <button type="button" className="pd-back-link" onClick={onBackHome}>
            <i className="fa-solid fa-arrow-right" /> كل الأعمال
          </button>

          <div className="pd-hero-grid">
            <div className="pd-hero-info">
              <h1>
                <SplitText text={project.title} delay={0.05} duration={0.75} />
              </h1>
              <div className="pd-hero-badges">
                <span className="pd-badge-gold">{project.category}</span>
                <span className="pd-badge-dark">مكتمل</span>
                <span className="pd-badge-dark" dir="ltr">
                  {project.scale || '1:100'}
                </span>
              </div>
            </div>

            <motion.div
              className="pd-hero-media"
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
            >
              <img
                src={images[heroImgIdx] || project.coverImage}
                alt={project.title}
                onClick={() =>
                  setHeroImgIdx((prev) => (prev + 1) % images.length)
                }
              />

              <div className="pd-media-glass">
                <div className="pd-media-glass-top">
                  <span>مشروع {String(currentIdx + 1).padStart(3, '0')}</span>
                  <span dir="ltr">
                    {heroImgIdx + 1}/{images.length}
                  </span>
                </div>
                <strong className="pd-media-stat" dir="ltr">
                  {project.scale || '1:100'}
                </strong>
                <p>{project.description}</p>
              </div>

              {images.length > 1 && (
                <button
                  type="button"
                  className="pd-media-count"
                  onClick={() =>
                    setHeroImgIdx((prev) => (prev + 1) % images.length)
                  }
                >
                  <i className="fa-regular fa-images" /> {images.length} صور
                </button>
              )}
            </motion.div>
          </div>

          <div className="pd-bottom-pillars">
            {principles.map((p) => (
              <div key={p.num} className="pd-pillar-item">
                <span>{p.num}</span>
                <strong>{p.title}</strong>
              </div>
            ))}
          </div>
        </div>
      </header>

      {/* Overview Section */}
      <section className="pd-overview">
        <div className="container">
          <div className="pd-section-label">{'{ نظرة عامة }'}</div>

          <div className="pd-overview-grid">
            <aside className="pd-meta-table">
              <div className="pd-meta-row">
                <span>العميل</span>
                <strong>{project.client || 'شركة تطوير عقاري'}</strong>
              </div>
              <div className="pd-meta-row">
                <span>الحالة</span>
                <strong>مكتمل</strong>
              </div>
              <div className="pd-meta-row">
                <span>النوع</span>
                <strong>{project.category}</strong>
              </div>
              <div className="pd-meta-row">
                <span>مقياس الرسم</span>
                <strong dir="ltr">{project.scale || '1:100'}</strong>
              </div>
              <div className="pd-meta-row">
                <span>الفريق</span>
                <strong>
                  {profile.engineerName}، ورشة {profile.brandName}
                </strong>
              </div>
            </aside>

            <div className="pd-overview-content">
              <h2>{project.description}</h2>
              <div className="pd-overview-cols">
                <p>
                  تم تنفيذ المجسم وفق أحدث تقنيات القطع بالليزر للأكريليك والخشب
                  المعالج، مع مطابقة كاملة للوحات المعمارية ثنائية وثلاثية الأبعاد
                  ({project.scale || '1:100'}) لإبراز أدق تفاصيل الواجهات والمداخل
                  والممرات الداخلية.
                </p>
                <p>
                  زُوّد الماكيت بنظام إضاءة LED ذكي قابل للتحكم، يتيح عرض مراحل
                  المشروع والوحدات المتاحة والمباعة بشكل تفاعلي يسهّل العرض على
                  المستثمرين والعملاء داخل مقرات البيع والمعارض العقارية.
                </p>
              </div>
            </div>
          </div>

          {/* Big Stats Row */}
          <div className="pd-big-stats">
            <div className="pd-big-stat">
              <span>مقياس الرسم</span>
              <strong dir="ltr">{project.scale || '1:100'}</strong>
            </div>
            <div className="pd-big-stat">
              <span>مدة التنفيذ</span>
              <strong>{project.duration || '20 يوم'}</strong>
            </div>
            <div className="pd-big-stat">
              <span>إضاءة البيع</span>
              <strong>3 مراحل</strong>
            </div>
          </div>
        </div>
      </section>

      {/* Execution Principles */}
      <section className="pd-principles">
        <div className="container">
          <div className="pd-section-label">{'{ مبادئ التنفيذ }'}</div>
          <div className="pd-principles-grid">
            {principles.map((item) => (
              <div key={item.num} className="pd-principle-card">
                <span className="pd-p-num">{item.num}</span>
                <h4>{item.title}</h4>
                <p>{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Editorial Gallery (1 large + 2 side-by-side) */}
          <div className="pd-gallery">
            <div className="pd-gallery-wide">
              <img src={mainGalleryImg} alt={`${project.title} - رئيسي`} />
            </div>
            <div className="pd-gallery-row">
              <div className="pd-gallery-half">
                <img src={subGalleryImg1} alt={`${project.title} - تفصيل 1`} />
              </div>
              <div className="pd-gallery-half">
                <img src={subGalleryImg2} alt={`${project.title} - تفصيل 2`} />
              </div>
            </div>
          </div>

          {/* Warm Gold CTA Banner */}
          <div className="pd-cta-banner">
            <div>
              <h3>تخطط لمشروع ماكيت مشابه؟</h3>
              <p>
                شاركنا مخططاتك وسنعد لك عرضاً فنياً ومالياً بمقياس الرسم المناسب.
              </p>
            </div>
            <Magnet padding={30} magnetStrength={4}>
              <a
                href={projectWaUrl || waUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary pd-cta-btn"
              >
                ابدأ مشروعك <i className="fa-solid fa-arrow-left" />
              </a>
            </Magnet>
          </div>
        </div>
      </section>

      {/* Prev / Next Navigation */}
      <nav className="pd-project-nav" aria-label="التنقل بين المشاريع">
        <div className="container pd-project-nav-inner">
          <button
            type="button"
            className="pd-nav-card"
            onClick={() => onSelectProject(prevProject)}
          >
            <img src={prevProject.coverImage} alt={prevProject.title} />
            <div>
              <span>
                <i className="fa-solid fa-arrow-right" /> المشروع السابق
              </span>
              <strong>{prevProject.title}</strong>
            </div>
          </button>

          <button
            type="button"
            className="pd-all-btn"
            onClick={onBackHome}
          >
            {'{ كل المشاريع }'}
          </button>

          <button
            type="button"
            className="pd-nav-card pd-nav-card--next"
            onClick={() => onSelectProject(nextProject)}
          >
            <div>
              <span>
                المشروع التالي <i className="fa-solid fa-arrow-left" />
              </span>
              <strong>{nextProject.title}</strong>
            </div>
            <img src={nextProject.coverImage} alt={nextProject.title} />
          </button>
        </div>
      </nav>
    </div>
  );
}
