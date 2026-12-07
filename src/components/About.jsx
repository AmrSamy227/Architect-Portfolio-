import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import SpotlightCard from './reactbits/SpotlightCard';
import SplitText from './reactbits/SplitText';

const WORKFLOW_STEPS = [
  {
    id: 'cad',
    num: '01',
    title: 'دراسة اللوحات',
    icon: 'fa-compass-drafting',
    badge: 'CAD & 3D Max',
    desc: 'مراجعة المخططات المعمارية وتحديد مقياس الرسم الأنسب وتوزيع الكتل والطرق بدقة.',
    specs: ['مطابقة 100%', 'مراجعة المقياس', 'تحليل الإضاءة'],
  },
  {
    id: 'cut',
    num: '02',
    title: 'القطع والطباعة',
    icon: 'fa-cubes',
    badge: 'Laser & 3D Print',
    desc: 'تنفيذ الواجهات بالأكريليك المقطوع بالليزر وطباعة التفاصيل الدقيقة بتقنية 3D عالية الجودة.',
    specs: ['دقة 0.1 مم', 'أكريليك مستورد', 'ABS معالج'],
  },
  {
    id: 'led',
    num: '03',
    title: 'الإضاءة واللاندسكيب',
    icon: 'fa-lightbulb',
    badge: 'Smart LED',
    desc: 'برمجة إضاءة LED تفاعلية للتحكم بمراحل البيع مع تشكيل البحيرات بالريزن والمسطحات الخضراء.',
    specs: ['تحكم لاسلكي', 'بحيرات ريزن', 'تشجير يدوي'],
  },
  {
    id: 'ship',
    num: '04',
    title: 'التغليف والتركيب',
    icon: 'fa-truck-fast',
    badge: 'Delivery',
    desc: 'تغليف احترافي بصناديق مخصصة وشحن آمن مع التركيب والتشغيل الكامل في مقر المعرض.',
    specs: ['صناديق حماية', 'تركيب ميداني', 'ضمان تشغيل'],
  },
];

function AnimatedCount({ value }) {
  const [display, setDisplay] = useState(value);
  const ref = useRef(null);
  const animatedRef = useRef(false);

  useEffect(() => {
    const match = String(value).match(/\d+/);
    if (!match) {
      setDisplay(value);
      return;
    }
    const target = Number(match[0]);
    const prefix = String(value).slice(0, match.index);
    const suffix = String(value).slice(match.index + match[0].length);

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting || animatedRef.current) return;
        animatedRef.current = true;
        observer.disconnect();
        const start = performance.now();
        const step = (now) => {
          const k = Math.min(1, (now - start) / 1400);
          const eased = 1 - Math.pow(1 - k, 3);
          setDisplay(`${prefix}${Math.round(target * eased)}${suffix}`);
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      },
      { threshold: 0.2 }
    );

    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [value]);

  return (
    <h5 ref={ref} className="count">
      {display}
    </h5>
  );
}

export default function About({ profile }) {
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const activeStep = WORKFLOW_STEPS[activeStepIdx];

  return (
    <section id="about" className="about-section">
      <div className="container">
        <motion.div
          className="section-header"
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
        >
          <b className="no">01</b>
          <div>
            <span className="lbl">نبذة تعريفية</span>
            <h3>
              <SplitText text={profile.aboutTitle} triggerOnScroll delay={0.05} />
            </h3>
          </div>
        </motion.div>

        <div className="about-grid">
          <motion.div
            className="about-text"
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, delay: 0.08, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <h4>دقة هندسية تليق بمشاريع التطوير العقاري</h4>
            <p>{profile.aboutText}</p>

            {/* Modern Bento Metrics Strip */}
            <div className="bento-stats-bar">
              <div className="bento-stat-item">
                <AnimatedCount value={profile.experienceYears} />
                <span>سنوات خبرة</span>
              </div>
              <div className="bento-stat-item">
                <AnimatedCount value={profile.completedProjects} />
                <span>ماكيت منفذ</span>
              </div>
              <div className="bento-stat-item">
                <AnimatedCount value={profile.clientsCount} />
                <span>شركة تطوير عقاري</span>
              </div>
            </div>

            {/* Interactive Modern Stepper Bento Card */}
            <div className="bento-process-card">
              <div className="bento-process-tabs" role="tablist" aria-label="مراحل التنفيذ">
                {WORKFLOW_STEPS.map((step, idx) => {
                  const isActive = idx === activeStepIdx;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`bento-tab ${isActive ? 'is-active' : ''}`}
                      onClick={() => setActiveStepIdx(idx)}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="aboutStepPill"
                          className="bento-tab-bg"
                          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                        />
                      )}
                      <span className="bento-tab-content">
                        <small>{step.num}</small> {step.title}
                      </span>
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeStep.id}
                  className="bento-process-body"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.24, ease: [0.2, 0.7, 0.2, 1] }}
                >
                  <div className="bento-process-head">
                    <div className="bento-process-icon">
                      <i className={`fa-solid ${activeStep.icon}`} />
                    </div>
                    <div>
                      <span className="bento-process-badge" dir="ltr">
                        {activeStep.badge}
                      </span>
                      <h5>{activeStep.title}</h5>
                    </div>
                  </div>
                  <p>{activeStep.desc}</p>
                  <div className="bento-process-chips">
                    {activeStep.specs.map((spec) => (
                      <span key={spec}>
                        <i className="fa-solid fa-check" /> {spec}
                      </span>
                    ))}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>

          <motion.div
            className="about-eng-col"
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, delay: 0.16, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <SpotlightCard
              className="about-card about-card--dark eng-profile-card"
              theme="dark"
              spotlightColor="#ffffff"
              intensity={0.15}
              spotlightSize={240}
              softness={0.7}
              shape="circle"
              borderGlow={0.6}
              proximity={80}
              smoothing={0.3}
              grain={0}
              ambient={false}
              flare
              style={{
                '--spotlight-card-surface': '#161513',
                '--spotlight-card-border': 'rgba(255, 255, 255, 0.09)',
                '--spotlight-card-shadow': '0 28px 60px -28px rgba(0, 0, 0, 0.7)',
                padding: '30px',
                borderRadius: '24px',
              }}
            >
              <div className="eng-top-row">
                <div className="eng-avatar">
                  <i className="fa-solid fa-helmet-safety" />
                </div>
                <span className="eng-location">
                  <i className="fa-solid fa-location-dot" /> {profile.location}
                </span>
              </div>

              <h4 className="eng-name">{profile.engineerName}</h4>
              <p className="eng-role">المؤسس والمدير التنفيذي · مهندس ماكيتات معمارية</p>

              <div className="eng-tags">
                <span dir="ltr">CAD &amp; 3D Max</span>
                <span>أكريليك وليزر</span>
                <span dir="ltr">LED ذكية</span>
              </div>

              <div className="eng-metrics">
                <div>
                  <strong>{profile.experienceYears}</strong>
                  <span>سنوات خبرة</span>
                </div>
                <div>
                  <strong>{profile.completedProjects}</strong>
                  <span>ماكيت منفذ</span>
                </div>
                <div>
                  <strong>{profile.clientsCount}</strong>
                  <span>شركة تطوير</span>
                </div>
              </div>

              <ul className="eng-notes">
                <li>
                  <i className="fa-solid fa-check-circle" /> مطابقة تامة للوحات الهندسية والواجهات
                </li>
                <li>
                  <i className="fa-solid fa-check-circle" /> التزام صارم بمواعيد المعارض العقارية والشحن
                </li>
              </ul>

              <a href="#contact" className="eng-cta-btn">
                تواصل مع المهندس <i className="fa-solid fa-arrow-left" />
              </a>
            </SpotlightCard>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
