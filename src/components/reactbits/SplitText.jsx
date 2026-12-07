import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * Word-level GSAP SplitText that preserves Arabic ligatures and RTL flow.
 */
export default function SplitText({
  text = '',
  className = '',
  delay = 0.055,
  duration = 0.75,
  y = 26,
  triggerOnScroll = false,
}) {
  const containerRef = useRef(null);
  const words = text.trim().split(/\s+/).filter(Boolean);

  useGSAP(
    () => {
      const targets = containerRef.current?.querySelectorAll('.split-word');
      if (!targets || targets.length === 0) return;

      const animConfig = {
        y: 0,
        opacity: 1,
        duration,
        stagger: delay,
        ease: 'power3.out',
      };

      if (triggerOnScroll) {
        animConfig.scrollTrigger = {
          trigger: containerRef.current,
          start: 'top 88%',
          once: true,
        };
      }

      gsap.fromTo(targets, { y: Math.min(y, 18), opacity: 0 }, animConfig);
    },
    { scope: containerRef, dependencies: [text] }
  );

  return (
    <span ref={containerRef} className={className}>
      {words.map((word, idx) => (
        <span
          key={`${word}-${idx}`}
          className="split-word"
          style={{ display: 'inline-block', marginInlineEnd: '0.28em' }}
        >
          {word}
        </span>
      ))}
    </span>
  );
}
