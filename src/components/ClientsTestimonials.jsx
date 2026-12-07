import { motion } from 'motion/react';
import SplitText from './reactbits/SplitText';
import SpotlightCard from './reactbits/SpotlightCard';

const PARTNER_LOGOS = [
  // 0: Twin towers
  (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="6" y="8" width="8" height="18" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
      <rect x="18" y="4" width="8" height="22" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M4 26h24" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
  // 1: Horizon arch
  (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M6 25V15a10 10 0 0 1 20 0v10" stroke="currentColor" strokeWidth="1.8" />
      <path d="M11 25v-8a5 5 0 0 1 10 0v8" stroke="currentColor" strokeWidth="1.8" />
      <path d="M4 25h24" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
  // 2: Orbit / Al-Madar
  (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="9" stroke="currentColor" strokeWidth="1.8" />
      <ellipse cx="16" cy="16" rx="13" ry="5" transform="rotate(-24 16 16)" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  ),
  // 3: Royal Gardens villa roof
  (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M5 15L16 6l11 9" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M8 14v11h16V14" stroke="currentColor" strokeWidth="1.8" />
      <rect x="13" y="18" width="6" height="7" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  ),
  // 4: Capital Business isometric cube
  (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <polygon points="16,4 27,10 27,22 16,28 5,22 5,10" stroke="currentColor" strokeWidth="1.8" />
      <polyline points="5,10 16,16 27,10" stroke="currentColor" strokeWidth="1.8" />
      <line x1="16" y1="16" x2="16" y2="28" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  ),
  // 5: Red Sea waves & tower
  (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M10 19V7l12 4v8" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M4 23c3 0 3-2 6-2s3 2 6 2 3-2 6-2 3 2 6 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M4 27c3 0 3-2 6-2s3 2 6 2 3-2 6-2 3 2 6 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
];

export default function ClientsTestimonials({ clients = [], testimonials = [] }) {
  return (
    <section id="clients" className="ct-section">
      <div className="container">
        <motion.div
          className="section-header"
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
        >
          <b className="no">04</b>
          <div>
            <span className="lbl">شركاء النجاح</span>
            <h3>
              <SplitText
                text="مطورون عقاريون وثقوا في دقة تنفيذنا"
                triggerOnScroll
                delay={0.045}
              />
            </h3>
          </div>
        </motion.div>

        {/* Partners Marquee (Logo + Company Name) */}
        <div className="ct-marquee" aria-label="شركاء النجاح">
          <div className="ct-marquee-viewport">
            <div className="ct-marquee-track">
              {[0, 1].map((dup) => (
                <div key={dup} className="ct-marquee-group" aria-hidden={dup === 1}>
                  {clients.map((client, idx) => (
                    <div key={`${dup}-${client.name}`} className="ct-marquee-item">
                      <span className="ct-marquee-logo" aria-hidden="true">
                        {PARTNER_LOGOS[idx % PARTNER_LOGOS.length]}
                      </span>
                      <span className="ct-marquee-name">{client.name}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Mobile Auto-Scrolling Testimonials Marquee */}
        {testimonials.length > 0 && (
          <div className="ct-mob-marquee" aria-label="آراء العملاء">
            <div className="ct-mob-marquee-viewport">
              <div className="ct-mob-marquee-track">
                {[0, 1].map((dup) => (
                  <div key={dup} className="ct-mob-marquee-group" aria-hidden={dup === 1}>
                    {testimonials.map((item) => (
                      <article key={`${dup}-${item.author}`} className="ct-mob-quote-card">
                        <div className="ct-quote-top">
                          <span className="ct-quote-icon" aria-hidden="true">
                            <i className="fa-solid fa-quote-right" />
                          </span>
                          <span className="ct-quote-context">{item.context}</span>
                        </div>
                        <p className="ct-quote-text">"{item.quote}"</p>
                        <div className="ct-quote-author">
                          <strong>{item.author}</strong>
                          <span>{item.role}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Desktop 3 Testimonials */}
        <div className="ct-quotes-grid">
          {testimonials.map((item, i) => (
            <motion.div
              key={item.author}
              initial={{ opacity: 0, y: 26 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.65, delay: i * 0.08 }}
            >
              <SpotlightCard
                className="ct-quote-card"
                theme="light"
                spotlightColor="#2a6f68"
                intensity={0.14}
                spotlightSize={220}
                softness={0.7}
                style={{
                  '--spotlight-card-surface': 'var(--card)',
                  '--spotlight-card-border': 'var(--line)',
                  '--spotlight-card-shadow': 'none',
                  padding: '28px 24px',
                  borderRadius: '20px',
                  height: '100%',
                }}
              >
                <div className="ct-quote-top">
                  <span className="ct-quote-icon" aria-hidden="true">
                    <i className="fa-solid fa-quote-right" />
                  </span>
                  <span className="ct-quote-context">{item.context}</span>
                </div>

                <p className="ct-quote-text">"{item.quote}"</p>

                <div className="ct-quote-author">
                  <strong>{item.author}</strong>
                  <span>{item.role}</span>
                </div>
              </SpotlightCard>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
