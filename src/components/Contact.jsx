import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import Magnet from './reactbits/Magnet';
import SplitText from './reactbits/SplitText';
import { submitPublicInquiry } from '../data/siteData';
import { trackSiteEvent } from '../lib/siteActivity';
import { validateInquiryPayload } from '../lib/inquiryValidation';

const PROJECT_TYPES = [
  { id: 'كمبوند سكني', label: 'كمبوند سكني', icon: 'fa-city' },
  { id: 'برج إداري / مول', label: 'برج أو مول', icon: 'fa-building' },
  { id: 'فيلا / وحدة سكنية', label: 'فيلا أو وحدة', icon: 'fa-house-chimney' },
  { id: 'مخطط عام / مشروع خاص', label: 'مخطط عام', icon: 'fa-compass-drafting' },
];

const SCALE_PRESETS = ['1:50', '1:100', '1:200', '1:500'];
const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';
const TURNSTILE_SCRIPT_ID = 'cf-turnstile-script';

export default function Contact({ profile, cleanWa, waUrl }) {
  const [name, setName] = useState('');
  const [projectType, setProjectType] = useState('كمبوند سكني');
  const [scale, setScale] = useState('1:100');
  const [notes, setNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'ok' | 'err', text, waHref? }

  const turnstileRef = useRef(null);
  const widgetIdRef = useRef(null);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !turnstileRef.current) return undefined;

    let cancelled = false;
    const renderWidget = () => {
      if (cancelled || !turnstileRef.current || !window.turnstile) return;
      if (widgetIdRef.current !== null) return;
      widgetIdRef.current = window.turnstile.render(turnstileRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: 'light',
        language: 'ar',
        callback: (token) => setTurnstileToken(token || ''),
        'expired-callback': () => setTurnstileToken(''),
        'error-callback': () => setTurnstileToken(''),
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      let script = document.getElementById(TURNSTILE_SCRIPT_ID);
      if (!script) {
        script = document.createElement('script');
        script.id = TURNSTILE_SCRIPT_ID;
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', renderWidget);
      return () => {
        cancelled = true;
        script.removeEventListener('load', renderWidget);
        if (widgetIdRef.current !== null && window.turnstile) {
          window.turnstile.remove(widgetIdRef.current);
          widgetIdRef.current = null;
        }
      };
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current !== null && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, []);

  const resetTurnstile = () => {
    setTurnstileToken('');
    if (widgetIdRef.current !== null && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
    }
  };

  const buildWhatsappHref = () => {
    const msg = `مرحباً ${profile.engineerName}،\nالاسم/الشركة: ${name}\nنوع الماكيت المطلوب: ${projectType}\nمقياس الرسم المقترح: ${scale}\nتفاصيل إضافية: ${notes || 'لا يوجد'}`;
    return `https://wa.me/${cleanWa}?text=${encodeURIComponent(msg)}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setFeedback(null);

    const check = validateInquiryPayload({
      clientName: name,
      projectType,
      scale,
      notes,
      turnstileToken,
      honeypot,
    });

    if (!check.valid) {
      setFeedback({ type: 'err', text: check.message });
      return;
    }

    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setFeedback({ type: 'err', text: 'يرجى إتمام التحقق الأمني أولاً قبل إرسال الطلب.' });
      return;
    }

    const waHref = buildWhatsappHref();
    setSubmitting(true);

    try {
      const res = await submitPublicInquiry({
        clientName: check.data.clientName,
        projectType: check.data.projectType,
        scale: check.data.scale,
        notes: check.data.notes,
        turnstileToken,
        honeypot,
      });

      resetTurnstile();

      if (res.ok) {
        trackSiteEvent('inquiry_submit', {
          targetId: check.data.projectType,
          targetLabel: `طلب تسعير: ${check.data.projectType} (${check.data.scale})`,
        });
        setFeedback({
          type: 'ok',
          text: 'تم تسجيل طلبك في سجل الاستوديو بنجاح! جاري تحويلك إلى واتساب...',
          waHref,
        });
        window.open(waHref, '_blank', 'noopener,noreferrer');
      } else {
        setFeedback({
          type: 'err',
          text: res.message || 'تعذر حفظ الطلب حالياً، يمكنك التواصل مباشرة عبر واتساب.',
          waHref,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const cleanPhone = (profile.phone || '').replace(/[^0-9+]/g, '');

  return (
    <section id="contact">
      <div className="container">
        <motion.div
          className="section-header"
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
        >
          <b className="no">05</b>
          <div>
            <span className="lbl">ابدأ مشروعك معنا</span>
            <h3>
              <SplitText
                text="تواصل معنا لطلب عرض سعر أو معاينة"
                triggerOnScroll
                delay={0.045}
              />
            </h3>
          </div>
        </motion.div>

        <div className="contact-grid">
          <motion.div
            className="contact-info-card"
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <div className="contact-dark-top">
              <span className="contact-kicker">{'{ تواصل مباشر }'}</span>
              <span className="contact-live-pill">
                <i aria-hidden="true" /> متاح للاستشارات
              </span>
            </div>

            <h4>بيانات التواصل المباشر</h4>
            <p className="contact-dark-sub">
              تواصل معنا مباشرة لإرسال المخططات أو حجز موعد معاينة في الاستوديو.
            </p>

            <div className="contact-tiles">
              <a href={`tel:${cleanPhone}`} className="contact-tile">
                <span className="contact-tile-icon">
                  <i className="fa-solid fa-phone" />
                </span>
                <div className="contact-tile-meta">
                  <span>رقم الهاتف</span>
                  <strong dir="ltr">{profile.phone}</strong>
                </div>
              </a>

              <a href={waUrl} target="_blank" rel="noreferrer" className="contact-tile">
                <span className="contact-tile-icon is-teal">
                  <i className="fa-brands fa-whatsapp" />
                </span>
                <div className="contact-tile-meta">
                  <span>واتساب الأعمال</span>
                  <strong dir="ltr">{profile.whatsapp}</strong>
                </div>
              </a>

              <a href={`mailto:${profile.email}`} className="contact-tile">
                <span className="contact-tile-icon">
                  <i className="fa-solid fa-envelope" />
                </span>
                <div className="contact-tile-meta">
                  <span>البريد الإلكتروني</span>
                  <strong dir="ltr" style={{ textAlign: 'right' }}>{profile.email}</strong>
                </div>
              </a>

              <div className="contact-tile">
                <span className="contact-tile-icon">
                  <i className="fa-solid fa-location-dot" />
                </span>
                <div className="contact-tile-meta">
                  <span>المقر</span>
                  <strong>{profile.location}</strong>
                </div>
              </div>
            </div>

            <div className="contact-dark-foot">
              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                className="btn contact-wa-btn"
              >
                <i className="fa-brands fa-whatsapp" /> تواصل مباشرة عبر واتساب
              </a>

              <div className="social-links">
                {profile.facebook && (
                  <a href={profile.facebook} target="_blank" rel="noreferrer" aria-label="Facebook">
                    <i className="fa-brands fa-facebook-f" />
                  </a>
                )}
                {profile.instagram && (
                  <a href={profile.instagram} target="_blank" rel="noreferrer" aria-label="Instagram">
                    <i className="fa-brands fa-instagram" />
                  </a>
                )}
                {profile.linkedin && (
                  <a href={profile.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn">
                    <i className="fa-brands fa-linkedin-in" />
                  </a>
                )}
              </div>
            </div>
          </motion.div>

          <motion.form
            className="contact-form"
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.7, delay: 0.08, ease: [0.2, 0.7, 0.2, 1] }}
            onSubmit={handleSubmit}
          >
            <div className="contact-form-head">
              <span className="contact-form-kicker">{'{ طلب عرض سعر }'}</span>
              <h4>أرسل تفاصيل مشروعك عبر واتساب</h4>
            </div>

            {/* Honeypot anti-bot field (hidden from users) */}
            <input
              type="text"
              name="company_website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="contact-honeypot"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />

            <div className="form-group">
              <label htmlFor="inqName">الاسم / اسم الشركة العقارية</label>
              <input
                id="inqName"
                type="text"
                className="form-control"
                placeholder="مثال: م. أحمد - شركة النخيل للتطوير"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={160}
              />
            </div>

            <div className="form-group">
              <label>نوع المشروع المطلوب</label>
              <div className="contact-pill-grid" role="radiogroup" aria-label="نوع المشروع المطلوب">
                {PROJECT_TYPES.map((item) => {
                  const active = projectType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`contact-type-pill ${active ? 'is-active' : ''}`}
                      onClick={() => setProjectType(item.id)}
                    >
                      <i className={`fa-solid ${item.icon}`} aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-group">
              <label>مقياس الرسم المقترح</label>
              <div className="contact-scale-row" role="radiogroup" aria-label="مقياس الرسم المقترح">
                {SCALE_PRESETS.map((sc) => {
                  const active = scale === sc;
                  return (
                    <button
                      key={sc}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`contact-scale-chip ${active ? 'is-active' : ''}`}
                      onClick={() => setScale(sc)}
                    >
                      {sc}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="inqNotes">تفاصيل إضافية أو موعد المعرض (اختياري)</label>
              <textarea
                id="inqNotes"
                className="form-control"
                rows="3"
                maxLength={2000}
                placeholder="اكتب أبعاد الماكيت المطلوبة أو تفاصيل الإضاءة الذكية..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            {TURNSTILE_SITE_KEY && (
              <div className="contact-turnstile-wrap">
                <div ref={turnstileRef} />
              </div>
            )}

            {feedback && (
              <div className={`contact-feedback ${feedback.type === 'ok' ? 'is-ok' : 'is-err'}`}>
                <p>{feedback.text}</p>
                {feedback.waHref && (
                  <a
                    href={feedback.waHref}
                    target="_blank"
                    rel="noreferrer"
                    className="contact-feedback-wa"
                  >
                    <i className="fa-brands fa-whatsapp" /> متابعة عبر واتساب
                  </a>
                )}
              </div>
            )}

            <Magnet padding={30} magnetStrength={4} style={{ display: 'block' }}>
              <button
                type="submit"
                className="btn btn-primary contact-submit-btn"
                disabled={submitting}
              >
                <i
                  className={
                    submitting ? 'fa-solid fa-spinner fa-spin' : 'fa-brands fa-whatsapp'
                  }
                />{' '}
                {submitting ? 'جاري تسجيل الطلب...' : 'إرسال الطلب على واتساب الآن'}
              </button>
            </Magnet>
          </motion.form>
        </div>
      </div>
    </section>
  );
}
