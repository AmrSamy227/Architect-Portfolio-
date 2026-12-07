import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export default function ProjectModal({ project, onClose }) {
  const images =
    project?.gallery && project.gallery.length > 0
      ? project.gallery
      : project?.coverImage
      ? [project.coverImage]
      : [];

  const [activeImg, setActiveImg] = useState(images[0] || '');

  useEffect(() => {
    setActiveImg(images[0] || '');
  }, [project]);

  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, onClose]);

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          className="modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className="modal-box"
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.3, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="إغلاق"
              onClick={onClose}
            >
              <i className="fa-solid fa-xmark" />
            </button>

            <img
              className="modal-main-img"
              src={activeImg}
              alt={project.title}
            />

            {images.length > 0 && (
              <div className="modal-thumbs">
                {images.map((imgUrl, idx) => (
                  <img
                    key={`${imgUrl}-${idx}`}
                    src={imgUrl}
                    alt={`${project.title} - ${idx + 1}`}
                    className={activeImg === imgUrl ? 'active' : ''}
                    onClick={() => setActiveImg(imgUrl)}
                  />
                ))}
              </div>
            )}

            <span className="hero-badge" style={{ marginBottom: 10 }}>
              {project.category}
            </span>
            <h3 style={{ fontSize: '1.5rem', marginBottom: 10 }}>
              {project.title}
            </h3>
            <div
              className="project-meta"
              style={{ marginBottom: 15, fontSize: '.92rem' }}
            >
              <span>
                <i className="fa-solid fa-building" /> العميل:{' '}
                <strong>{project.client || 'شركة تطوير عقاري'}</strong>
              </span>
              <span>
                <i className="fa-solid fa-ruler-combined" /> مقياس الرسم:{' '}
                <strong>{project.scale || '-'}</strong>
              </span>
              <span>
                <i className="fa-regular fa-clock" /> مدة التنفيذ:{' '}
                <strong>{project.duration || '-'}</strong>
              </span>
            </div>
            <p style={{ color: 'var(--mute)', lineHeight: 1.9 }}>
              {project.description}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
