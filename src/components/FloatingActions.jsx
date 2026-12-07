import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

export default function FloatingActions({ waUrl }) {
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 420);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="floating-actions">
      <AnimatePresence>
        {showTop && (
          <motion.button
            type="button"
            className="fab-top"
            aria-label="العودة للأعلى"
            initial={{ opacity: 0, scale: 0.8, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 12 }}
            transition={{ duration: 0.22 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <i className="fa-solid fa-arrow-up" />
          </motion.button>
        )}
      </AnimatePresence>

      <a
        href={waUrl}
        target="_blank"
        rel="noreferrer"
        className="fab-wa"
        aria-label="تواصل عبر واتساب"
      >
        <i className="fa-brands fa-whatsapp" />
        <span>اطلب عرض سعر</span>
      </a>
    </div>
  );
}
