import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

/**
 * Where card i sits when the scroll is at p (0 = first card, n-1 = last).
 * A card slides up tilted and turned, lands flat, then tips back and shrinks
 * as later cards land on it. y is a percentage of the card's own height.
 */
export function pose(p, i, reduced) {
  const enter = i === 0 ? 1 : clamp(p - (i - 1), 0, 1);
  const depth = clamp(p - i, 0, 3);
  if (reduced) {
    return {
      y: 0,
      scale: 1,
      rx: 0,
      rz: 0,
      shade: Math.min(depth, 1) * 0.5,
      opacity: enter >= 1 ? 1 : enter,
    };
  }
  const e = easeOut(enter);
  return {
    y: (1 - e) * 130 - depth * 3.2,
    scale: (1 - depth * 0.07) * (0.9 + 0.1 * e),
    rx: (1 - e) * 22 - depth * 9,
    rz: (1 - e) * (i % 2 ? 5 : -5),
    shade: Math.min(depth, 2) * 0.34,
    opacity: depth > 2.6 ? clamp((3 - depth) / 0.4, 0, 1) : 1,
  };
}

export const toTransform = (q) =>
  'translate3d(0,' +
  q.y.toFixed(3) +
  '%,0) perspective(1400px) rotateX(' +
  q.rx.toFixed(3) +
  'deg) rotateZ(' +
  q.rz.toFixed(3) +
  'deg) scale(' +
  q.scale.toFixed(4) +
  ')';

export const pad2 = (n) => (n < 10 ? '0' : '') + n;

const CSS = `
.tss-track {
  position: relative;
  width: 100%;
}
.tss-stage {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  overflow: hidden;
  background: var(--bg);
  color: var(--ink);
  box-sizing: border-box;
  padding: clamp(80px, 9vh, 102px) 20px clamp(20px, 3.5vh, 36px);
}
.tss-head {
  position: relative;
  z-index: 5;
  width: 100%;
  max-width: 1040px;
  margin: 0 auto 18px;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
}
.tss-eyebrow {
  font-family: var(--ff);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--accent-d);
  margin: 0 0 8px;
}
.tss-h {
  font-family: var(--fh);
  font-size: clamp(1.9rem, 4.4vw, 3.3rem);
  font-weight: 700;
  line-height: 1.08;
  margin: 0;
  color: var(--ink);
}
.tss-h span {
  display: inline-block;
}
.tss-count {
  flex: none;
  font-family: var(--fh);
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--mute);
  display: flex;
  align-items: center;
  gap: 12px;
  direction: ltr;
}
.tss-count b {
  font-weight: 700;
  color: var(--ink);
  font-size: 1.4rem;
}
.tss-rail {
  width: 88px;
  height: 3px;
  border-radius: 99px;
  background: var(--line);
  overflow: hidden;
}
.tss-rail i {
  display: block;
  height: 100%;
  width: 100%;
  background: var(--ink);
  transform-origin: 0 50%;
  transform: scaleX(0);
}
.tss-deck {
  position: relative;
  flex: none;
  width: 100%;
  max-width: 980px;
  height: clamp(360px, 54vh, 450px);
  margin: clamp(10px, 2vh, 22px) auto 0;
  min-height: 0;
}
.tss-card {
  position: absolute;
  inset: 0;
  border-radius: 28px;
  overflow: hidden;
  transform-origin: 50% 0;
  will-change: transform;
  backface-visibility: hidden;
  background: #14120d;
  color: #faf8f3;
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.16) inset,
    0 0 0 1px rgba(23, 21, 15, 0.12),
    0 46px 86px -38px rgba(14, 12, 8, 0.56),
    0 16px 36px -18px rgba(14, 12, 8, 0.42);
}
.tss-card > img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  object-fit: cover;
  display: block;
  transform: scale(1.05);
}
.tss-card::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  background:
    linear-gradient(270deg, rgba(14, 12, 8, 0.9) 0%, rgba(14, 12, 8, 0.64) 44%, rgba(14, 12, 8, 0.12) 78%),
    linear-gradient(0deg, rgba(14, 12, 8, 0.68) 0%, rgba(14, 12, 8, 0) 48%);
}
.tss-shade {
  position: absolute;
  inset: 0;
  z-index: 4;
  background: #0a0906;
  opacity: 0;
  pointer-events: none;
}
.tss-body {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: clamp(22px, 3.2vw, 42px);
}
.tss-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 14px;
}
.tss-num {
  font-family: var(--fh);
  font-size: clamp(3rem, 7.5vw, 5.8rem);
  font-weight: 700;
  line-height: 0.85;
  color: rgba(250, 248, 243, 0.92);
}
.tss-kick {
  font-family: var(--ff);
  font-size: 0.78rem;
  font-weight: 600;
  padding: 8px 14px;
  border-radius: 999px;
  background: rgba(20, 18, 13, 0.56);
  border: 1px solid rgba(250, 248, 243, 0.22);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  white-space: nowrap;
  color: #faf8f3;
}
.tss-bottom {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
}
.tss-copy {
  max-width: 520px;
}
.tss-title {
  font-family: var(--fh);
  font-size: clamp(1.7rem, 3.8vw, 3rem);
  font-weight: 700;
  line-height: 1.12;
  margin: 0 0 12px;
  color: #faf8f3;
}
.tss-desc {
  font-family: var(--ff);
  font-size: clamp(0.9rem, 1.25vw, 1.04rem);
  line-height: 1.7;
  color: rgba(250, 248, 243, 0.82);
  margin: 0 0 16px;
}
.tss-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.tss-tags li {
  display: flex;
  align-items: center;
  gap: 7px;
  font-family: var(--ff);
  font-size: 0.76rem;
  font-weight: 600;
  padding: 7px 12px;
  border-radius: 999px;
  background: rgba(14, 12, 8, 0.45);
  border: 1px solid rgba(250, 248, 243, 0.16);
  color: rgba(250, 248, 243, 0.92);
}
.tss-tags li::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--tss-accent);
}
.tss-buy {
  flex: none;
  text-align: left;
}
.tss-price {
  font-family: var(--fh);
  font-size: clamp(1.5rem, 2.8vw, 2.2rem);
  font-weight: 700;
  line-height: 1;
}
.tss-note {
  display: block;
  font-family: var(--ff);
  font-size: 0.74rem;
  color: rgba(250, 248, 243, 0.68);
  margin: 6px 0 14px;
}
.tss-cta {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-family: var(--ff);
  font-size: 0.88rem;
  font-weight: 700;
  color: #14120d;
  background: var(--tss-accent);
  padding: 13px 20px;
  border-radius: 999px;
  text-decoration: none;
  border: 0;
  cursor: pointer;
  white-space: nowrap;
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.55) inset,
    0 10px 24px -10px var(--tss-accent);
  transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.3s;
}
.tss-cta:hover {
  transform: translateY(-2px) scale(1.03);
}
.tss-cta:active {
  transform: scale(0.97);
}
.tss-cta:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 3px;
}
.tss-cta svg {
  transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.tss-cta:hover svg {
  transform: translateX(-3px);
}

@media (max-width: 768px) {
  .tss-stage {
    padding: calc(76px + env(safe-area-inset-top, 0px)) 14px calc(86px + env(safe-area-inset-bottom, 0px));
    justify-content: flex-start;
  }
  .tss-head {
    flex-direction: row;
    align-items: flex-end;
    max-width: 440px;
    margin-bottom: 14px;
    gap: 12px;
  }
  .tss-h {
    font-size: 1.4rem;
  }
  .tss-rail {
    width: 42px;
  }
  .tss-count b {
    font-size: 1.08rem;
  }
  .tss-deck {
    max-width: 440px;
    height: clamp(300px, 48svh, 390px);
    margin-top: 14px;
  }
  .tss-card {
    border-radius: 20px;
  }
  .tss-card::before {
    background: linear-gradient(
      270deg,
      rgba(14, 12, 8, 0.92) 0%,
      rgba(14, 12, 8, 0.7) 52%,
      rgba(14, 12, 8, 0.2) 100%
    ),
    linear-gradient(0deg, rgba(14, 12, 8, 0.72) 0%, rgba(14, 12, 8, 0) 55%);
  }
  .tss-body {
    padding: 14px 16px 15px;
  }
  .tss-num {
    font-size: 2.05rem;
  }
  .tss-kick {
    font-size: 0.68rem;
    padding: 5px 10px;
  }
  .tss-bottom {
    flex-direction: row;
    align-items: flex-end;
    justify-content: space-between;
    gap: 10px;
  }
  .tss-copy {
    min-width: 0;
    flex: 1;
  }
  .tss-title {
    font-size: 1.24rem;
    margin-bottom: 5px;
  }
  .tss-desc {
    font-size: 0.76rem;
    line-height: 1.48;
    margin-bottom: 8px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .tss-tags {
    gap: 5px;
  }
  .tss-tags li {
    font-size: 0.65rem;
    padding: 4px 8px;
  }
  .tss-tags li:nth-child(n + 3) {
    display: none;
  }
  .tss-buy {
    flex: none;
    width: auto;
  }
  .tss-cta {
    padding: 9px 12px;
    font-size: 0.74rem;
    gap: 6px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tss-cta,
  .tss-cta svg {
    transition: none;
  }
}
`;

export default function TiltStackScroll({
  cards,
  eyebrow = '{ الخدمات }',
  heading = 'أربعة تخصصات متكاملة',
  height = '100svh',
  stepHeight = '76svh',
  snap = true,
  className = '',
}) {
  const track = useRef(null);
  const els = useRef([]);
  const shades = useRef([]);
  const count = useRef(null);
  const rail = useRef(null);
  const headWords = useRef(null);
  const n = cards.length;

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const touchMq = window.matchMedia('(hover: none), (pointer: coarse)');
    let reduced = mq.matches;
    const isTouch = touchMq.matches;
    let last = -1;
    let targetP = 0;
    let p = 0;
    let rafId = 0;

    const paint = () => {
      for (let i = 0; i < n; i++) {
        const el = els.current[i];
        if (!el) continue;
        const q = pose(p, i, reduced);
        el.style.transform = toTransform(q);
        el.style.opacity = String(q.opacity);
        const sh = shades.current[i];
        if (sh) sh.style.opacity = String(q.shade);
      }
      const idx = Math.round(p);
      if (idx !== last && count.current) {
        last = idx;
        count.current.textContent = pad2(idx + 1);
      }
      if (rail.current) {
        rail.current.style.transform = 'scaleX(' + (n > 1 ? p / (n - 1) : 1).toFixed(4) + ')';
      }
    };

    const tick = () => {
      const diff = targetP - p;
      if (Math.abs(diff) < 0.001) {
        p = targetP;
        paint();
        rafId = 0;
        return;
      }
      p += diff * (reduced ? 1 : 0.22);
      paint();
      rafId = requestAnimationFrame(tick);
    };

    const trigger = ScrollTrigger.create({
      trigger: track.current,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        targetP = self.progress * Math.max(n - 1, 0);
        if (reduced) {
          p = targetP;
          paint();
        } else if (!rafId) {
          rafId = requestAnimationFrame(tick);
        }
      },
      snap:
        snap && !reduced && !isTouch && n > 1
          ? {
              snapTo: 1 / (n - 1),
              duration: { min: 0.25, max: 0.65 },
              delay: 0.08,
              ease: 'power2.inOut',
            }
          : undefined,
    });
    paint();

    const ctx = gsap.context(() => {
      if (reduced) return;
      const intro = gsap.timeline({ defaults: { ease: 'expo.out' } });
      const words = headWords.current ? headWords.current.querySelectorAll('.tss-w') : [];
      if (words.length) {
        intro.from(words, { yPercent: 110, opacity: 0, rotate: 4, duration: 1.0, stagger: 0.06 }, 0.1);
      }
      if (els.current[0]) {
        intro.from(
          els.current[0],
          { yPercent: 18, rotateX: 18, scale: 0.92, opacity: 0, duration: 1.2, clearProps: 'rotateX' },
          0.2
        );
      }
      intro.eventCallback('onComplete', paint);
    });

    const onChange = () => {
      reduced = mq.matches;
      paint();
    };
    mq.addEventListener('change', onChange);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      mq.removeEventListener('change', onChange);
      trigger.kill();
      ctx.revert();
      paint();
    };
  }, [n, snap]);

  return (
    <div
      ref={track}
      className={'tss-track ' + className}
      style={{ height: 'calc(' + stepHeight + ' * ' + Math.max(n, 1) + ')' }}
    >
      <style>{CSS}</style>
      <section className="tss-stage" style={{ height }} aria-roledescription="carousel" aria-label={heading}>
        <header className="tss-head">
          <div>
            <p className="tss-eyebrow">{eyebrow}</p>
            <h2 className="tss-h" ref={headWords}>
              {heading.split(' ').map((w, i) => (
                <span key={i} style={{ overflow: 'hidden', paddingBottom: 4 }}>
                  <span className="tss-w">{w}</span>
                  {'\u00A0'}
                </span>
              ))}
            </h2>
          </div>
          <div className="tss-count" aria-hidden="true">
            <b ref={count}>01</b> / {pad2(n)}
            <span className="tss-rail">
              <i ref={rail} />
            </span>
          </div>
        </header>

        <div className="tss-deck">
          {cards.map((c, i) => (
            <article
              key={c.title + i}
              className="tss-card"
              ref={(el) => {
                els.current[i] = el;
              }}
              style={{ zIndex: i + 1, '--tss-accent': c.accent ?? '#b58a56' }}
              aria-roledescription="slide"
              aria-label={pad2(i + 1) + ' من ' + pad2(n) + ': ' + c.title}
            >
              <img
                src={c.image}
                alt={c.alt ?? c.title}
                draggable={false}
                loading={i < 2 ? 'eager' : 'lazy'}
              />
              <div className="tss-body">
                <div className="tss-top">
                  <span className="tss-num">{pad2(i + 1)}</span>
                  {c.kicker && <span className="tss-kick">{c.kicker}</span>}
                </div>

                <div className="tss-bottom">
                  <div className="tss-copy">
                    <h3 className="tss-title">{c.title}</h3>
                    <p className="tss-desc">{c.description}</p>
                    {c.tags && c.tags.length > 0 && (
                      <ul className="tss-tags">
                        {c.tags.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {(c.price || c.cta) && (
                    <div className="tss-buy">
                      {c.price && (
                        <div>
                          <div className="tss-price">{c.price}</div>
                          {c.priceNote && <span className="tss-note">{c.priceNote}</span>}
                        </div>
                      )}
                      <a
                        className="tss-cta"
                        href={c.href ?? '#'}
                        target={c.href ? '_blank' : undefined}
                        rel={c.href ? 'noreferrer' : undefined}
                        onClick={c.href ? undefined : (e) => e.preventDefault()}
                      >
                        {c.cta ?? 'اطلب الخدمة'}
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                          <path
                            d="M12 7H2M6 3L2 7l4 4"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </a>
                    </div>
                  )}
                </div>
              </div>
              <div
                className="tss-shade"
                ref={(el) => {
                  shades.current[i] = el;
                }}
              />
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
