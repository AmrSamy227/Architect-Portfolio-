import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import SplitText from './reactbits/SplitText';
import Magnet from './reactbits/Magnet';
import TiltStackScroll from './ui/TiltStackScroll';

const SERVICE_CARDS = [
  {
    num: '01',
    title: 'ماكيتات الكمبوندات',
    kicker: 'مقياس 1:200 — 1:500',
    desc: 'تجسيد كامل للمخططات العمرانية واللاندسكيب والبحيرات الصناعية والطرق بمقاييس رسم دقيقة.',
    image:
      'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=85',
    alt: 'ماكيت كمبوند ومخطط عمراني متكامل مع لاندسكيب وبحيرات',
    accent: '#d4a96a',
    cta: 'اطلب ماكيت كمبوند',
    bullets: [
      'تخطيط عمراني دقيق',
      'لاندسكيب وبحيرات صناعية',
      'طرق وممرات داخلية',
      'مقياس رسم معتمد',
    ],
  },
  {
    num: '02',
    title: 'الأبراج والمولات',
    kicker: 'مقياس 1:100 — 1:150',
    desc: 'إبراز الواجهات الزجاجية والتفاصيل المعمارية للمولات والأبراج مع إضاءة داخلية وخارجية متكاملة.',
    image:
      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=85',
    alt: 'برج إداري وتجاري بواجهات زجاجية وتفاصيل معمارية دقيقة',
    accent: '#e2c08d',
    cta: 'اطلب ماكيت برج',
    bullets: [
      'واجهات أكريليك بالليزر',
      'تفاصيل الطوابق',
      'إضاءة داخلية وخارجية',
      'مجسمات قابلة للفك',
    ],
  },
  {
    num: '03',
    title: 'الفلل والوحدات',
    kicker: 'مقياس 1:50 — 1:75',
    desc: 'نماذج تفصيلية للفلل والقصور توضح التقسيم الداخلي والتشطيبات الخارجية بأعلى جودة.',
    image:
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=85',
    alt: 'فيلا مودرن مع حديقة ومسبح وتفاصيل تشطيب خارجية',
    accent: '#76c4b8',
    cta: 'اطلب ماكيت فيلا',
    bullets: [
      'سقف قابل للإزالة',
      'تفصيل الأثاث والتشطيبات',
      'حديقة ومسبح مصغر',
      'مقاسات من 1:50',
    ],
  },
  {
    num: '04',
    title: 'الإضاءة الذكية',
    kicker: 'تحكم ذكي · LED',
    desc: 'برمجة إضاءة LED تفاعلية للتحكم في إظهار مراحل المشروع والوحدات المتاحة والمباعة.',
    image:
      'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1200&q=85',
    alt: 'إضاءة معمارية ليلية ذكية للأبراج والماكيتات',
    accent: '#5bc0b3',
    cta: 'اطلب نظام إضاءة',
    bullets: [
      'برمجة مراحل البيع',
      'تحكم مستقل لكل وحدة',
      'إضاءة نهارية وليلية',
      'تشغيل عن بُعد',
    ],
  },
];

const STAGES = [
  {
    num: '01',
    title: 'دراسة المخططات',
    desc: 'نقرأ الرسومات والملفات ثلاثية الأبعاد ونحدد معك ما يجب أن يظهر في المجسم وما يمكن تبسيطه.',
    duration: '2 إلى 4 أيام',
  },
  {
    num: '02',
    title: 'المقياس والخامات',
    desc: 'اختيار مقياس الرسم الأنسب لمساحة العرض (1:50 إلى 1:500) وتحديد خامات الأكريليك والخشب والريزن.',
    duration: '1 إلى 2 يوم',
  },
  {
    num: '03',
    title: 'القطع والتصنيع',
    desc: 'تقطيع الواجهات والطوابق بالليزر فائق الدقة وطباعة العناصر المعمارية المعقدة بتقنية 3D.',
    duration: '5 إلى 10 أيام',
  },
  {
    num: '04',
    title: 'التجميع والتشطيب',
    desc: 'تجميع الكتل المعمارية وتنفيذ اللاندسكيب والبحيرات الصناعية والتشطيب اليدوي للألوان والخامات.',
    duration: '4 إلى 8 أيام',
  },
  {
    num: '05',
    title: 'الإضاءة والبرمجة',
    desc: 'تمديد وحدات LED الداخلية والخارجية وبرمجة لوحة التحكم لإبراز مراحل البيع والوحدات المتاحة.',
    duration: '2 إلى 4 أيام',
  },
  {
    num: '06',
    title: 'التسليم والتركيب',
    desc: 'تغليف الماكيت في صناديق حماية مخصصة وشحنه وتركيبه وتشغيله بالكامل في مقر الشركة أو المعرض.',
    duration: '1 إلى 2 يوم',
  },
];

const FAQS = [
  {
    q: 'كيف يتم حساب تكلفة الماكيت؟',
    a: 'التكلفة تعتمد على المساحة والمقياس ودرجة التفاصيل ونظام الإضاءة. نرسل عرضاً تفصيلياً ثابتاً بعد مراجعة المخططات، ولا يتغير إلا إذا تغيّر نطاق العمل.',
  },
  {
    q: 'كم يستغرق تنفيذ المجسم؟',
    a: 'تتراوح مدة التنفيذ عادةً بين 12 إلى 30 يوماً حسب حجم المشروع ومقياس الرسم ومتطلبات الإضاءة الذكية، مع التزام صارم بمواعيد المعارض العقارية.',
  },
  {
    q: 'هل يمكن تعديل المجسم بعد التسليم؟',
    a: 'نعم، نصمم المجسمات بحيث يسهل تحديثها أو تعديل مراحل الإضاءة وإضافة وحدات جديدة مستقبلاً دون التأثير على الهيكل الأساسي.',
  },
  {
    q: 'هل تسلّمون خارج القاهرة؟',
    a: 'نعم، نقوم بالشحن الآمن داخل جميع محافظات مصر وكذلك للدول العربية عبر صناديق حماية مخصصة مع فريق تركيب عند الحاجة.',
  },
  {
    q: 'ما الخامات المستخدمة؟',
    a: 'نستخدم الأكريليك المستورد المقطوع بالليزر، ألواح الـ ABS، الأخشاب المعالجة، خامات الطباعة ثلاثية الأبعاد عالية الدقة، والريزن الشفاف للبحيرات.',
  },
];

function StageIllustration({ stageNum }) {
  switch (stageNum) {
    case '01':
      return (
        <svg className="sp-stage-svg" viewBox="0 0 280 120" fill="none" aria-hidden="true">
          {/* Floorplan & Drafting Compass */}
          <rect x="34" y="22" width="128" height="76" rx="4" stroke="#b58a56" strokeWidth="1.4" strokeOpacity="0.85" />
          <path d="M34 52 H112 V98 M92 22 V66 H162" stroke="#faf8f3" strokeWidth="1.1" strokeOpacity="0.45" />
          <path d="M62 22 V52 M128 66 V98" stroke="#b58a56" strokeWidth="1" strokeDasharray="3 3" strokeOpacity="0.6" />
          {/* Dimension line */}
          <path d="M34 14 H162 M34 10 V18 M162 10 V18" stroke="#2a6f68" strokeWidth="1.2" />
          {/* Drafting Compass */}
          <circle cx="214" cy="40" r="24" stroke="#2a6f68" strokeWidth="1.1" strokeDasharray="4 3" strokeOpacity="0.7" />
          <path d="M198 86 L214 34 L230 86" stroke="#faf8f3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M203 68 H225" stroke="#b58a56" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="214" cy="34" r="4" fill="#b58a56" />
        </svg>
      );
    case '02':
      return (
        <svg className="sp-stage-svg" viewBox="0 0 280 120" fill="none" aria-hidden="true">
          {/* Graduated Architectural Scale Ruler */}
          <rect x="26" y="78" width="228" height="22" rx="4" fill="#faf8f3" fillOpacity="0.06" stroke="#b58a56" strokeWidth="1.3" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((t) => (
            <line
              key={t}
              x1={38 + t * 14.5}
              y1="78"
              x2={38 + t * 14.5}
              y2={t % 2 === 0 ? '90' : '85'}
              stroke={t % 4 === 0 ? '#2a6f68' : '#faf8f3'}
              strokeOpacity={t % 4 === 0 ? 1 : 0.55}
              strokeWidth="1.3"
            />
          ))}
          {/* Isometric Material Layers (Acrylic, Wood, Resin) */}
          <polygon points="140,14 192,30 140,46 88,30" fill="#2a6f68" fillOpacity="0.32" stroke="#2a6f68" strokeWidth="1.5" />
          <polygon points="140,28 192,44 140,60 88,44" fill="#b58a56" fillOpacity="0.28" stroke="#b58a56" strokeWidth="1.5" />
          <polygon points="140,42 192,58 140,74 88,58" fill="#faf8f3" fillOpacity="0.1" stroke="#faf8f3" strokeOpacity="0.7" strokeWidth="1.3" />
        </svg>
      );
    case '03':
      return (
        <svg className="sp-stage-svg" viewBox="0 0 280 120" fill="none" aria-hidden="true">
          {/* Laser Emitter & Beam */}
          <rect x="128" y="8" width="24" height="14" rx="3" stroke="#faf8f3" strokeWidth="1.5" />
          <polygon points="134,22 146,22 140,32" fill="#b58a56" />
          <line x1="140" y1="32" x2="140" y2="66" stroke="#2a6f68" strokeWidth="2.2" strokeDasharray="3 2" />
          <circle cx="140" cy="66" r="10" stroke="#2a6f68" strokeWidth="1.3" strokeOpacity="0.65" />
          <circle cx="140" cy="66" r="3.5" fill="#2a6f68" />
          {/* Precision Cut Facade Sheet */}
          <polygon points="58,76 140,48 222,76 140,104" fill="#b58a56" fillOpacity="0.14" stroke="#b58a56" strokeWidth="1.5" />
          <path d="M98 62 L182 90 M182 62 L98 90" stroke="#faf8f3" strokeWidth="1" strokeOpacity="0.35" />
          {/* 3D Extruded Tower */}
          <rect x="44" y="34" width="26" height="44" rx="2" stroke="#faf8f3" strokeOpacity="0.5" strokeWidth="1.2" />
          <path d="M44 46 H70 M44 58 H70 M44 70 H70" stroke="#b58a56" strokeWidth="1" strokeOpacity="0.6" />
        </svg>
      );
    case '04':
      return (
        <svg className="sp-stage-svg" viewBox="0 0 280 120" fill="none" aria-hidden="true">
          {/* Landscape Contour Rings */}
          <path d="M24 94 Q88 74 146 92 T256 84" stroke="#2a6f68" strokeWidth="1.4" strokeOpacity="0.7" />
          <path d="M24 106 Q92 86 152 102 T256 96" stroke="#2a6f68" strokeWidth="1.1" strokeOpacity="0.4" />
          {/* Isometric Compound Volumes */}
          <polygon points="104,34 134,18 164,34 134,50" fill="#b58a56" fillOpacity="0.28" stroke="#b58a56" strokeWidth="1.5" />
          <path d="M104 34 V78 L134 94 L164 78 V34 M134 50 V94" stroke="#b58a56" strokeWidth="1.5" strokeLinejoin="round" />
          {/* Secondary Building */}
          <polygon points="164,48 188,36 212,48 188,60" fill="#faf8f3" fillOpacity="0.12" stroke="#faf8f3" strokeWidth="1.3" />
          <path d="M164 48 V80 L188 92 L212 80 V48 M188 60 V92" stroke="#faf8f3" strokeOpacity="0.75" strokeWidth="1.3" strokeLinejoin="round" />
          {/* Small Villa Block */}
          <polygon points="62,58 82,48 102,58 82,68" fill="#2a6f68" fillOpacity="0.25" stroke="#2a6f68" strokeWidth="1.3" />
          <path d="M62 58 V82 L82 92 L102 82 V58" stroke="#2a6f68" strokeWidth="1.3" strokeLinejoin="round" />
        </svg>
      );
    case '05':
      return (
        <svg className="sp-stage-svg" viewBox="0 0 280 120" fill="none" aria-hidden="true">
          {/* Architectural Skyline with Glowing LED Windows */}
          <rect x="64" y="42" width="38" height="58" rx="3" stroke="#faf8f3" strokeOpacity="0.65" strokeWidth="1.4" />
          <rect x="114" y="24" width="52" height="76" rx="3" stroke="#b58a56" strokeWidth="1.6" />
          <rect x="178" y="48" width="38" height="52" rx="3" stroke="#faf8f3" strokeOpacity="0.65" strokeWidth="1.4" />
          {/* Lit Windows */}
          <rect x="124" y="36" width="12" height="8" rx="1.5" fill="#b58a56" />
          <rect x="144" y="36" width="12" height="8" rx="1.5" fill="#2a6f68" />
          <rect x="124" y="52" width="12" height="8" rx="1.5" fill="#2a6f68" />
          <rect x="144" y="52" width="12" height="8" rx="1.5" fill="#b58a56" />
          <rect x="74" y="54" width="18" height="6" rx="1.5" fill="#b58a56" fillOpacity="0.8" />
          <rect x="188" y="60" width="18" height="6" rx="1.5" fill="#2a6f68" fillOpacity="0.9" />
          {/* Smart Circuit Traces & Beacon */}
          <path d="M36 92 H64 M102 86 H114 M166 86 H178 M216 92 H244" stroke="#2a6f68" strokeWidth="1.5" />
          <circle cx="36" cy="92" r="4" fill="#2a6f68" />
          <circle cx="244" cy="92" r="4" fill="#b58a56" />
          <circle cx="140" cy="14" r="4" fill="#b58a56" />
          <circle cx="140" cy="14" r="10" stroke="#b58a56" strokeWidth="1" strokeDasharray="2 3" />
        </svg>
      );
    case '06':
    default:
      return (
        <svg className="sp-stage-svg" viewBox="0 0 280 120" fill="none" aria-hidden="true">
          {/* Protective Flight Crate */}
          <rect x="44" y="34" width="84" height="62" rx="6" fill="#faf8f3" fillOpacity="0.06" stroke="#b58a56" strokeWidth="1.5" />
          <path d="M44 52 H128 M68 34 V96 M104 34 V96" stroke="#b58a56" strokeOpacity="0.45" strokeWidth="1.1" strokeDasharray="3 3" />
          <path d="M74 68 L82 76 L98 58" stroke="#2a6f68" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          {/* Delivery Arc */}
          <path d="M134 64 C156 36 182 36 204 58" stroke="#faf8f3" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="4 4" />
          {/* Site Pin */}
          <path
            d="M216 32 C204.5 32 195 41.5 195 53 C195 68 216 88 216 88 C216 88 237 68 237 53 C237 41.5 227.5 32 216 32 Z"
            fill="#2a6f68"
            fillOpacity="0.28"
            stroke="#2a6f68"
            strokeWidth="1.7"
          />
          <circle cx="216" cy="52" r="6" fill="#faf8f3" />
        </svg>
      );
  }
}

export default function ServicesPage({ waUrl, onBackHome }) {
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const activeStage = STAGES[activeStageIdx];

  return (
    <div className="sp-page">
      {/* Hero */}
      <header className="sp-hero paper">
        <div className="container">
          <button type="button" className="sp-back-btn" onClick={onBackHome}>
            <i className="fa-solid fa-arrow-right" /> العودة للرئيسية
          </button>

          <div className="sp-hero-grid">
            <div className="sp-hero-title">
              <span className="sp-label">{'{ الخدمات }'}</span>
              <h1>
                <SplitText text="من المخطط الأول" delay={0.05} duration={0.75} />
                <span className="sp-title-line2">
                  <SplitText text="إلى التسليم" delay={0.06} duration={0.8} />
                </span>
              </h1>
            </div>

            <motion.div
              className="sp-hero-side"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.2 }}
            >
              <p>
                فريق واحد من دراسة المخططات حتى التسليم والتركيب. نعمل على مراحل
                واضحة، كل مرحلة بسعر ثابت يُتفق عليه قبل بدئها، لتعرف دائماً ما
                التالي وتكلفته.
              </p>
              <Magnet padding={35} magnetStrength={4}>
                <a href={waUrl} target="_blank" rel="noreferrer" className="btn btn-primary">
                  ابدأ مشروعك <i className="fa-solid fa-arrow-left" />
                </a>
              </Magnet>
            </motion.div>
          </div>
        </div>
      </header>

      {/* Tilt Stack Scroll Services */}
      <section className="sp-cards-section sp-cards-section--tilt">
        <TiltStackScroll
          eyebrow="{ تخصصاتنا }"
          heading="أربعة مجالات تنفيذية"
          height="100svh"
          stepHeight="76svh"
          cards={SERVICE_CARDS.map((card) => ({
            title: card.title,
            kicker: card.kicker,
            description: card.desc,
            image: card.image,
            alt: card.alt,
            tags: card.bullets,
            cta: card.cta,
            href: waUrl,
            accent: card.accent,
          }))}
        />
      </section>

      {/* 6 Stages Interactive Process */}
      <section className="sp-process-section">
        <div className="container sp-process-grid">
          <div className="sp-process-intro">
            <span className="sp-label">{'{ طريقة العمل }'}</span>
            <h2>ست مراحل</h2>
            <p>اختر مرحلة لتعرف ما يحدث فيها ومدتها المعتادة.</p>
          </div>

          <div className="sp-stage-list" role="tablist" aria-label="مراحل العمل">
            {STAGES.map((stage, idx) => {
              const isActive = idx === activeStageIdx;
              return (
                <button
                  key={stage.num}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`sp-stage-btn ${isActive ? 'is-active' : ''}`}
                  onClick={() => setActiveStageIdx(idx)}
                >
                  <span>{stage.num}</span>
                  <strong>{stage.title}</strong>
                </button>
              );
            })}
          </div>

          <div className="sp-stage-display">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeStage.num}
                className="sp-stage-showcase"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.26, ease: [0.2, 0.7, 0.2, 1] }}
              >
                <div className="sp-stage-canvas">
                  <div className="sp-stage-canvas-bar">
                    <span className="sp-stage-cad-tag">{`مرحلة ${activeStage.num} / 06`}</span>
                    <div className="sp-stage-rail" aria-hidden="true">
                      {STAGES.map((st, idx) => (
                        <span
                          key={st.num}
                          className={`sp-stage-rail-seg ${idx <= activeStageIdx ? 'is-filled' : ''}`}
                        />
                      ))}
                    </div>
                  </div>
                  <StageIllustration stageNum={activeStage.num} />
                </div>

                <div className="sp-stage-editorial">
                  <div className="sp-stage-editorial-main">
                    <h3>{activeStage.title}</h3>
                    <p>{activeStage.desc}</p>
                  </div>
                  <div className="sp-stage-editorial-foot">
                    <div className="sp-stage-duration-pill">
                      <i className="fa-regular fa-clock" aria-hidden="true" />
                      <span>المدة المعتادة:</span>
                      <strong>{activeStage.duration}</strong>
                    </div>
                    <div className="sp-stage-step-arrows">
                      <button
                        type="button"
                        aria-label="المرحلة السابقة"
                        onClick={() =>
                          setActiveStageIdx((prev) => (prev === 0 ? STAGES.length - 1 : prev - 1))
                        }
                      >
                        <i className="fa-solid fa-chevron-right" />
                      </button>
                      <button
                        type="button"
                        aria-label="المرحلة التالية"
                        onClick={() => setActiveStageIdx((prev) => (prev + 1) % STAGES.length)}
                      >
                        <i className="fa-solid fa-chevron-left" />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* FAQ Accordion */}
      <section className="sp-faq-section">
        <div className="container sp-faq-grid">
          <div className="sp-faq-intro">
            <span className="sp-label">{'{ أسئلة }'}</span>
            <h2>التكلفة والمدة</h2>
          </div>

          <div className="sp-faq-list">
            {FAQS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q} className={`sp-faq-item ${isOpen ? 'is-open' : ''}`}>
                  <button
                    type="button"
                    className="sp-faq-trigger"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                  >
                    <span>{item.q}</span>
                    <span className="sp-faq-icon" aria-hidden="true">
                      <i className={`fa-solid ${isOpen ? 'fa-xmark' : 'fa-plus'}`} />
                    </span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        className="sp-faq-answer"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: [0.2, 0.7, 0.2, 1] }}
                      >
                        <p>{item.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
