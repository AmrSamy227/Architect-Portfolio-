import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import heroMaquetteImg from '../assets/hero-maquette.png';
import SplitText from './reactbits/SplitText';
import ShinyText from './reactbits/ShinyText';
import Magnet from './reactbits/Magnet';
import DotGrid from './reactbits/DotGrid';
import RotatingText from './reactbits/RotatingText';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const HERO_FEATURES = [
  { id: 'led', icon: 'fa-lightbulb', title: 'إضاءة LED ذكية', sub: 'تحكم بمراحل البيع' },
  { id: 'towers', icon: 'fa-building', title: 'أبراج أكريليك', sub: 'تفاصيل الواجهة بالليزر' },
  { id: 'villas', icon: 'fa-house-chimney', title: 'فلل بسقف قابل للإزالة', sub: 'استعراض التصميم الداخلي' },
  { id: 'landscape', icon: 'fa-water', title: 'لاندسكيب وبحيرة', sub: 'تنفيذ بمقياس دقيق' },
];

function splitHeadline(headline = '') {
  const words = headline.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 2) {
    return [words.join(' '), ''];
  }
  let cut = words.length;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ').length;
    const b = words.slice(i).join(' ').length;
    if (Math.abs(a - b) < bestDiff) {
      bestDiff = Math.abs(a - b);
      cut = i;
    }
  }
  return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
}

export default function Hero({ profile }) {
  const [line1, line2] = splitHeadline(profile.heroHeadline);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 768px)').matches
      : false
  );
  const [activeFeatureIdx, setActiveFeatureIdx] = useState(0);
  const heroRef = useRef(null);
  const stageRef = useRef(null);
  const maquetteRef = useRef(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  useGSAP(
    () => {
      if (isMobile) return;

      // Gentle levitation of the architectural maquette (desktop)
      gsap.to(maquetteRef.current, {
        y: -10,
        duration: 3.2,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });

      // Scroll-scrubbed depth parallax as the user scrolls past the Hero
      gsap.to(stageRef.current, {
        y: -48,
        scale: 0.94,
        scrollTrigger: {
          trigger: heroRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: 1,
        },
      });

      // Draw callout leader lines and reveal labels
      const paths = stageRef.current?.querySelectorAll('.callout path');
      const dots = stageRef.current?.querySelectorAll('.callout circle');
      const texts = stageRef.current?.querySelectorAll('.callout text');

      if (paths?.length) {
        paths.forEach((p) => {
          const len = p.getTotalLength();
          gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
        });
        gsap.set(dots, { scale: 0, transformOrigin: 'center center' });
        gsap.set(texts, { opacity: 0, y: 6 });

        const tl = gsap.timeline({ delay: 0.35 });
        tl.to(dots, {
          scale: 1,
          duration: 0.35,
          stagger: 0.1,
          ease: 'back.out(2)',
        })
          .to(
            paths,
            {
              strokeDashoffset: 0,
              duration: 0.75,
              stagger: 0.12,
              ease: 'power2.out',
            },
            '-=0.25'
          )
          .to(
            texts,
            {
              opacity: 1,
              y: 0,
              duration: 0.45,
              stagger: 0.06,
              ease: 'power2.out',
            },
            '-=0.45'
          );
      }

      gsap.to('.led-beacon', {
        scale: 2.1,
        opacity: 0.08,
        duration: 1.7,
        repeat: -1,
        ease: 'power1.out',
        transformOrigin: 'center center',
      });
    },
    { scope: heroRef, dependencies: [isMobile] }
  );

  const handleStageMove = (e) => {
    if (isMobile) return;
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -7;
    const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 8;
    gsap.to(maquetteRef.current, {
      rotateX: rx,
      rotateY: ry,
      transformPerspective: 900,
      duration: 0.5,
      ease: 'power2.out',
    });
  };

  const handleStageLeave = () => {
    if (isMobile) return;
    gsap.to(maquetteRef.current, {
      rotateX: 0,
      rotateY: 0,
      duration: 0.8,
      ease: 'power3.out',
    });
  };

  const activeFeature = HERO_FEATURES[activeFeatureIdx];

  return (
    <header ref={heroRef} className="hero paper">
      {!isMobile && (
        <div className="hero-dotgrid-wrap" aria-hidden="true">
          <DotGrid
            dotSize={3.5}
            gap={26}
            baseColor="#cfc3ae"
            activeColor="#2a6f68"
            proximity={150}
            swell={2.5}
            stretch={1.7}
            glow={0.65}
            opacity={0.58}
          />
        </div>
      )}

      <div className="container">
        <div className="hero-topline">
          <span className="tl-brand">{`{ ${profile.brandName} · ${profile.location} }`}</span>
          <span className="tl-status">
            <i className="dot" /> {profile.engineerName}
          </span>
          <a className="tl-cta" href="#portfolio">
            {'{ استكشف الأعمال }'}
          </a>
        </div>

        <div className="hero-grid">
          <div className="hero-text">
            <span className="hero-badge">
              <ShinyText
                text={profile.roleTitle}
                color="#8a663c"
                shineColor="#f3d4a0"
                speed={3.2}
                delay={0.8}
              />
            </span>

            <h2>
              <SplitText text={line1} delay={0.055} duration={0.75} />
              {line2 && (
                <em>
                  <SplitText text={line2} delay={0.065} duration={0.8} />
                </em>
              )}
            </h2>

            <div className="hero-rotating-row">
              <span className="rotating-prefix">ننفذ باحترافية:</span>
              <RotatingText
                texts={[
                  'ماكيتات الكمبوندات السكنية',
                  'أبراج ومولات إدارية',
                  'فلل بسقف قابل للإزالة',
                  'أنظمة إضاءة LED ذكية',
                ]}
                splitBy="words"
                rotationInterval={2600}
                staggerDuration={0.04}
                highlight
                highlightColor="#17150f"
                mainClassName="hero-rotating-pill"
              />
            </div>

            <motion.p
              className="hero-desc"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.3, ease: [0.2, 0.7, 0.2, 1] }}
            >
              {profile.heroSubheadline}
            </motion.p>

            <motion.div
              className="hero-actions"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.45, ease: [0.2, 0.7, 0.2, 1] }}
            >
              <Magnet padding={45} magnetStrength={4}>
                <a href="#portfolio" className="btn btn-primary">
                  عرض الأعمال <i className="fa-solid fa-arrow-left" />
                </a>
              </Magnet>
              <a href="#about" className="btn btn-ghost">
                مرر للأسفل <i className="fa-solid fa-arrow-down" />
              </a>
            </motion.div>
          </div>

          <motion.div
            className="hero-art"
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <div
              ref={stageRef}
              className="art-stage"
              onMouseMove={handleStageMove}
              onMouseLeave={handleStageLeave}
            >
              <div className="art-glow" aria-hidden="true" />
              <span className="art-tag">
                لوحة A-01
                <small>مقياس 1:100</small>
              </span>

              <div ref={maquetteRef} className="maquette-float-wrap">
                <img
                  src={heroMaquetteImg}
                  alt="ماكيت معماري أيزومتري لمشروع سكني متكامل"
                  className="hero-maquette-img"
                />

                {!isMobile && (
                  <svg
                    className="maquette-callouts"
                    viewBox="0 0 741 621"
                    fill="none"
                    aria-hidden="true"
                  >
                    <g className="callout">
                      <path
                        d="M462,84 L530,34 L655,34"
                        stroke="rgba(23,21,15,.42)"
                        strokeWidth="1.2"
                      />
                      <circle className="led-beacon" cx="462" cy="84" r="7" fill="rgba(240,180,102,.55)" />
                      <circle cx="462" cy="84" r="3.4" fill="#17150f" />
                      <text x="655" y="56" textAnchor="end" className="co-t">
                        إضاءة LED ذكية
                      </text>
                      <text x="655" y="75" textAnchor="end" className="co-s">
                        تحكم بمراحل البيع
                      </text>
                    </g>

                    <g className="callout">
                      <path
                        d="M485,220 L565,152 L675,152"
                        stroke="rgba(23,21,15,.42)"
                        strokeWidth="1.2"
                      />
                      <circle cx="485" cy="220" r="3.4" fill="#17150f" />
                      <text x="675" y="174" textAnchor="end" className="co-t">
                        أبراج أكريليك
                      </text>
                      <text x="675" y="193" textAnchor="end" className="co-s">
                        تفاصيل الواجهة بالليزر
                      </text>
                    </g>

                    <g className="callout">
                      <path
                        d="M312,358 L195,178 L58,178"
                        stroke="rgba(23,21,15,.42)"
                        strokeWidth="1.2"
                      />
                      <circle cx="312" cy="358" r="3.4" fill="#17150f" />
                      <text x="58" y="200" textAnchor="start" className="co-t">
                        فلل بسقف قابل للإزالة
                      </text>
                      <text x="58" y="219" textAnchor="start" className="co-s">
                        لوحة A-01
                      </text>
                    </g>

                    <g className="callout">
                      <path
                        d="M405,436 L540,478 L670,478"
                        stroke="rgba(23,21,15,.42)"
                        strokeWidth="1.2"
                      />
                      <circle cx="405" cy="436" r="3.4" fill="#17150f" />
                      <text x="670" y="500" textAnchor="end" className="co-t">
                        لاندسكيب وبحيرة
                      </text>
                      <text x="670" y="519" textAnchor="end" className="co-s">
                        بمقياس 1:100
                      </text>
                    </g>
                  </svg>
                )}
              </div>

              <div className="art-stat">
                <span className="n">{profile.experienceYears}</span>
                <span className="l">
                  سنوات خبرة
                  <small>{profile.location}</small>
                </span>
              </div>
            </div>

            {/* Mobile-only Interactive Feature Chips replacing miniature SVG labels */}
            <div className="hero-mob-features">
              <div className="hero-mob-chips" role="tablist" aria-label="مميزات الماكيت">
                {HERO_FEATURES.map((feat, idx) => (
                  <button
                    key={feat.id}
                    type="button"
                    role="tab"
                    aria-selected={activeFeatureIdx === idx}
                    className={`hero-mob-chip ${activeFeatureIdx === idx ? 'is-active' : ''}`}
                    onClick={() => setActiveFeatureIdx(idx)}
                  >
                    <i className={`fa-solid ${feat.icon}`} />
                    <span>{feat.title}</span>
                  </button>
                ))}
              </div>
              <div className="hero-mob-feature-detail">
                <strong>{activeFeature.title}:</strong> {activeFeature.sub}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </header>
  );
}
