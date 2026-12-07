import { motion } from 'framer-motion';
import SpotlightCard from './reactbits/SpotlightCard';
import SplitText from './reactbits/SplitText';

export default function Services({ services, onOpenServicesPage }) {
  return (
    <section id="services">
      <div className="container">
        <motion.div
          className="section-header"
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
        >
          <b className="no">02</b>
          <div>
            <span className="lbl">ماذا نقدم؟</span>
            <h3>
              <SplitText
                text="خدماتنا المتخصصة للمطورين العقاريين"
                triggerOnScroll
                delay={0.045}
              />
            </h3>
          </div>
        </motion.div>

        <div className="services-grid">
          {services.map((service, i) => (
            <motion.div
              key={`${service.title}-${i}`}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: 0.65,
                delay: i * 0.08,
                ease: [0.2, 0.7, 0.2, 1],
              }}
            >
              <SpotlightCard
                className="service-card"
                theme="light"
                spotlightColor="#b58a56"
                fillOpacity={0.14}
                style={{
                  '--spotlight-card-surface': 'var(--card)',
                  '--spotlight-card-border': 'var(--line)',
                  '--spotlight-card-shadow': 'none',
                  padding: '30px 24px',
                  borderRadius: 'var(--r)',
                  height: '100%',
                }}
              >
                <span className="idx">0{i + 1}</span>
                <div className="service-icon">
                  <i className={`fa-solid ${service.icon}`} />
                </div>
                <h4>{service.title}</h4>
                <p>{service.desc}</p>
              </SpotlightCard>
            </motion.div>
          ))}
        </div>

        {onOpenServicesPage && (
          <div style={{ marginTop: 32, display: 'flex', justifyContent: 'center' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={onOpenServicesPage}
            >
              تفاصيل الخدمات ومراحل العمل <i className="fa-solid fa-arrow-left" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
