import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';

export default function DiagonalStage({ projects, onSelectProject }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const stageRef = useRef(null);
  const wheelLockRef = useRef(0);
  const dragStartXRef = useRef(null);

  const total = projects.length;

  useEffect(() => {
    if (activeIndex >= total) {
      setActiveIndex(0);
    }
  }, [total, activeIndex]);

  const step = useCallback(
    (delta) => {
      if (total <= 1) return;
      setActiveIndex((prev) => (prev + delta + total) % total);
    },
    [total]
  );

  const handleWheel = (e) => {
    const absY = Math.abs(e.deltaY);
    const absX = Math.abs(e.deltaX);
    if (absY < 8 && absX < 8) return;
    e.preventDefault();

    const now = performance.now();
    if (now - wheelLockRef.current < 210) return;
    wheelLockRef.current = now;

    const dir = (absX > absY ? e.deltaX : e.deltaY) > 0 ? 1 : -1;
    step(dir);
  };

  const handlePointerDown = (e) => {
    dragStartXRef.current = e.clientX;
  };

  const handlePointerUp = (e) => {
    if (dragStartXRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    dragStartXRef.current = null;
    if (Math.abs(dx) > 42) {
      step(dx > 0 ? -1 : 1);
    }
  };

  if (total === 0) return null;

  const activeProject = projects[activeIndex] || projects[0];

  return (
    <div
      ref={stageRef}
      className="diag-stage"
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') step(1);
        if (e.key === 'ArrowRight') step(-1);
      }}
      aria-label="معرض الماكيتات ثلاثي الأبعاد"
    >
      <div className="diag-stage-glow" aria-hidden="true" />

      <div className="diag-stage-header">
        <span className="diag-stage-hint">
          <i className="fa-solid fa-computer-mouse" /> اسحب أو مرر العجلة للتنقل بين اللوحات
        </span>
        <span className="diag-stage-counter" dir="ltr">
          {String(activeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
        </span>
      </div>

      <div className="diag-canvas">
        {projects.map((proj, idx) => {
          // Circular forward distance [0 .. total-1]
          const forwardOffset = (idx - activeIndex + total) % total;
          const isActive = forwardOffset === 0;
          const isVisible = forwardOffset <= Math.min(4, total - 1);

          // Receding diagonal line from front-left to back-right (Motion+ style)
          const x = isVisible ? -210 + forwardOffset * 138 : -460;
          const y = isVisible ? 26 + forwardOffset * -24 : 70;
          const scale = isVisible ? Math.max(0.56, 1 - forwardOffset * 0.1) : 0.85;
          const rotateY = isActive ? -6 : -22;
          const opacity = isVisible ? 1 : 0;
          const zIndex = total - forwardOffset;
          const brightness = isActive ? 1 : Math.max(0.38, 1 - forwardOffset * 0.16);

          return (
            <motion.article
              key={proj.id}
              className={`diag-card ${isActive ? 'is-active' : ''}`}
              style={{ zIndex, pointerEvents: isVisible ? 'auto' : 'none' }}
              initial={false}
              animate={{
                x,
                y,
                scale,
                rotateY,
                opacity,
                filter: `brightness(${brightness})`,
              }}
              transition={{
                type: 'spring',
                stiffness: 220,
                damping: 27,
                mass: 0.85,
              }}
              onClick={() => {
                if (isActive) {
                  onSelectProject(proj);
                } else {
                  setActiveIndex(idx);
                }
              }}
            >
              <span className="diag-card-num" dir="ltr">
                {String(idx + 1).padStart(2, '0')}
              </span>

              <div className="diag-card-frame">
                <img src={proj.coverImage} alt={proj.title} draggable={false} />
                {isActive && (
                  <div className="diag-card-overlay">
                    <span className="diag-open-pill">
                      <i className="fa-solid fa-expand" /> عرض التفاصيل
                    </span>
                  </div>
                )}
              </div>
            </motion.article>
          );
        })}
      </div>

      <div className="diag-stage-footer">
        <div className="diag-active-info">
          <span className="diag-active-cat">{activeProject.category}</span>
          <h4>{activeProject.title}</h4>
          <div className="diag-active-meta">
            <span>
              <i className="fa-solid fa-ruler-combined" /> {activeProject.scale || '1:100'}
            </span>
            <span>
              <i className="fa-regular fa-clock" /> {activeProject.duration || '-'}
            </span>
          </div>
        </div>

        <div className="diag-controls">
          <button
            type="button"
            className="diag-nav-btn"
            aria-label="المشروع السابق"
            onClick={() => step(-1)}
          >
            <i className="fa-solid fa-arrow-right" />
          </button>
          <button
            type="button"
            className="diag-nav-btn"
            aria-label="المشروع التالي"
            onClick={() => step(1)}
          >
            <i className="fa-solid fa-arrow-left" />
          </button>
          <button
            type="button"
            className="btn btn-primary diag-detail-btn"
            onClick={() => onSelectProject(activeProject)}
          >
            تفاصيل الماكيت <i className="fa-solid fa-arrow-left" />
          </button>
        </div>
      </div>
    </div>
  );
}
