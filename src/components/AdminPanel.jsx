import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { supabase } from '../lib/supabase';
import {
  ALLOWED_IMAGE_ACCEPT,
  validateHttpsImageUrl,
} from '../lib/mediaValidation';
import {
  createInquiryInSupabase,
  DEFAULT_SITE_DATA,
  deleteInquiryInSupabase,
  fetchInquiriesFromSupabase,
  resetAppData,
  saveAllToSupabase,
  updateInquiryInSupabase,
  uploadMaquetteImage,
} from '../data/siteData';
import {
  clearAnalyticsInSupabase,
  fetchAnalyticsFromSupabase,
  markAsAdminBrowser,
} from '../lib/siteActivity';

const ADMIN_TABS = [
  { id: 'dashboard', label: 'الداشبورد والطلبات', icon: 'fa-chart-pie' },
  { id: 'analytics', label: 'الزيارات والتفاعلات', icon: 'fa-chart-line' },
  { id: 'projects', label: 'المشاريع والمعرض', icon: 'fa-cubes' },
  { id: 'profile', label: 'الهوية والتواصل', icon: 'fa-compass-drafting' },
  { id: 'services', label: 'الخدمات', icon: 'fa-layer-group' },
  { id: 'clients', label: 'العملاء والآراء', icon: 'fa-handshake' },
];

const EVENT_TYPE_LABELS = {
  page_view: { label: 'زيارة صفحة', color: '#6b9bd2' },
  project_view: { label: 'مشاهدة مشروع', color: '#d4a96a' },
  whatsapp_click: { label: 'تواصل واتساب', color: '#2a6f68' },
  phone_click: { label: 'أخذ رقم الهاتف', color: '#2f8a5b' },
  email_click: { label: 'بريد إلكتروني', color: '#9c78b8' },
  inquiry_submit: { label: 'إرسال طلب تسعير', color: '#b58a56' },
};

const INQUIRY_STATUSES = [
  { id: 'new', label: 'طلب جديد', color: '#d4a96a' },
  { id: 'reviewing', label: 'معاينة وتسعير', color: '#6b9bd2' },
  { id: 'in_progress', label: 'قيد التنفيذ', color: '#2a6f68' },
  { id: 'completed', label: 'مكتمل ومُسلّم', color: '#2f8a5b' },
  { id: 'archived', label: 'مؤرشف', color: '#7a7366' },
];

const SOURCE_LABELS = {
  website: 'نموذج الموقع',
  whatsapp: 'واتساب مباشر',
  phone: 'اتصال هاتفي',
  exhibition: 'معرض عقاري',
};

export default function AdminPanel({ appData, onUpdateData, onBack }) {
  const [session, setSession] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState('dashboard');
  const [draft, setDraft] = useState(() => structuredClone(appData));
  const [expandedProjId, setExpandedProjId] = useState(
    () => appData.projects?.[0]?.id ?? null
  );
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState('');
  const [notice, setNotice] = useState({ type: 'ok', text: '' });

  // Dashboard Inquiries & Orders State
  const [inquiries, setInquiries] = useState([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);
  const [missingInquiriesTable, setMissingInquiriesTable] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [showNewInquiryForm, setShowNewInquiryForm] = useState(false);
  const [editingInqId, setEditingInqId] = useState(null);
  const [editInqDraft, setEditInqDraft] = useState(null);

  // Add Service Popup Modal State
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [newServiceDraft, setNewServiceDraft] = useState({
    icon: 'fa-compass-drafting',
    title: '',
    desc: '',
  });

  // Project <-> Client Searchable Picker State
  const [clientPickerIdx, setClientPickerIdx] = useState(null);
  const [clientSearch, setClientSearch] = useState('');
  const [clientModeByProj, setClientModeByProj] = useState({});
  const [newProjClientDraft, setNewProjClientDraft] = useState({
    name: '',
    tag: '',
    phone: '',
  });

  // Analytics & Visitor Log State
  const [events, setEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [missingEventsTable, setMissingEventsTable] = useState(false);
  const [selectedVisitorId, setSelectedVisitorId] = useState(null);
  const [showResetAnalyticsModal, setShowResetAnalyticsModal] = useState(false);
  const [resetScope, setResetScope] = useState('all');
  const [backupBeforeReset, setBackupBeforeReset] = useState(true);
  const [resettingAnalytics, setResettingAnalytics] = useState(false);
  const [isAddingClient, setIsAddingClient] = useState(false);
  const [isMobileAdmin, setIsMobileAdmin] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 768px)').matches : false
  );
  const [inlineSaveVisible, setInlineSaveVisible] = useState(false);
  const [newInq, setNewInq] = useState({
    client_name: '',
    phone: '',
    project_type: 'كمبوند سكني',
    scale: '1:100',
    status: 'new',
    source: 'whatsapp',
    estimated_value: '',
    delivery_date: '',
    notes: '',
  });

  useEffect(() => {
    setDraft(structuredClone(appData));
  }, [appData]);

  const isAdminSession = (sess) => sess?.user?.app_metadata?.role === 'admin';

  useEffect(() => {
    if (!supabase) {
      setAuthChecking(false);
      return;
    }
    supabase.auth.getSession().then(async ({ data }) => {
      const current = data?.session || null;
      if (current && !isAdminSession(current)) {
        await supabase.auth.signOut();
        setSession(null);
      } else {
        if (current) markAsAdminBrowser();
        setSession(current);
      }
      setAuthChecking(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (nextSession && !isAdminSession(nextSession)) {
        await supabase.auth.signOut();
        setSession(null);
        setAuthError('هذا الحساب لا يملك صلاحية الإدارة.');
      } else {
        if (nextSession) markAsAdminBrowser();
        setSession(nextSession || null);
      }
    });
    return () => sub?.subscription?.unsubscribe();
  }, []);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(appData),
    [draft, appData]
  );

  const loadInquiries = async () => {
    setInquiriesLoading(true);
    try {
      const res = await fetchInquiriesFromSupabase();
      setInquiries(res.data);
      setMissingInquiriesTable(res.missingTable);
    } catch {
      showNotice('تعذر تحميل سجل الطلبات', 'err');
    } finally {
      setInquiriesLoading(false);
    }
  };

  const loadAnalytics = async () => {
    setEventsLoading(true);
    try {
      const res = await fetchAnalyticsFromSupabase(500);
      setEvents(res.data);
      setMissingEventsTable(res.missingTable);
    } catch {
      showNotice('تعذر تحميل سجل الزوار والتفاعلات', 'err');
    } finally {
      setEventsLoading(false);
    }
  };

  useEffect(() => {
    if (session) {
      loadInquiries();
      loadAnalytics();
    }
  }, [session]);

  const analyticsSummary = useMemo(() => {
    const uniqueVisitors = new Set(events.map((e) => e.visitor_id)).size;
    const pageViews = events.filter((e) => e.event_type === 'page_view').length;
    const projectViews = events.filter((e) => e.event_type === 'project_view');
    const whatsappClicks = events.filter((e) => e.event_type === 'whatsapp_click').length;
    const phoneClicks = events.filter((e) => e.event_type === 'phone_click').length;
    const emailClicks = events.filter((e) => e.event_type === 'email_click').length;
    const inquirySubmits = events.filter((e) => e.event_type === 'inquiry_submit').length;

    // Daily grouped breakdown (YYYY-MM-DD)
    const dayMap = new Map();
    events.forEach((ev) => {
      const day = (ev.created_at || '').slice(0, 10) || 'غير محدد';
      if (!dayMap.has(day)) {
        dayMap.set(day, {
          day,
          visitors: new Set(),
          pageViews: 0,
          projectViews: 0,
          whatsapp: 0,
          phone: 0,
          total: 0,
        });
      }
      const bucket = dayMap.get(day);
      bucket.visitors.add(ev.visitor_id);
      bucket.total += 1;
      if (ev.event_type === 'page_view') bucket.pageViews += 1;
      if (ev.event_type === 'project_view') bucket.projectViews += 1;
      if (ev.event_type === 'whatsapp_click') bucket.whatsapp += 1;
      if (ev.event_type === 'phone_click') bucket.phone += 1;
    });
    const dailyRows = Array.from(dayMap.values())
      .map((d) => ({ ...d, uniqueVisitors: d.visitors.size }))
      .sort((a, b) => b.day.localeCompare(a.day));

    // Per-project UNIQUE visitors + total returning views (5m+ apart)
    const projMap = new Map();
    projectViews.forEach((ev) => {
      const key = ev.target_id || ev.target_label || 'unknown';
      const label = ev.target_label || `مشروع #${key}`;
      const cur = projMap.get(key) || {
        id: key,
        title: label,
        visitors: new Set(),
        totalViews: 0,
      };
      cur.visitors.add(ev.visitor_id);
      cur.totalViews += 1;
      projMap.set(key, cur);
    });
    draft.projects.forEach((p) => {
      const key = String(p.id);
      if (!projMap.has(key)) {
        projMap.set(key, { id: key, title: p.title, visitors: new Set(), totalViews: 0 });
      }
    });
    const totalUniqueProjectViewers = Array.from(projMap.values()).reduce(
      (sum, item) => sum + item.visitors.size,
      0
    );
    const projectStats = Array.from(projMap.values())
      .map((item) => {
        const uniqueCount = item.visitors.size;
        const totalViews = item.totalViews;
        const repeatCount = Math.max(totalViews - uniqueCount, 0);
        return {
          id: item.id,
          title: item.title,
          uniqueCount,
          totalViews,
          repeatCount,
          pct:
            totalUniqueProjectViewers > 0
              ? Math.round((uniqueCount / totalUniqueProjectViewers) * 100)
              : 0,
        };
      })
      .sort((a, b) => b.uniqueCount - a.uniqueCount || b.repeatCount - a.repeatCount || b.totalViews - a.totalViews);

    // Per-visitor repeat & interest table (with per-project breakdown + timeline)
    const visitorMap = new Map();
    events.forEach((ev) => {
      const vid = ev.visitor_id || 'unknown';
      const cur = visitorMap.get(vid) || {
        visitorId: vid,
        totalEvents: 0,
        pageViews: 0,
        projects: new Set(),
        projectBreakdownMap: new Map(),
        timeline: [],
        projectHits: 0,
        whatsapp: 0,
        phone: 0,
        email: 0,
        inquiry: 0,
        lastSeen: ev.created_at || '',
        firstSeen: ev.created_at || '',
      };
      cur.totalEvents += 1;
      cur.timeline.push(ev);
      if (ev.event_type === 'page_view') cur.pageViews += 1;
      if (ev.event_type === 'project_view') {
        cur.projectHits += 1;
        const pKey = ev.target_id || ev.target_label || 'unknown';
        const pLabel = ev.target_label || `مشروع #${pKey}`;
        if (ev.target_id) cur.projects.add(ev.target_id);
        const pEntry = cur.projectBreakdownMap.get(pKey) || {
          id: pKey,
          title: pLabel,
          count: 0,
          lastViewed: ev.created_at || '',
        };
        pEntry.count += 1;
        if (ev.created_at && ev.created_at > pEntry.lastViewed) {
          pEntry.lastViewed = ev.created_at;
        }
        cur.projectBreakdownMap.set(pKey, pEntry);
      }
      if (ev.event_type === 'whatsapp_click') cur.whatsapp += 1;
      if (ev.event_type === 'phone_click') cur.phone += 1;
      if (ev.event_type === 'email_click') cur.email += 1;
      if (ev.event_type === 'inquiry_submit') cur.inquiry += 1;
      if (ev.created_at && ev.created_at > cur.lastSeen) cur.lastSeen = ev.created_at;
      if (ev.created_at && (!cur.firstSeen || ev.created_at < cur.firstSeen)) {
        cur.firstSeen = ev.created_at;
      }
      visitorMap.set(vid, cur);
    });
    const visitorRows = Array.from(visitorMap.values())
      .map((v) => ({
        ...v,
        uniqueProjects: v.projects.size,
        isReturning: v.pageViews > 1 || v.projectHits > v.projects.size,
        projectBreakdown: Array.from(v.projectBreakdownMap.values()).sort(
          (a, b) => b.count - a.count
        ),
        timeline: v.timeline.sort((a, b) =>
          (b.created_at || '').localeCompare(a.created_at || '')
        ),
      }))
      .sort((a, b) => b.totalEvents - a.totalEvents || b.lastSeen.localeCompare(a.lastSeen));

    const returningVisitors = visitorRows.filter((v) => v.pageViews > 1 || v.projectHits > v.uniqueProjects).length;

    return {
      uniqueVisitors,
      returningVisitors,
      pageViews,
      totalProjViews: projectViews.length,
      totalUniqueProjectViewers,
      whatsappClicks,
      phoneClicks,
      emailClicks,
      inquirySubmits,
      dailyRows,
      projectStats,
      visitorRows,
    };
  }, [events, draft.projects]);

  const isClientRequested = (inq) => inq?.source === 'website' && inq?.status === 'new';

  const getInquiryDisplayStatus = (inq) => {
    if (isClientRequested(inq)) {
      return { id: 'requested', label: 'قيد الطلب', color: '#b58a56' };
    }
    return INQUIRY_STATUSES.find((s) => s.id === inq.status) || INQUIRY_STATUSES[0];
  };

  const dashboardMetrics = useMemo(() => {
    const total = inquiries.length;
    const requestedCount = inquiries.filter((i) => i.source === 'website' && i.status === 'new').length;
    const newCount = inquiries.filter((i) => i.status === 'new' && i.source !== 'website').length;
    const reviewingCount = inquiries.filter((i) => i.status === 'reviewing').length;
    const inProgressCount = inquiries.filter((i) => i.status === 'in_progress').length;
    const completedCount = inquiries.filter((i) => i.status === 'completed').length;
    const activeTotal = Math.max(total - inquiries.filter((i) => i.status === 'archived').length, 0);
    const completionRate = activeTotal > 0 ? Math.round((completedCount / activeTotal) * 100) : 0;

    const typeCounts = {};
    inquiries.forEach((inq) => {
      const key = inq.project_type || 'أخرى';
      typeCounts[key] = (typeCounts[key] || 0) + 1;
    });

    return {
      total,
      requestedCount,
      newCount,
      reviewingCount,
      inProgressCount,
      completedCount,
      completionRate,
      typeCounts: Object.entries(typeCounts).sort((a, b) => b[1] - a[1]),
    };
  }, [inquiries]);

  const filteredInquiries = useMemo(() => {
    if (statusFilter === 'all') return inquiries;
    if (statusFilter === 'requested') {
      return inquiries.filter((i) => i.source === 'website' && i.status === 'new');
    }
    if (statusFilter === 'new') {
      return inquiries.filter((i) => i.status === 'new' && i.source !== 'website');
    }
    return inquiries.filter((i) => i.status === statusFilter);
  }, [inquiries, statusFilter]);

  const handleCreateInquiry = async (e) => {
    e.preventDefault();
    if (!newInq.client_name.trim()) return;
    try {
      const created = await createInquiryInSupabase(newInq);
      setInquiries((prev) => [created, ...prev]);
      setNewInq({
        client_name: '',
        phone: '',
        project_type: 'كمبوند سكني',
        scale: '1:100',
        status: 'new',
        source: 'whatsapp',
        estimated_value: '',
        delivery_date: '',
        notes: '',
      });
      setShowNewInquiryForm(false);
      showNotice('تم تسجيل الطلب / المشروع بنجاح ✓');
    } catch (err) {
      showNotice(`تعذر تسجيل الطلب: ${err?.message || ''}`, 'err');
    }
  };

  const handleInquiryStatusChange = async (id, nextStatus) => {
    try {
      const updated = await updateInquiryInSupabase(id, { status: nextStatus });
      setInquiries((prev) => prev.map((item) => (item.id === id ? updated : item)));
      showNotice('تم تحديث حالة الطلب ✓');
    } catch (err) {
      showNotice(`فشل تحديث الحالة: ${err?.message || ''}`, 'err');
    }
  };

  const startEditInquiry = (inq) => {
    setEditingInqId(inq.id);
    setEditInqDraft({
      client_name: inq.client_name || '',
      phone: inq.phone || '',
      project_type: inq.project_type || 'كمبوند سكني',
      scale: inq.scale || '1:100',
      status: inq.status || 'new',
      source: inq.source || 'website',
      estimated_value: inq.estimated_value || '',
      delivery_date: inq.delivery_date || '',
      notes: inq.notes || '',
    });
  };

  const handleSaveEditInquiry = async (e) => {
    e.preventDefault();
    if (!editingInqId || !editInqDraft?.client_name?.trim()) return;
    try {
      const updated = await updateInquiryInSupabase(editingInqId, editInqDraft);
      setInquiries((prev) => prev.map((item) => (item.id === editingInqId ? updated : item)));
      setEditingInqId(null);
      setEditInqDraft(null);
      showNotice('تم تعديل بيانات المشروع بنجاح ✓');
    } catch (err) {
      showNotice(`تعذر حفظ التعديلات: ${err?.message || ''}`, 'err');
    }
  };

  const handleDeleteInquiry = async (id) => {
    try {
      await deleteInquiryInSupabase(id);
      if (editingInqId === id) {
        setEditingInqId(null);
        setEditInqDraft(null);
      }
      setInquiries((prev) => prev.filter((item) => item.id !== id));
      showNotice('تم حذف السجل');
    } catch (err) {
      showNotice(`فشل الحذف: ${err?.message || ''}`, 'err');
    }
  };

  const showNotice = (text, type = 'ok') => {
    setNotice({ type, text });
    setTimeout(() => setNotice({ type: 'ok', text: '' }), 3600);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    setAuthError('');
    setAuthLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        if (error.message?.toLowerCase().includes('email not confirmed')) {
          setAuthError(
            'الحساب غير مؤكّد: افتح Supabase ← Authentication ← Users واضغط Confirm User.'
          );
        } else {
          setAuthError(
            `تعذر الدخول (${error.message || 'Invalid credentials'}) — تأكد من الإيميل والباسورد.`
          );
        }
      } else if (data?.session && !isAdminSession(data.session)) {
        await supabase.auth.signOut();
        setAuthError('هذا الحساب لا يملك صلاحية الإدارة (يجب تعيين role: admin في app_metadata).');
      }
    } catch {
      setAuthError('تعذر الاتصال بـ Supabase. تأكد من الاتصال بالإنترنت.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase?.auth.signOut();
    onBack();
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveAllToSupabase(draft);
      onUpdateData(draft);
      showNotice('تم حفظ ونشر التعديلات على Supabase بنجاح ✓');
    } catch (err) {
      const msg = err?.message || '';
      if (msg.includes('relation') || msg.includes('does not exist')) {
        showNotice('تأكد من تشغيل ملف schema.sql في Supabase SQL Editor أولاً.', 'err');
      } else {
        showNotice(`تعذر الحفظ: ${msg || 'تحقق من الصلاحيات'}`, 'err');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    const fresh = resetAppData();
    setDraft(structuredClone(fresh));
    onUpdateData(fresh);
    showNotice('تمت استعادة البيانات الافتراضية في المسودة');
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'siteData.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateProfile = (key, value) => {
    setDraft((prev) => ({
      ...prev,
      profile: { ...prev.profile, [key]: value },
    }));
  };

  const updateProject = (idx, key, value) => {
    setDraft((prev) => {
      const next = [...prev.projects];
      next[idx] = { ...next[idx], [key]: value };
      return { ...prev, projects: next };
    });
  };

  const addProject = () => {
    const newId = Date.now();
    setDraft((prev) => ({
      ...prev,
      projects: [
        {
          id: newId,
          title: 'مشروع ماكيت جديد',
          category: 'كمبوندات',
          client: 'شركة تطوير عقاري',
          scale: '1:100',
          duration: '15 يوم',
          description: 'وصف تفصيلي للماكيت والمواد المستخدمة.',
          coverImage: DEFAULT_SITE_DATA.projects[0].coverImage,
          gallery: [DEFAULT_SITE_DATA.projects[0].coverImage],
        },
        ...prev.projects,
      ],
    }));
    setExpandedProjId(newId);
    showNotice('تمت إضافة مشروع جديد للمسودة');
  };

  const deleteProject = (idx) => {
    setDraft((prev) => ({
      ...prev,
      projects: prev.projects.filter((_, i) => i !== idx),
    }));
    showNotice('تم حذف المشروع من المسودة (اضغط حفظ لتأكيد الحذف)');
  };

  const handleCoverUpload = async (idx, file) => {
    if (!file) return;
    setUploadingKey(`cover-${idx}`);
    try {
      const url = await uploadMaquetteImage(file);
      updateProject(idx, 'coverImage', url);
      showNotice('تم رفع صورة الغلاف إلى Supabase Storage ✓');
    } catch (err) {
      showNotice(`فشل رفع الصورة: ${err?.message || 'تأكد من Storage Bucket'}`, 'err');
    } finally {
      setUploadingKey('');
    }
  };

  const handleGalleryUpload = async (idx, files) => {
    if (!files?.length) return;
    setUploadingKey(`gallery-${idx}`);
    try {
      const urls = await Promise.all(Array.from(files).map((f) => uploadMaquetteImage(f)));
      const current = Array.isArray(draft.projects[idx].gallery)
        ? draft.projects[idx].gallery
        : [];
      updateProject(idx, 'gallery', [...current, ...urls]);
      showNotice(`تم رفع ${urls.length} صورة للمعرض ✓`);
    } catch (err) {
      showNotice(`فشل رفع صور المعرض: ${err?.message || ''}`, 'err');
    } finally {
      setUploadingKey('');
    }
  };

  const removeGalleryImage = (projIdx, imgIdx) => {
    const current = draft.projects[projIdx].gallery || [];
    updateProject(
      projIdx,
      'gallery',
      current.filter((_, i) => i !== imgIdx)
    );
  };

  const updateService = (idx, key, value) => {
    setDraft((prev) => {
      const next = [...prev.services];
      next[idx] = { ...next[idx], [key]: value };
      return { ...prev, services: next };
    });
  };

  const addService = () => {
    setNewServiceDraft({
      icon: 'fa-compass-drafting',
      title: '',
      desc: '',
    });
    setShowServiceModal(true);
  };

  const handleConfirmAddService = (e) => {
    e.preventDefault();
    if (!newServiceDraft.title.trim()) return;
    setDraft((prev) => ({
      ...prev,
      services: [
        ...prev.services,
        {
          icon: newServiceDraft.icon || 'fa-compass-drafting',
          title: newServiceDraft.title.trim(),
          desc: newServiceDraft.desc.trim() || 'تفاصيل الخدمة الهندسية.',
        },
      ],
    }));
    setShowServiceModal(false);
    showNotice('تمت إضافة الخدمة — اضغط حفظ ونشر للجميع لتثبيتها ✓');
  };

  const handleAttachNewClientToProject = (projIdx) => {
    const cleanName = newProjClientDraft.name.trim();
    if (!cleanName) {
      showNotice('يرجى كتابة اسم العميل أولاً', 'err');
      return;
    }
    setDraft((prev) => {
      const exists = prev.clients.some(
        (c) => (c.name || '').trim().toLowerCase() === cleanName.toLowerCase()
      );
      const nextClients = exists
        ? prev.clients
        : [
            ...prev.clients,
            {
              name: cleanName,
              tag: newProjClientDraft.tag.trim() || 'القاهرة',
              phone: newProjClientDraft.phone.trim(),
            },
          ];
      const nextProjects = [...prev.projects];
      nextProjects[projIdx] = { ...nextProjects[projIdx], client: cleanName };
      return { ...prev, clients: nextClients, projects: nextProjects };
    });
    setNewProjClientDraft({ name: '', tag: '', phone: '' });
    setClientModeByProj((prev) => ({ ...prev, [projIdx]: 'existing' }));
    showNotice(`تم ربط العميل "${cleanName}" وإضافته لقائمة العملاء ✓`);
  };

  const deleteService = (idx) => {
    setDraft((prev) => ({
      ...prev,
      services: prev.services.filter((_, i) => i !== idx),
    }));
  };

  const updateClient = (idx, key, value) => {
    setDraft((prev) => {
      const next = [...prev.clients];
      next[idx] = { ...next[idx], [key]: value };
      return { ...prev, clients: next };
    });
  };

  const addClient = () => {
    if (isAddingClient && !draft.clients[0]?.name?.trim()) {
      showNotice('أدخل اسم الشركة المظلل بالأحمر أولاً ثم اضغط حفظ', 'err');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      clients: [{ name: '', tag: '', phone: '' }, ...prev.clients],
    }));
    setIsAddingClient(true);
  };

  const deleteClient = (idx) => {
    if (idx === 0 && isAddingClient) {
      setIsAddingClient(false);
    }
    setDraft((prev) => ({
      ...prev,
      clients: prev.clients.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveNewClient = async () => {
    if (!draft.clients[0]?.name?.trim()) {
      showNotice('يرجى إدخال اسم المطور أو الشركة قبل الحفظ', 'err');
      return;
    }
    await handleSave();
    setIsAddingClient(false);
  };

  const updateTestimonial = (idx, key, value) => {
    setDraft((prev) => {
      const next = [...prev.testimonials];
      next[idx] = { ...next[idx], [key]: value };
      return { ...prev, testimonials: next };
    });
  };

  const getEventsByScope = (scope) => {
    if (scope === 'project_view') return events.filter((e) => e.event_type === 'project_view');
    if (scope === 'page_view') return events.filter((e) => e.event_type === 'page_view');
    if (scope === 'contacts') {
      const contactTypes = new Set(['whatsapp_click', 'phone_click', 'email_click', 'inquiry_submit']);
      return events.filter((e) => contactTypes.has(e.event_type));
    }
    return events;
  };

  const exportAnalyticsBackup = (scope) => {
    const targetRows = getEventsByScope(scope);
    const escHtml = (val) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const scopeLabels = {
      all: 'جميع البيانات',
      project_view: 'مشاهدات المشاريع فقط',
      page_view: 'زيارات الصفحات فقط',
      contacts: 'تفاعلات التواصل فقط',
    };

    const uniqueCount = new Set(targetRows.map((e) => e.visitor_id)).size;
    const exportDate = new Date().toLocaleString('en-GB', { hour12: false });

    const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns="http://www.w3.org/TR/REC-html40" dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8" />
  <!--[if gte mso 9]><xml>
    <x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>
      <x:Name>تقرير الزيارات</x:Name>
      <x:WorksheetOptions><x:DisplayRightToLeft/></x:WorksheetOptions>
    </x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook>
  </xml><![endif]-->
  <style>
    body { font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif; direction: rtl; }
    table { border-collapse: collapse; margin-bottom: 18px; }
    th, td { border: 1px solid #d9d2c3; padding: 8px 12px; font-size: 11pt; vertical-align: middle; }
    .title-cell { background: #17150f; color: #d4a96a; font-size: 14pt; font-weight: bold; text-align: center; padding: 12px; }
    .meta-cell { background: #f4f0e6; color: #5b5447; font-size: 10pt; text-align: center; }
    .sec-head { background: #2a6f68; color: #ffffff; font-weight: bold; font-size: 11.5pt; text-align: right; }
    .tbl-head th { background: #17150f; color: #faf8f3; font-weight: bold; text-align: center; }
    .row-even td { background: #ffffff; }
    .row-odd td { background: #faf8f3; }
    .num { text-align: center; font-weight: bold; }
    .txt { mso-number-format: "\\@"; text-align: right; }
    .ltr { mso-number-format: "\\@"; text-align: center; direction: ltr; }
  </style>
</head>
<body>
  <table>
    <colgroup>
      <col style="width:140px" />
      <col style="width:110px" />
      <col style="width:120px" />
      <col style="width:150px" />
      <col style="width:260px" />
    </colgroup>
    <tr><td colspan="5" class="title-cell">تقرير إحصائيات الزوار والتفاعلات — ${escHtml(draft.profile.brandName)}</td></tr>
    <tr><td colspan="5" class="meta-cell">النطاق: ${escHtml(scopeLabels[scope] || scope)} &nbsp;|&nbsp; تاريخ التصدير: ${escHtml(exportDate)} &nbsp;|&nbsp; إجمالي السجلات: ${targetRows.length} &nbsp;|&nbsp; الزوار الفعليون: ${uniqueCount}</td></tr>
    <tr><td colspan="5" style="border:0;height:8px"></td></tr>

    <tr><td colspan="5" class="sec-head">1. ملخص الأداء العام</td></tr>
    <tr class="tbl-head">
      <th>الزوار الفعليون</th>
      <th>زيارات الصفحات</th>
      <th>مشاهدات المشاريع</th>
      <th>نقرات واتساب</th>
      <th>هاتف / بريد / طلبات</th>
    </tr>
    <tr class="row-even">
      <td class="num">${analyticsSummary.uniqueVisitors}</td>
      <td class="num">${analyticsSummary.pageViews}</td>
      <td class="num">${analyticsSummary.totalProjViews}</td>
      <td class="num">${analyticsSummary.whatsappClicks}</td>
      <td class="num">${analyticsSummary.phoneClicks} هاتف · ${analyticsSummary.emailClicks} بريد · ${analyticsSummary.inquirySubmits} طلب</td>
    </tr>
    <tr><td colspan="5" style="border:0;height:10px"></td></tr>

    <tr><td colspan="5" class="sec-head">2. إحصائيات المشاريع وتكرار المشاهدات</td></tr>
    <tr class="tbl-head">
      <th colspan="2">اسم المشروع</th>
      <th>العملاء الفعليون</th>
      <th>إجمالي الزيارات</th>
      <th>النسبة والتكرار</th>
    </tr>
    ${analyticsSummary.projectStats
      .map(
        (ps, i) => `
    <tr class="${i % 2 === 0 ? 'row-even' : 'row-odd'}">
      <td colspan="2" class="txt">${escHtml(ps.title)}</td>
      <td class="num">${ps.uniqueCount}</td>
      <td class="num">${ps.totalViews}</td>
      <td class="num">${ps.pct}% (${ps.repeatCount} تكرار)</td>
    </tr>`
      )
      .join('')}
    <tr><td colspan="5" style="border:0;height:10px"></td></tr>

    <tr><td colspan="5" class="sec-head">3. سجل التفاعلات التفصيلي (${targetRows.length})</td></tr>
    <tr class="tbl-head">
      <th>التاريخ</th>
      <th>الوقت</th>
      <th>الزائر</th>
      <th>نوع التفاعل</th>
      <th>التفاصيل / المشروع</th>
    </tr>
    ${targetRows
      .map((ev, i) => {
        const typeLabel = EVENT_TYPE_LABELS[ev.event_type]?.label || ev.event_type;
        const dObj = ev.created_at ? new Date(ev.created_at) : null;
        const datePart = dObj ? dObj.toISOString().slice(0, 10) : '';
        const timePart = dObj
          ? dObj.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })
          : '';
        const details = ev.target_label || ev.target_id || '—';
        return `
    <tr class="${i % 2 === 0 ? 'row-even' : 'row-odd'}">
      <td class="ltr">${escHtml(datePart)}</td>
      <td class="ltr">${escHtml(timePart)}</td>
      <td class="ltr">#${escHtml(String(ev.visitor_id || '').slice(0, 6))}</td>
      <td class="txt">${escHtml(typeLabel)}</td>
      <td class="txt">${escHtml(details)}</td>
    </tr>`;
      })
      .join('')}
  </table>
</body>
</html>`;

    const blob = new Blob([`\uFEFF${html}`], {
      type: 'application/vnd.ms-excel;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const stamp = new Date().toISOString().slice(0, 10);
    a.download = `archscale-analytics-${scope}-${stamp}.xls`;
    a.click();
    URL.revokeObjectURL(url);
    return targetRows.length;
  };

  const handleConfirmResetAnalytics = async () => {
    setResettingAnalytics(true);
    try {
      let backedUpCount = 0;
      if (backupBeforeReset) {
        backedUpCount = exportAnalyticsBackup(resetScope);
      }
      await clearAnalyticsInSupabase(resetScope);
      if (resetScope === 'all') {
        setEvents([]);
      } else if (resetScope === 'project_view') {
        setEvents((prev) => prev.filter((e) => e.event_type !== 'project_view'));
      } else if (resetScope === 'page_view') {
        setEvents((prev) => prev.filter((e) => e.event_type !== 'page_view'));
      } else if (resetScope === 'contacts') {
        const contactTypes = new Set(['whatsapp_click', 'phone_click', 'email_click', 'inquiry_submit']);
        setEvents((prev) => prev.filter((e) => !contactTypes.has(e.event_type)));
      }
      setSelectedVisitorId(null);
      setShowResetAnalyticsModal(false);
      showNotice(
        backupBeforeReset
          ? `تم حفظ نسخة احتياطية (${backedUpCount} سجل) وتصفير البيانات بنجاح ✓`
          : 'تم تصفير البيانات المحددة بنجاح ✓'
      );
    } catch (err) {
      showNotice(`تعذر التصفير: ${err?.message || ''}`, 'err');
    } finally {
      setResettingAnalytics(false);
    }
  };

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const onChange = () => setIsMobileAdmin(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Hide mobile floating save bar smoothly when an inline save bar scrolls into view
  useEffect(() => {
    if (!isMobileAdmin || !isDirty) {
      setInlineSaveVisible(false);
      return undefined;
    }
    const targets = Array.from(document.querySelectorAll('.adm-inline-save-row'));
    if (targets.length === 0 || typeof IntersectionObserver === 'undefined') {
      setInlineSaveVisible(false);
      return undefined;
    }
    const visibleSet = new Set();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) visibleSet.add(entry.target);
          else visibleSet.delete(entry.target);
        });
        setInlineSaveVisible(visibleSet.size > 0);
      },
      { threshold: 0.15 }
    );
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [isMobileAdmin, isDirty, tab, expandedProjId]);

  const renderInlineSaveBar = () => (
    <div className="adm-inline-save-row">
      {isDirty ? (
        <span className="adm-inline-dirty-hint">
          <i className="fa-solid fa-circle-dot" /> توجد تعديلات غير منشورة
        </span>
      ) : (
        <span className="adm-inline-saved-hint">جميع التعديلات محفوظة</span>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {isDirty && (
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setDraft(structuredClone(appData));
              setIsAddingClient(false);
              showNotice('تم التراجع عن التعديلات غير المحفوظة');
            }}
            disabled={saving}
          >
            <i className="fa-solid fa-rotate-right" /> تراجع
          </button>
        )}
        <button
          type="button"
          className={`btn adm-save-btn ${isDirty ? 'is-dirty' : ''}`}
          onClick={handleSave}
          disabled={saving}
        >
          <i className={`fa-solid ${saving ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'}`} />
          {saving ? 'جاري النشر...' : 'حفظ ونشر للجميع'}
        </button>
      </div>
    </div>
  );

  if (authChecking) {
    return (
      <div className="adm-login-shell">
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          className="adm-login-loader"
        >
          <i className="fa-solid fa-compass-drafting fa-spin" />
          <span>جاري التحقق من الجلسة...</span>
        </motion.div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="adm-login-shell">
        <motion.form
          onSubmit={handleLogin}
          className="adm-login-card"
          initial={{ opacity: 0, y: 22, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <div className="adm-login-badge">
            <i className="fa-solid fa-shield-halved" /> بوابة الإدارة المحمية
          </div>
          <h2>تسجيل دخول الاستوديو</h2>
          <p className="adm-login-sub">
            سجّل الدخول بحساب Supabase لإدارة المشاريع، الصور، وبيانات التواصل.
          </p>

          <AnimatePresence>
            {authError && (
              <motion.div
                className="adm-alert-err"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
              >
                {authError}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="form-group">
            <label htmlFor="admEmail">البريد الإلكتروني</label>
            <input
              id="admEmail"
              type="email"
              className="form-control"
              dir="ltr"
              placeholder="admin@archscale.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="admPass">كلمة المرور</label>
            <div className="adm-pass-wrap">
              <input
                id="admPass"
                type={showPassword ? 'text' : 'password'}
                className="form-control"
                dir="ltr"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="adm-pass-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              >
                <i className={`fa-regular ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`} />
              </button>
            </div>
          </div>

          <div className="adm-login-actions">
            <button type="submit" className="btn adm-btn-gold" disabled={authLoading}>
              {authLoading ? 'جاري الدخول...' : 'دخول للوحة التحكم'}
            </button>
            <button type="button" className="btn adm-btn-dark-ghost" onClick={onBack}>
              رجوع للموقع
            </button>
          </div>
        </motion.form>
      </div>
    );
  }

  return (
    <div className="adm-shell">
      {/* Dark Studio Top Bar */}
      <header className="adm-topbar">
        <div className="container adm-topbar-inner">
          <div className="adm-brand-block">
            <div className="adm-brand-icon">
              <i className="fa-solid fa-compass-drafting" />
            </div>
            <div>
              <div className="adm-brand-row">
                <h2>لوحة تحكم {draft.profile.brandName}</h2>
                {isDirty && (
                  <motion.span
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="adm-dirty-pill"
                  >
                    تعديلات غير محفوظة
                  </motion.span>
                )}
              </div>
              <span className="adm-user-email">{session.user?.email}</span>
            </div>
          </div>

          <div className="adm-top-actions">
            <button type="button" className="btn adm-btn-dark-ghost" onClick={handleExport} title="تصدير JSON">
              <i className="fa-solid fa-download" /> <span>تصدير</span>
            </button>
            <button type="button" className="btn adm-btn-dark-ghost" onClick={handleReset} title="استعادة الافتراضي">
              <i className="fa-solid fa-rotate-left" /> <span>افتراضي</span>
            </button>
            <button type="button" className="btn adm-btn-dark-ghost" onClick={onBack}>
              <i className="fa-solid fa-arrow-up-right-from-square" /> <span>الموقع</span>
            </button>
            <button type="button" className="btn adm-btn-danger-ghost" onClick={handleLogout} title="تسجيل الخروج">
              <i className="fa-solid fa-right-from-bracket" />
            </button>
          </div>
        </div>
      </header>

      <main className="container adm-main">
        {/* Studio Summary Cards */}
        <div className="adm-stats-grid">
          {[
            { label: 'المشاريع المنشورة', val: draft.projects.length, icon: 'fa-cubes', tone: 'gold' },
            { label: 'الشركاء والمطورون', val: draft.clients.length, icon: 'fa-building', tone: 'teal' },
            { label: 'التخصصات', val: draft.services.length, icon: 'fa-layer-group', tone: 'ink' },
            { label: 'آراء العملاء', val: draft.testimonials.length, icon: 'fa-quote-right', tone: 'gold' },
          ].map((stat, idx) => (
            <motion.div
              key={stat.label}
              className={`adm-stat-card tone-${stat.tone}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: idx * 0.05 }}
              whileHover={{ y: -3 }}
            >
              <span className="adm-stat-icon">
                <i className={`fa-solid ${stat.icon}`} />
              </span>
              <div>
                <strong>{stat.val}</strong>
                <span>{stat.label}</span>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Animated Spring Tab Bar */}
        <div className="adm-tabs-wrap" role="tablist">
          {ADMIN_TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`adm-tab-btn ${active ? 'is-active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                {active && (
                  <motion.span
                    layoutId="admTabPill"
                    className="adm-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <span className="adm-tab-content">
                  <i className={`fa-solid ${t.icon}`} />
                  {t.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <AnimatePresence mode="wait">
          {tab === 'dashboard' && (
            <motion.div
              key="tab-dashboard"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24 }}
              className="adm-projects-stack"
            >
              {missingInquiriesTable && (
                <div className="adm-alert-warn">
                  <i className="fa-solid fa-database" />
                  <div>
                    <strong>جدول الطلبات غير مُفعّل بعد في Supabase</strong>
                    <p>
                      شغّل القسم رقم (6) من ملف <code>supabase/schema.sql</code> داخل
                      Supabase SQL Editor لتفعيل تتبع الطلبات والمشاريع المستلمة تلقائياً.
                    </p>
                  </div>
                </div>
              )}

              {/* Live Pipeline KPIs */}
              <div className="adm-kpi-grid">
                <div className="adm-kpi-card is-dark">
                  <span className="adm-kpi-label">إجمالي الطلبات المسجلة</span>
                  <strong>{dashboardMetrics.total}</strong>
                  <small>من الموقع + الإدخال اليدوي</small>
                </div>
                <div className="adm-kpi-card">
                  <span className="adm-kpi-label">قيد الطلب / جديدة / معاينة</span>
                  <strong>
                    {dashboardMetrics.requestedCount +
                      dashboardMetrics.newCount +
                      dashboardMetrics.reviewingCount}
                  </strong>
                  <small>
                    {dashboardMetrics.requestedCount} قيد الطلب · {dashboardMetrics.newCount} جديد ·{' '}
                    {dashboardMetrics.reviewingCount} تسعير
                  </small>
                </div>
                <div className="adm-kpi-card">
                  <span className="adm-kpi-label">مشاريع قيد التنفيذ</span>
                  <strong style={{ color: 'var(--teal)' }}>{dashboardMetrics.inProgressCount}</strong>
                  <small>جاري تصنيعها حالياً</small>
                </div>
                <div className="adm-kpi-card">
                  <span className="adm-kpi-label">مشاريع مكتملة ومُسلّمة</span>
                  <strong style={{ color: '#2f8a5b' }}>{dashboardMetrics.completedCount}</strong>
                  <small>نسبة الإنجاز {dashboardMetrics.completionRate}%</small>
                </div>
              </div>

              {/* Analytics & Distribution */}
              <div className="adm-analytics-grid">
                <div className="adm-panel-card">
                  <div className="adm-panel-head" style={{ marginBottom: 14 }}>
                    <h4>حالة المشاريع والطلبات</h4>
                    <span>توزيع مباشر حسب المرحلة الحالية لكل طلب</span>
                  </div>
                  <div className="adm-pipeline-bar" aria-hidden="true">
                    {INQUIRY_STATUSES.slice(0, 4).map((st) => {
                      const count = inquiries.filter((i) => i.status === st.id).length;
                      const pct =
                        dashboardMetrics.total > 0
                          ? (count / dashboardMetrics.total) * 100
                          : 0;
                      if (pct === 0) return null;
                      return (
                        <div
                          key={st.id}
                          style={{ width: `${pct}%`, background: st.color }}
                          title={`${st.label}: ${count}`}
                        />
                      );
                    })}
                  </div>
                  <div className="adm-legend-grid">
                    {INQUIRY_STATUSES.slice(0, 4).map((st) => {
                      const count = inquiries.filter((i) => i.status === st.id).length;
                      return (
                        <div key={st.id} className="adm-legend-item">
                          <span className="adm-legend-dot" style={{ background: st.color }} />
                          <span>{st.label}</span>
                          <strong>{count}</strong>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="adm-panel-card">
                  <div className="adm-panel-head" style={{ marginBottom: 14 }}>
                    <h4>الطلبات حسب نوع الماكيت</h4>
                    <span>أكثر التصنيفات طلباً من العملاء</span>
                  </div>
                  {dashboardMetrics.typeCounts.length === 0 ? (
                    <p style={{ fontSize: '0.84rem', color: 'var(--mute)' }}>
                      لا توجد طلبات مسجلة بعد — أضف أول طلب أو انتظر استفساراً من الموقع.
                    </p>
                  ) : (
                    <div className="adm-type-bars">
                      {dashboardMetrics.typeCounts.map(([type, count]) => {
                        const pct = Math.round((count / Math.max(dashboardMetrics.total, 1)) * 100);
                        return (
                          <div key={type} className="adm-type-row">
                            <div className="adm-type-meta">
                              <span>{type}</span>
                              <strong>
                                {count} ({pct}%)
                              </strong>
                            </div>
                            <div className="adm-type-track">
                              <motion.div
                                className="adm-type-fill"
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                                transition={{ duration: 0.45 }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Orders & Received Projects Log */}
              <div className="adm-panel-card">
                <div className="adm-projects-toolbar" style={{ marginBottom: 16 }}>
                  <div>
                    <h4>سجل الطلبات والمشاريع المستلمة</h4>
                    <span>سجّل الطلبات الهاتفية أو تتبّع طلبات الموقع لحظياً</span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={loadInquiries}
                      disabled={inquiriesLoading}
                    >
                      <i className={`fa-solid fa-arrows-rotate ${inquiriesLoading ? 'fa-spin' : ''}`} />{' '}
                      تحديث
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setShowNewInquiryForm((prev) => !prev)}
                    >
                      <i className={`fa-solid ${showNewInquiryForm ? 'fa-xmark' : 'fa-plus'}`} />{' '}
                      {showNewInquiryForm ? 'إغلاق النموذج' : 'تسجيل طلب / مشروع'}
                    </button>
                  </div>
                </div>

                <AnimatePresence>
                  {showNewInquiryForm && (
                    <motion.form
                      onSubmit={handleCreateInquiry}
                      className="adm-sub-box"
                      style={{ marginBottom: 18 }}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      <div className="adm-form-grid">
                        <div className="form-group">
                          <label>اسم العميل / الشركة</label>
                          <input
                            className="form-control"
                            required
                            placeholder="مثال: شركة المدار العقارية"
                            value={newInq.client_name}
                            onChange={(e) =>
                              setNewInq((p) => ({ ...p, client_name: e.target.value }))
                            }
                          />
                        </div>
                        <div className="form-group">
                          <label>رقم الهاتف / واتساب</label>
                          <input
                            className="form-control"
                            dir="ltr"
                            placeholder="01000000000"
                            value={newInq.phone}
                            onChange={(e) => setNewInq((p) => ({ ...p, phone: e.target.value }))}
                          />
                        </div>
                        <div className="form-group">
                          <label>نوع الماكيت</label>
                          <select
                            className="form-control"
                            value={newInq.project_type}
                            onChange={(e) =>
                              setNewInq((p) => ({ ...p, project_type: e.target.value }))
                            }
                          >
                            <option value="كمبوند سكني">كمبوند سكني</option>
                            <option value="برج إداري / مول">برج إداري / مول</option>
                            <option value="فيلا / وحدة سكنية">فيلا / وحدة سكنية</option>
                            <option value="مخطط عام / مشروع خاص">مخطط عام / مشروع خاص</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label>مقياس الرسم</label>
                          <input
                            className="form-control"
                            value={newInq.scale}
                            onChange={(e) => setNewInq((p) => ({ ...p, scale: e.target.value }))}
                          />
                        </div>
                        <div className="form-group">
                          <label>الحالة</label>
                          <select
                            className="form-control"
                            value={newInq.status}
                            onChange={(e) => setNewInq((p) => ({ ...p, status: e.target.value }))}
                          >
                            {INQUIRY_STATUSES.map((st) => (
                              <option key={st.id} value={st.id}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="form-group">
                          <label>مصدر الطلب</label>
                          <select
                            className="form-control"
                            value={newInq.source}
                            onChange={(e) => setNewInq((p) => ({ ...p, source: e.target.value }))}
                          >
                            <option value="whatsapp">واتساب مباشر</option>
                            <option value="phone">اتصال هاتفي</option>
                            <option value="exhibition">معرض عقاري</option>
                            <option value="website">نموذج الموقع</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label>القيمة التقديرية (اختياري)</label>
                          <input
                            className="form-control"
                            placeholder="مثال: 45,000 ج.م"
                            value={newInq.estimated_value}
                            onChange={(e) =>
                              setNewInq((p) => ({ ...p, estimated_value: e.target.value }))
                            }
                          />
                        </div>
                        <div className="form-group">
                          <label>موعد التسليم المستهدف (اختياري)</label>
                          <input
                            className="form-control"
                            placeholder="مثال: 25 ديسمبر"
                            value={newInq.delivery_date}
                            onChange={(e) =>
                              setNewInq((p) => ({ ...p, delivery_date: e.target.value }))
                            }
                          />
                        </div>
                      </div>
                      <div className="form-group">
                        <label>ملاحظات</label>
                        <textarea
                          className="form-control"
                          rows="2"
                          value={newInq.notes}
                          onChange={(e) => setNewInq((p) => ({ ...p, notes: e.target.value }))}
                        />
                      </div>
                      <button type="submit" className="btn btn-primary">
                        <i className="fa-solid fa-check" /> حفظ الطلب في السجل
                      </button>
                    </motion.form>
                  )}
                </AnimatePresence>

                <div className="adm-filter-row">
                  <button
                    type="button"
                    className={`filter-btn ${statusFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setStatusFilter('all')}
                  >
                    الكل ({inquiries.length})
                  </button>
                  <button
                    type="button"
                    className={`filter-btn ${statusFilter === 'requested' ? 'active' : ''}`}
                    onClick={() => setStatusFilter('requested')}
                  >
                    قيد الطلب ({dashboardMetrics.requestedCount})
                  </button>
                  {INQUIRY_STATUSES.slice(0, 4).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      className={`filter-btn ${statusFilter === st.id ? 'active' : ''}`}
                      onClick={() => setStatusFilter(st.id)}
                    >
                      {st.label} (
                      {st.id === 'new'
                        ? dashboardMetrics.newCount
                        : inquiries.filter((i) => i.status === st.id).length}
                      )
                    </button>
                  ))}
                </div>

                {filteredInquiries.length === 0 ? (
                  <div className="adm-empty-state">
                    <i className="fa-regular fa-folder-open" />
                    <p>لا توجد طلبات في هذا التصنيف حالياً.</p>
                  </div>
                ) : (
                  <div className="adm-inq-list">
                    {filteredInquiries.map((inq) => {
                      const stObj = getInquiryDisplayStatus(inq);
                      const isEditing = editingInqId === inq.id && editInqDraft;
                      return (
                        <div key={inq.id} className="adm-inq-row" style={isEditing ? { flexDirection: 'column', alignItems: 'stretch' } : undefined}>
                          {isEditing ? (
                            <form onSubmit={handleSaveEditInquiry} className="adm-sub-box" style={{ width: '100%' }}>
                              <div className="adm-form-grid">
                                <div className="form-group">
                                  <label>اسم العميل / الشركة</label>
                                  <input
                                    className="form-control"
                                    required
                                    value={editInqDraft.client_name}
                                    onChange={(e) =>
                                      setEditInqDraft((p) => ({ ...p, client_name: e.target.value }))
                                    }
                                  />
                                </div>
                                <div className="form-group">
                                  <label>رقم الهاتف / واتساب</label>
                                  <input
                                    className="form-control"
                                    dir="ltr"
                                    value={editInqDraft.phone}
                                    onChange={(e) =>
                                      setEditInqDraft((p) => ({ ...p, phone: e.target.value }))
                                    }
                                  />
                                </div>
                                <div className="form-group">
                                  <label>نوع الماكيت</label>
                                  <select
                                    className="form-control"
                                    value={editInqDraft.project_type}
                                    onChange={(e) =>
                                      setEditInqDraft((p) => ({ ...p, project_type: e.target.value }))
                                    }
                                  >
                                    <option value="كمبوند سكني">كمبوند سكني</option>
                                    <option value="برج إداري / مول">برج إداري / مول</option>
                                    <option value="فيلا / وحدة سكنية">فيلا / وحدة سكنية</option>
                                    <option value="مخطط عام / مشروع خاص">مخطط عام / مشروع خاص</option>
                                  </select>
                                </div>
                                <div className="form-group">
                                  <label>مقياس الرسم</label>
                                  <input
                                    className="form-control"
                                    value={editInqDraft.scale}
                                    onChange={(e) =>
                                      setEditInqDraft((p) => ({ ...p, scale: e.target.value }))
                                    }
                                  />
                                </div>
                                <div className="form-group">
                                  <label>الحالة</label>
                                  <select
                                    className="form-control"
                                    value={editInqDraft.status}
                                    onChange={(e) =>
                                      setEditInqDraft((p) => ({ ...p, status: e.target.value }))
                                    }
                                  >
                                    {INQUIRY_STATUSES.map((st) => (
                                      <option key={st.id} value={st.id}>
                                        {st.id === 'new' && editInqDraft.source === 'website'
                                          ? 'قيد الطلب'
                                          : st.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="form-group">
                                  <label>مصدر الطلب</label>
                                  <select
                                    className="form-control"
                                    value={editInqDraft.source}
                                    onChange={(e) =>
                                      setEditInqDraft((p) => ({ ...p, source: e.target.value }))
                                    }
                                  >
                                    <option value="whatsapp">واتساب مباشر</option>
                                    <option value="phone">اتصال هاتفي</option>
                                    <option value="exhibition">معرض عقاري</option>
                                    <option value="website">نموذج الموقع</option>
                                  </select>
                                </div>
                                <div className="form-group">
                                  <label>القيمة التقديرية</label>
                                  <input
                                    className="form-control"
                                    value={editInqDraft.estimated_value}
                                    onChange={(e) =>
                                      setEditInqDraft((p) => ({ ...p, estimated_value: e.target.value }))
                                    }
                                  />
                                </div>
                                <div className="form-group">
                                  <label>موعد التسليم المستهدف</label>
                                  <input
                                    className="form-control"
                                    value={editInqDraft.delivery_date}
                                    onChange={(e) =>
                                      setEditInqDraft((p) => ({ ...p, delivery_date: e.target.value }))
                                    }
                                  />
                                </div>
                              </div>
                              <div className="form-group">
                                <label>ملاحظات</label>
                                <textarea
                                  className="form-control"
                                  rows="2"
                                  value={editInqDraft.notes}
                                  onChange={(e) =>
                                    setEditInqDraft((p) => ({ ...p, notes: e.target.value }))
                                  }
                                />
                              </div>
                              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                <button type="submit" className="btn btn-primary">
                                  <i className="fa-solid fa-check" /> حفظ التعديلات
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline"
                                  onClick={() => {
                                    setEditingInqId(null);
                                    setEditInqDraft(null);
                                  }}
                                >
                                  إلغاء
                                </button>
                              </div>
                            </form>
                          ) : (
                            <>
                              <div className="adm-inq-main">
                                <div className="adm-inq-top">
                                  <strong>{inq.client_name}</strong>
                                  <span
                                    className="adm-inq-status-dot"
                                    style={{ background: stObj.color }}
                                  >
                                    {stObj.label}
                                  </span>
                                  <span className="adm-inq-source">
                                    {SOURCE_LABELS[inq.source] || inq.source}
                                  </span>
                                </div>
                                <div className="adm-inq-meta">
                                  <span>{inq.project_type}</span>
                                  <span>مقياس {inq.scale}</span>
                                  {inq.phone && <span dir="ltr">{inq.phone}</span>}
                                  {inq.estimated_value && <span>{inq.estimated_value}</span>}
                                  {inq.delivery_date && <span>التسليم: {inq.delivery_date}</span>}
                                </div>
                                {inq.notes && <p className="adm-inq-notes">{inq.notes}</p>}
                              </div>

                              <div className="adm-inq-actions">
                                <select
                                  className="form-control adm-status-select"
                                  value={inq.status}
                                  onChange={(e) => handleInquiryStatusChange(inq.id, e.target.value)}
                                  aria-label="تغيير حالة الطلب"
                                >
                                  {INQUIRY_STATUSES.map((st) => (
                                    <option key={st.id} value={st.id}>
                                      {st.id === 'new' && inq.source === 'website' ? 'قيد الطلب' : st.label}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  className="adm-icon-btn"
                                  aria-label="تعديل الطلب"
                                  title="تعديل بيانات المشروع"
                                  onClick={() => startEditInquiry(inq)}
                                >
                                  <i className="fa-regular fa-pen-to-square" />
                                </button>
                                <button
                                  type="button"
                                  className="adm-icon-btn is-del"
                                  aria-label="حذف الطلب"
                                  onClick={() => handleDeleteInquiry(inq.id)}
                                >
                                  <i className="fa-regular fa-trash-can" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {tab === 'profile' && (
            <motion.div
              key="tab-profile"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24 }}
              className="adm-panel-card"
            >
              <div className="adm-panel-head">
                <h4>الهوية وبيانات التواصل</h4>
                <span>تُعرض هذه البيانات في الهيرو، قسم التواصل، والفوتر.</span>
              </div>
              <div className="adm-form-grid">
                <div className="form-group">
                  <label>اسم الاستوديو</label>
                  <input
                    className="form-control"
                    value={draft.profile.brandName}
                    onChange={(e) => updateProfile('brandName', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>اسم المهندس</label>
                  <input
                    className="form-control"
                    value={draft.profile.engineerName}
                    onChange={(e) => updateProfile('engineerName', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>العنوان الرئيسي (Hero)</label>
                  <input
                    className="form-control"
                    value={draft.profile.heroHeadline}
                    onChange={(e) => updateProfile('heroHeadline', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>سنوات الخبرة</label>
                  <input
                    className="form-control"
                    value={draft.profile.experienceYears}
                    onChange={(e) => updateProfile('experienceYears', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>رقم الهاتف</label>
                  <input
                    className="form-control"
                    dir="ltr"
                    value={draft.profile.phone}
                    onChange={(e) => updateProfile('phone', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>رقم واتساب</label>
                  <input
                    className="form-control"
                    dir="ltr"
                    value={draft.profile.whatsapp}
                    onChange={(e) => updateProfile('whatsapp', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>البريد الإلكتروني</label>
                  <input
                    className="form-control"
                    dir="ltr"
                    value={draft.profile.email}
                    onChange={(e) => updateProfile('email', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>المقر</label>
                  <input
                    className="form-control"
                    value={draft.profile.location}
                    onChange={(e) => updateProfile('location', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>رابط فيسبوك (Facebook)</label>
                  <input
                    className="form-control"
                    dir="ltr"
                    placeholder="https://facebook.com/..."
                    value={draft.profile.facebook || ''}
                    onChange={(e) => updateProfile('facebook', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>رابط إنستغرام (Instagram)</label>
                  <input
                    className="form-control"
                    dir="ltr"
                    placeholder="https://instagram.com/..."
                    value={draft.profile.instagram || ''}
                    onChange={(e) => updateProfile('instagram', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>رابط لينكدإن (LinkedIn)</label>
                  <input
                    className="form-control"
                    dir="ltr"
                    placeholder="https://linkedin.com/in/..."
                    value={draft.profile.linkedin || ''}
                    onChange={(e) => updateProfile('linkedin', e.target.value)}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>الوصف الفرعي (Hero)</label>
                <textarea
                  className="form-control"
                  rows="3"
                  value={draft.profile.heroSubheadline}
                  onChange={(e) => updateProfile('heroSubheadline', e.target.value)}
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>نبذة عن الشركة</label>
                <textarea
                  className="form-control"
                  rows="3"
                  value={draft.profile.aboutText}
                  onChange={(e) => updateProfile('aboutText', e.target.value)}
                />
              </div>
              {renderInlineSaveBar()}
            </motion.div>
          )}

          {tab === 'analytics' && (
            <motion.div
              key="tab-analytics"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24 }}
              className="adm-projects-stack"
            >
              {missingEventsTable && (
                <div className="adm-alert-warn">
                  <i className="fa-solid fa-triangle-exclamation" />
                  <div>
                    <strong>جدول سجل الزوار غير مُنشأ بعد في Supabase</strong>
                    <p>
                      شغّل ملف <code>supabase/migrations/005_site_analytics.sql</code> في Supabase
                      SQL Editor لتفعيل تتبع الزوار والتفاعلات ومشاهدات المشاريع.
                    </p>
                  </div>
                </div>
              )}

              <div className="adm-projects-toolbar" style={{ marginBottom: 4 }}>
                <div>
                  <h4 style={{ margin: 0, fontFamily: 'var(--fh)' }}>إحصائيات الزوار والتفاعلات</h4>
                  <span style={{ fontSize: '0.82rem', color: 'var(--mute)' }}>
                    متابعة الزوار الفعليين، تكرار المشاريع، وتصفير السجلات
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={loadAnalytics}
                    disabled={eventsLoading}
                  >
                    <i className={`fa-solid fa-arrows-rotate ${eventsLoading ? 'fa-spin' : ''}`} />{' '}
                    تحديث
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ color: '#a52828', borderColor: 'rgba(165, 40, 40, 0.28)' }}
                    onClick={() => {
                      setResetScope('all');
                      setShowResetAnalyticsModal(true);
                    }}
                    disabled={events.length === 0}
                  >
                    <i className="fa-solid fa-rotate-left" /> Reset البيانات
                  </button>
                </div>
              </div>

              <div className="adm-stats-grid">
                <div className="adm-kpi-card">
                  <span className="adm-kpi-label">الزوار الفعليون (Unique)</span>
                  <strong>{analyticsSummary.uniqueVisitors}</strong>
                  <small>
                    {analyticsSummary.pageViews} زيارة · {analyticsSummary.returningVisitors} عائد مهتم
                  </small>
                </div>
                <div className="adm-kpi-card">
                  <span className="adm-kpi-label">تفاعل واتساب</span>
                  <strong style={{ color: 'var(--teal)' }}>
                    {analyticsSummary.whatsappClicks}
                  </strong>
                  <small>ضغطة على روابط وأزرار واتساب</small>
                </div>
                <div className="adm-kpi-card">
                  <span className="adm-kpi-label">أخذ رقم الهاتف / البريد</span>
                  <strong>
                    {analyticsSummary.phoneClicks + analyticsSummary.emailClicks}
                  </strong>
                  <small>
                    {analyticsSummary.phoneClicks} هاتف · {analyticsSummary.emailClicks} بريد
                  </small>
                </div>
                <div className="adm-kpi-card">
                  <span className="adm-kpi-label">مشاهدات المشاريع والطلبات</span>
                  <strong style={{ color: '#2f8a5b' }}>
                    {analyticsSummary.totalProjViews}
                  </strong>
                  <small>{analyticsSummary.inquirySubmits} طلب تسعير مُرسل</small>
                </div>
              </div>

              <div className="adm-analytics-grid">
                {/* Daily Visits Table */}
                <div className="adm-panel-card">
                  <div className="adm-projects-toolbar" style={{ marginBottom: 14 }}>
                    <div>
                      <h4>الزوار والتفاعلات حسب الأيام</h4>
                      <span>عدد الزوار وتفاعلاتهم موزعة يومياً</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={loadAnalytics}
                      disabled={eventsLoading}
                    >
                      <i className={`fa-solid fa-arrows-rotate ${eventsLoading ? 'fa-spin' : ''}`} />{' '}
                      تحديث
                    </button>
                  </div>
                  {analyticsSummary.dailyRows.length === 0 ? (
                    <p style={{ fontSize: '0.84rem', color: 'var(--mute)' }}>
                      لا توجد زيارات مسجلة حتى الآن.
                    </p>
                  ) : (
                    <div className="adm-table-scroll adm-analytics-scroll">
                      <table className="adm-log-table">
                        <thead>
                          <tr>
                            <th>التاريخ</th>
                            <th>زوار</th>
                            <th>صفحات</th>
                            <th>مشاريع</th>
                            <th>واتساب</th>
                            <th>هاتف</th>
                          </tr>
                        </thead>
                        <tbody>
                          {analyticsSummary.dailyRows.map((row) => (
                            <tr key={row.day}>
                              <td data-label="التاريخ" dir="ltr">{row.day}</td>
                              <td data-label="زوار"><strong>{row.uniqueVisitors}</strong></td>
                              <td data-label="صفحات">{row.pageViews}</td>
                              <td data-label="مشاريع">{row.projectViews}</td>
                              <td data-label="واتساب">{row.whatsapp}</td>
                              <td data-label="هاتف">{row.phone}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Project Views % */}
                <div className="adm-panel-card">
                  <div className="adm-panel-head" style={{ marginBottom: 14 }}>
                    <h4>نسبة مشاهدات كل مشروع (عملاء فعليون)</h4>
                    <span>
                      {analyticsSummary.totalUniqueProjectViewers} عميل · {analyticsSummary.totalProjViews}{' '}
                      مشاهدة (بفاصل 5 دقائق)
                    </span>
                  </div>
                  <div className="adm-type-bars adm-analytics-scroll">
                    {analyticsSummary.projectStats.map((ps) => (
                      <div key={ps.id} className="adm-type-row">
                        <div className="adm-type-meta">
                          <span>{ps.title}</span>
                          <strong>
                            {ps.uniqueCount} عميل ({ps.pct}%) · {ps.totalViews} زيارة
                            {ps.repeatCount > 0 && (
                              <span className="adm-proj-repeat-pill">
                                · {ps.repeatCount} تكرار
                              </span>
                            )}
                          </strong>
                        </div>
                        <div className="adm-type-track">
                          <div className="adm-type-fill" style={{ width: `${ps.pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Repeat Visitors & Interest Frequency Table */}
              <div className="adm-panel-card">
                <div className="adm-panel-head" style={{ marginBottom: 14 }}>
                  <h4>تكرار زيارات العملاء والعودة (بفاصل 5 دقائق)</h4>
                  <span>يوضح عدد مرات رجوع كل عميل للموقع أو المشاريع وتفاعلاته</span>
                </div>
                {analyticsSummary.visitorRows.length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--mute)' }}>
                    لا توجد بيانات زوار بعد.
                  </p>
                ) : (
                  <div className="adm-table-scroll adm-analytics-scroll">
                    <table className="adm-log-table">
                      <thead>
                        <tr>
                          <th>معرف العميل</th>
                          <th>مرات الزيارة</th>
                          <th>مشاريع مختلفة</th>
                          <th>مشاهدات مشاريع</th>
                          <th>واتساب</th>
                          <th>هاتف</th>
                          <th>آخر ظهور</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analyticsSummary.visitorRows.slice(0, 50).map((vr) => (
                          <tr
                            key={vr.visitorId}
                            className="adm-visitor-clickable"
                            onClick={() => setSelectedVisitorId(vr.visitorId)}
                            title="اضغط لعرض المشاريع التي شاهدها هذا العميل"
                          >
                            <td data-label="معرف العميل" dir="ltr">
                              <strong>#{String(vr.visitorId).slice(0, 6)}</strong>
                            </td>
                            <td data-label="مرات الزيارة">
                              <strong>{vr.pageViews}</strong>
                              {vr.isReturning && (
                                <span style={{ color: 'var(--teal)', marginRight: 6, fontSize: '0.76rem' }}>
                                  (عائد)
                                </span>
                              )}
                            </td>
                            <td data-label="مشاريع مختلفة">{vr.uniqueProjects}</td>
                            <td data-label="مشاهدات مشاريع">{vr.projectHits}</td>
                            <td data-label="واتساب">{vr.whatsapp}</td>
                            <td data-label="هاتف">{vr.phone}</td>
                            <td data-label="التفاصيل" dir="ltr">
                              <span className="adm-visitor-more-pill">
                                <i className="fa-regular fa-eye" /> عرض التفاصيل
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Detailed Visitor Interaction Log */}
              <div className="adm-panel-card">
                <div className="adm-projects-toolbar" style={{ marginBottom: 14 }}>
                  <div>
                    <h4>سجل التفاعلات التفصيلي</h4>
                    <span>آخر {events.length} تفاعل مسجل للزوار على الموقع</span>
                  </div>
                  {events.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => {
                        setResetScope('all');
                        setShowResetAnalyticsModal(true);
                      }}
                    >
                      <i className="fa-regular fa-trash-can" /> مسح / Reset
                    </button>
                  )}
                </div>
                {events.length === 0 ? (
                  <div className="adm-empty-state">
                    <i className="fa-regular fa-chart-bar" />
                    <p>سيظهر هنا سجل كل زيارة أو ضغطة على الواتساب أو الهاتف أو مشروع.</p>
                  </div>
                ) : (
                  <div className="adm-table-scroll adm-log-scroll-body">
                    <table className="adm-log-table">
                      <thead>
                        <tr>
                          <th>التاريخ والوقت</th>
                          <th>الزائر</th>
                          <th>نوع التفاعل</th>
                          <th>التفاصيل / المشروع</th>
                        </tr>
                      </thead>
                      <tbody>
                        {events.slice(0, 100).map((ev) => {
                          const badge = EVENT_TYPE_LABELS[ev.event_type] || {
                            label: ev.event_type,
                            color: '#7a7366',
                          };
                          const dt = ev.created_at
                            ? new Date(ev.created_at).toLocaleString('ar-EG', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })
                            : '';
                          return (
                            <tr key={ev.id}>
                              <td data-label="التاريخ والوقت" dir="ltr">{dt}</td>
                              <td data-label="الزائر" dir="ltr">#{String(ev.visitor_id || '').slice(0, 6)}</td>
                              <td data-label="نوع التفاعل">
                                <span
                                  className="adm-inq-status-dot"
                                  style={{ background: badge.color }}
                                >
                                  {badge.label}
                                </span>
                              </td>
                              <td data-label="التفاصيل">{ev.target_label || ev.target_id || '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {tab === 'projects' && (
            <motion.div
              key="tab-projects"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24 }}
              className="adm-projects-stack"
            >
              <div className="adm-projects-toolbar">
                <div>
                  <h4>معرض المشاريع ({draft.projects.length})</h4>
                  <span>اضغط على أي مشروع لتعديل بياناته أو رفع صور جديدة له.</span>
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  className="btn btn-primary"
                  onClick={addProject}
                >
                  <i className="fa-solid fa-plus" /> إضافة مشروع جديد
                </motion.button>
              </div>

              {draft.projects.map((proj, idx) => {
                const isExpanded = expandedProjId === proj.id;
                const clientMode = clientModeByProj[idx] || 'existing';
                const filteredClients = draft.clients.filter((c) => {
                  const q = clientSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    (c.name || '').toLowerCase().includes(q) ||
                    (c.tag || '').toLowerCase().includes(q)
                  );
                });
                return (
                  <div
                    key={proj.id}
                    className={`adm-proj-card ${isExpanded ? 'is-expanded' : ''}`}
                  >
                    <div
                      className="adm-proj-summary"
                      onClick={() => setExpandedProjId(isExpanded ? null : proj.id)}
                    >
                      <img
                        src={validateHttpsImageUrl(proj.coverImage).valid ? proj.coverImage : ''}
                        alt={proj.title}
                        className="adm-proj-thumb"
                      />
                      <div className="adm-proj-summary-info">
                        <h5>{proj.title}</h5>
                        <div className="adm-proj-badges">
                          <span>{proj.category}</span>
                          <span>مقياس {proj.scale}</span>
                          <span>{proj.duration}</span>
                          <span>{(proj.gallery || []).length} صور</span>
                        </div>
                      </div>
                      <div className="adm-proj-summary-actions" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="adm-icon-btn is-del"
                          aria-label="حذف المشروع"
                          onClick={() => deleteProject(idx)}
                        >
                          <i className="fa-regular fa-trash-can" />
                        </button>
                        <button
                          type="button"
                          className="adm-icon-btn"
                          aria-label={isExpanded ? 'إغلاق' : 'تعديل'}
                          onClick={() => setExpandedProjId(isExpanded ? null : proj.id)}
                        >
                          <i className={`fa-solid ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'}`} />
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="adm-proj-editor">
                        <div className="adm-form-grid">
                          <div className="form-group">
                            <label>اسم المشروع</label>
                            <input
                              className="form-control"
                              value={proj.title}
                              onChange={(e) => updateProject(idx, 'title', e.target.value)}
                            />
                          </div>
                          <div className="form-group">
                            <label>التصنيف</label>
                            <select
                              className="form-control"
                              value={proj.category}
                              onChange={(e) => updateProject(idx, 'category', e.target.value)}
                            >
                              <option value="كمبوندات">كمبوندات</option>
                              <option value="أبراج ومولات">أبراج ومولات</option>
                              <option value="فلل ووحدات">فلل ووحدات</option>
                            </select>
                          </div>

                          {/* Linked Client Selector: Existing Searchable Dropdown OR New Client */}
                          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                            <div className="adm-client-link-head">
                              <label style={{ marginBottom: 0 }}>العميل / المطور</label>
                              <div className="adm-client-mode-pills">
                                <button
                                  type="button"
                                  className={`filter-btn ${clientMode === 'existing' ? 'active' : ''}`}
                                  onClick={() =>
                                    setClientModeByProj((p) => ({ ...p, [idx]: 'existing' }))
                                  }
                                >
                                  عميل سابق
                                </button>
                                <button
                                  type="button"
                                  className={`filter-btn ${clientMode === 'new' ? 'active' : ''}`}
                                  onClick={() => {
                                    setClientPickerIdx(null);
                                    setClientModeByProj((p) => ({ ...p, [idx]: 'new' }));
                                  }}
                                >
                                  + عميل جديد
                                </button>
                              </div>
                            </div>

                            {clientMode === 'existing' ? (
                              <div className="adm-client-picker">
                                <button
                                  type="button"
                                  className="form-control adm-picker-trigger"
                                  onClick={() => {
                                    setClientSearch('');
                                    setClientPickerIdx(clientPickerIdx === idx ? null : idx);
                                  }}
                                >
                                  <span>{proj.client || 'اختر عميلاً من القائمة...'}</span>
                                  <i
                                    className={`fa-solid ${
                                      clientPickerIdx === idx ? 'fa-chevron-up' : 'fa-chevron-down'
                                    }`}
                                  />
                                </button>

                                {clientPickerIdx === idx && (
                                  <div className="adm-picker-menu">
                                    <div className="adm-picker-search">
                                      <i className="fa-solid fa-magnifying-glass" />
                                      <input
                                        type="text"
                                        autoFocus
                                        placeholder="ابحث بالاسم أو المنطقة..."
                                        value={clientSearch}
                                        onChange={(e) => setClientSearch(e.target.value)}
                                      />
                                    </div>
                                    <div className="adm-picker-list">
                                      {filteredClients.length === 0 ? (
                                        <div className="adm-picker-empty">
                                          لا يوجد عميل مطابق — اختر «+ عميل جديد» لإضافته
                                        </div>
                                      ) : (
                                        filteredClients.map((cl, cIdx) => (
                                          <button
                                            key={`${cl.name}-${cIdx}`}
                                            type="button"
                                            className={`adm-picker-item ${
                                              proj.client === cl.name ? 'is-selected' : ''
                                            }`}
                                            onClick={() => {
                                              updateProject(idx, 'client', cl.name);
                                              setClientPickerIdx(null);
                                            }}
                                          >
                                            <strong>{cl.name}</strong>
                                            <span>
                                              {cl.tag}
                                              {cl.phone ? ` · ${cl.phone}` : ''}
                                            </span>
                                          </button>
                                        ))
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="adm-sub-box" style={{ marginTop: 8 }}>
                                <div className="adm-client-row">
                                  <input
                                    className="form-control"
                                    placeholder="اسم العميل / الشركة الجديدة"
                                    value={newProjClientDraft.name}
                                    onChange={(e) =>
                                      setNewProjClientDraft((p) => ({ ...p, name: e.target.value }))
                                    }
                                  />
                                  <input
                                    className="form-control"
                                    placeholder="العنوان / المنطقة"
                                    value={newProjClientDraft.tag}
                                    onChange={(e) =>
                                      setNewProjClientDraft((p) => ({ ...p, tag: e.target.value }))
                                    }
                                  />
                                  <input
                                    className="form-control"
                                    dir="ltr"
                                    placeholder="رقم التليفون"
                                    value={newProjClientDraft.phone}
                                    onChange={(e) =>
                                      setNewProjClientDraft((p) => ({ ...p, phone: e.target.value }))
                                    }
                                  />
                                  <button
                                    type="button"
                                    className="btn btn-primary"
                                    onClick={() => handleAttachNewClientToProject(idx)}
                                  >
                                    إضافة وربط
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="form-group">
                            <label>مقياس الرسم</label>
                            <input
                              className="form-control"
                              value={proj.scale}
                              onChange={(e) => updateProject(idx, 'scale', e.target.value)}
                            />
                          </div>
                          <div className="form-group">
                            <label>مدة التنفيذ</label>
                            <input
                              className="form-control"
                              value={proj.duration}
                              onChange={(e) => updateProject(idx, 'duration', e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="form-group">
                          <label>صورة الغلاف (رابط HTTPS أو رفع JPEG / PNG / WebP حتى 5MB)</label>
                          <div className="adm-upload-row">
                            <input
                              className="form-control"
                              dir="ltr"
                              value={proj.coverImage}
                              onChange={(e) => updateProject(idx, 'coverImage', e.target.value)}
                              onBlur={(e) => {
                                if (!e.target.value.trim()) return;
                                const check = validateHttpsImageUrl(e.target.value);
                                if (!check.valid) {
                                  showNotice(check.error, 'err');
                                }
                              }}
                            />
                            <input
                              id={`cover-upload-${proj.id}`}
                              type="file"
                              accept={ALLOWED_IMAGE_ACCEPT}
                              hidden
                              onChange={(e) => {
                                const selectedFile = e.target.files?.[0];
                                e.target.value = '';
                                if (selectedFile) handleCoverUpload(idx, selectedFile);
                              }}
                            />
                            <button
                              type="button"
                              className="btn adm-upload-btn"
                              onClick={() =>
                                document.getElementById(`cover-upload-${proj.id}`)?.click()
                              }
                            >
                              <i className="fa-solid fa-cloud-arrow-up" />
                              {uploadingKey === `cover-${idx}` ? 'جاري الرفع...' : 'رفع غلاف'}
                            </button>
                          </div>
                        </div>

                        <div className="form-group">
                          <label>معرض صور المشروع ({(proj.gallery || []).length})</label>
                          <div className="adm-gallery-strip">
                            {(proj.gallery || []).map((imgUrl, imgIdx) => (
                              <div key={`${imgUrl}-${imgIdx}`} className="adm-gallery-item">
                                <img
                                  src={validateHttpsImageUrl(imgUrl).valid ? imgUrl : ''}
                                  alt=""
                                />
                                <button
                                  type="button"
                                  aria-label="حذف الصورة"
                                  onClick={() => removeGalleryImage(idx, imgIdx)}
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                            <input
                              id={`gallery-upload-${proj.id}`}
                              type="file"
                              accept={ALLOWED_IMAGE_ACCEPT}
                              multiple
                              hidden
                              onChange={(e) => {
                                const selectedFiles = Array.from(e.target.files || []);
                                e.target.value = '';
                                if (selectedFiles.length) handleGalleryUpload(idx, selectedFiles);
                              }}
                            />
                            <button
                              type="button"
                              className="adm-gallery-add"
                              onClick={() =>
                                document.getElementById(`gallery-upload-${proj.id}`)?.click()
                              }
                            >
                              <i
                                className={`fa-solid ${
                                  uploadingKey === `gallery-${idx}` ? 'fa-spinner fa-spin' : 'fa-plus'
                                }`}
                              />
                              <span>
                                {uploadingKey === `gallery-${idx}` ? 'رفع...' : 'إضافة صور'}
                              </span>
                            </button>
                          </div>
                        </div>

                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label>وصف المشروع</label>
                          <textarea
                            className="form-control"
                            rows="2"
                            value={proj.description}
                            onChange={(e) => updateProject(idx, 'description', e.target.value)}
                          />
                        </div>
                        {renderInlineSaveBar()}
                      </div>
                    )}
                  </div>
                );
              })}
            </motion.div>
          )}

          {tab === 'services' && (
            <motion.div
              key="tab-services"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24 }}
              className="adm-panel-card"
            >
              <div className="adm-projects-toolbar" style={{ marginBottom: 16 }}>
                <div>
                  <h4>التخصصات والخدمات ({draft.services.length})</h4>
                  <span>إضافة أو حذف أو تعديل الخدمات المعروضة في الصفحة الرئيسية.</span>
                </div>
                <button type="button" className="btn btn-primary" onClick={addService}>
                  <i className="fa-solid fa-plus" /> إضافة خدمة
                </button>
              </div>
              <div className="adm-form-grid">
                {draft.services.map((srv, idx) => (
                  <div key={idx} className="adm-sub-box">
                    <div className="adm-sub-box-head">
                      <span className="adm-sub-num">{String(idx + 1).padStart(2, '0')}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <select
                          className="form-control"
                          style={{ width: 'auto', padding: '4px 10px', fontSize: '0.8rem' }}
                          value={srv.icon || 'fa-compass-drafting'}
                          onChange={(e) => updateService(idx, 'icon', e.target.value)}
                          aria-label="أيقونة الخدمة"
                        >
                          <option value="fa-city">مدينة / كمبوند</option>
                          <option value="fa-building">برج / مول</option>
                          <option value="fa-house-chimney">فيلا / سكن</option>
                          <option value="fa-lightbulb">إضاءة ذكية</option>
                          <option value="fa-compass-drafting">تصميم هندسي</option>
                          <option value="fa-cubes">مجسمات 3D</option>
                          <option value="fa-layer-group">مخطط عام</option>
                        </select>
                        <button
                          type="button"
                          className="adm-icon-btn is-del"
                          aria-label="حذف الخدمة"
                          onClick={() => deleteService(idx)}
                        >
                          <i className="fa-regular fa-trash-can" />
                        </button>
                      </div>
                    </div>
                    <div className="form-group">
                      <label>عنوان الخدمة</label>
                      <input
                        className="form-control"
                        value={srv.title}
                        onChange={(e) => updateService(idx, 'title', e.target.value)}
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label>الوصف</label>
                      <textarea
                        className="form-control"
                        rows="2"
                        value={srv.desc}
                        onChange={(e) => updateService(idx, 'desc', e.target.value)}
                      />
                    </div>
                  </div>
                ))}
              </div>
              {renderInlineSaveBar()}
            </motion.div>
          )}

          {tab === 'clients' && (
            <motion.div
              key="tab-clients"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24 }}
              className="adm-projects-stack"
            >
              <div className="adm-panel-card">
                <div className="adm-projects-toolbar" style={{ marginBottom: 16 }}>
                  <div>
                    <h4>المطورون العقاريون والشركاء ({draft.clients.length})</h4>
                    <span>تظهر أسماء الشركاء في الشريط المتحرك.</span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {isAddingClient && (
                      <button
                        type="button"
                        className="btn adm-save-btn is-dirty"
                        onClick={handleSaveNewClient}
                        disabled={saving}
                      >
                        <i className={`fa-solid ${saving ? 'fa-spinner fa-spin' : 'fa-check'}`} />{' '}
                        {saving ? 'جاري الحفظ...' : 'حفظ الشريك'}
                      </button>
                    )}
                    <button type="button" className="btn btn-primary" onClick={addClient}>
                      <i className="fa-solid fa-plus" /> إضافة شريك
                    </button>
                  </div>
                </div>
                <div className="adm-clients-scroll">
                  {draft.clients.map((cl, idx) => {
                    const isNewHighlight = isAddingClient && idx === 0;
                    return (
                      <div
                        key={idx}
                        className={`adm-client-row ${isNewHighlight ? 'is-new-required' : ''}`}
                      >
                        <input
                          className={`form-control ${
                            isNewHighlight && !cl.name?.trim() ? 'adm-input-required' : ''
                          }`}
                          autoFocus={isNewHighlight}
                          placeholder={
                            isNewHighlight
                              ? 'اسم المطور أو الشركة (مطلوب) *'
                              : 'اسم المطور أو الشركة'
                          }
                          value={cl.name}
                          onChange={(e) => updateClient(idx, 'name', e.target.value)}
                        />
                        <input
                          className="form-control"
                          placeholder="العنوان / المنطقة"
                          value={cl.tag}
                          onChange={(e) => updateClient(idx, 'tag', e.target.value)}
                        />
                        <input
                          className="form-control"
                          dir="ltr"
                          placeholder="رقم التليفون"
                          value={cl.phone || ''}
                          onChange={(e) => updateClient(idx, 'phone', e.target.value)}
                        />
                        <button
                          type="button"
                          className="adm-icon-btn is-del"
                          aria-label="حذف الشريك"
                          onClick={() => deleteClient(idx)}
                        >
                          <i className="fa-regular fa-trash-can" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="adm-panel-card">
                <div className="adm-panel-head">
                  <h4>آراء العملاء والمعارض</h4>
                  <span>تعديل شهادات المطورين المعروضة في الصفحة الرئيسية.</span>
                </div>
                <div style={{ display: 'grid', gap: 14 }}>
                  {draft.testimonials.map((t, idx) => (
                    <div key={idx} className="adm-sub-box">
                      <div className="adm-form-grid">
                        <div className="form-group">
                          <label>اسم العميل</label>
                          <input
                            className="form-control"
                            value={t.author}
                            onChange={(e) => updateTestimonial(idx, 'author', e.target.value)}
                          />
                        </div>
                        <div className="form-group">
                          <label>المسمى / الشركة</label>
                          <input
                            className="form-control"
                            value={t.role}
                            onChange={(e) => updateTestimonial(idx, 'role', e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label>نص الشهادة</label>
                        <textarea
                          className="form-control"
                          rows="2"
                          value={t.quote}
                          onChange={(e) => updateTestimonial(idx, 'quote', e.target.value)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                {renderInlineSaveBar()}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Scoped Analytics Reset Modal */}
      {showResetAnalyticsModal && (
        <div
          className="modal-overlay"
          style={{ zIndex: 97 }}
          onClick={() => setShowResetAnalyticsModal(false)}
        >
          <div
            className="modal-box adm-service-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="adm-projects-toolbar" style={{ marginBottom: 14 }}>
              <h4>تصفير بيانات الزيارات (Reset)</h4>
              <button
                type="button"
                className="adm-icon-btn"
                aria-label="إغلاق"
                onClick={() => setShowResetAnalyticsModal(false)}
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <p style={{ fontSize: '0.84rem', color: 'var(--mute)', margin: '0 0 14px' }}>
              اختر نوع البيانات التي تريد مسحها لتبدأ التتبع من جديد (لا يؤثر على المشاريع أو الطلبات):
            </p>
            <div style={{ display: 'grid', gap: 8, marginBottom: 14 }}>
              {[
                { id: 'all', label: 'تصفير الكل (جميع الزيارات والمشاهدات والتفاعلات)' },
                { id: 'project_view', label: 'مشاهدات وتكرارات المشاريع فقط' },
                { id: 'page_view', label: 'زيارات الصفحات فقط' },
                { id: 'contacts', label: 'تفاعلات التواصل فقط (واتساب، هاتف، بريد، طلبات)' },
              ].map((opt) => (
                <label key={opt.id} className={`adm-reset-option ${resetScope === opt.id ? 'is-selected' : ''}`}>
                  <input
                    type="radio"
                    name="resetScope"
                    value={opt.id}
                    checked={resetScope === opt.id}
                    onChange={() => setResetScope(opt.id)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>

            <label
              className="adm-reset-option"
              style={{
                marginBottom: 18,
                borderColor: backupBeforeReset ? 'rgba(42, 111, 104, 0.45)' : undefined,
                background: backupBeforeReset ? 'rgba(42, 111, 104, 0.08)' : undefined,
              }}
            >
              <input
                type="checkbox"
                checked={backupBeforeReset}
                onChange={(e) => setBackupBeforeReset(e.target.checked)}
                style={{ accentColor: 'var(--teal)' }}
              />
              <span>
                تحميل نسخة احتياطية (<strong>تقرير Excel منسّق</strong>) للبيانات المحددة قبل التصفير (
                {getEventsByScope(resetScope).length} سجل)
              </span>
            </label>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  const count = exportAnalyticsBackup(resetScope);
                  showNotice(`تم تنزيل نسخة احتياطية (${count} سجل) ✓`);
                }}
              >
                <i className="fa-solid fa-file-arrow-down" /> تحميل باك اب فقط
              </button>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setShowResetAnalyticsModal(false)}
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ background: '#a52828', borderColor: '#a52828' }}
                  disabled={resettingAnalytics}
                  onClick={handleConfirmResetAnalytics}
                >
                  <i className={`fa-solid ${resettingAnalytics ? 'fa-spinner fa-spin' : 'fa-trash-can'}`} />{' '}
                  {resettingAnalytics ? 'جاري التصفير...' : 'تأكيد التصفير'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Visitor Detail Popup Modal */}
      {selectedVisitorId && (() => {
        const visitor = analyticsSummary.visitorRows.find(
          (v) => v.visitorId === selectedVisitorId
        );
        if (!visitor) return null;
        return (
          <div
            className="modal-overlay"
            style={{ zIndex: 96 }}
            onClick={() => setSelectedVisitorId(null)}
          >
            <div
              className="modal-box adm-visitor-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="adm-projects-toolbar" style={{ marginBottom: 14 }}>
                <div>
                  <h4>
                    تفاصيل الزائر{' '}
                    <span dir="ltr" style={{ color: 'var(--accent-d)' }}>
                      #{String(visitor.visitorId).slice(0, 6)}
                    </span>
                  </h4>
                  <span>
                    أول ظهور:{' '}
                    {visitor.firstSeen
                      ? new Date(visitor.firstSeen).toLocaleString('ar-EG', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })
                      : '—'}{' '}
                    · آخر ظهور:{' '}
                    {visitor.lastSeen
                      ? new Date(visitor.lastSeen).toLocaleString('ar-EG', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })
                      : '—'}
                  </span>
                </div>
                <button
                  type="button"
                  className="adm-icon-btn"
                  aria-label="إغلاق"
                  onClick={() => setSelectedVisitorId(null)}
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              </div>

              <div className="adm-visitor-summary-pills">
                <span>زيارات الصفحات: <strong>{visitor.pageViews}</strong></span>
                <span>مشاريع مختلفة: <strong>{visitor.uniqueProjects}</strong></span>
                <span>إجمالي مشاهدات المشاريع: <strong>{visitor.projectHits}</strong></span>
                <span>واتساب: <strong>{visitor.whatsapp}</strong></span>
                <span>هاتف: <strong>{visitor.phone}</strong></span>
              </div>

              <div className="adm-visitor-section">
                <h5>المشاريع التي شاهدها هذا العميل</h5>
                {visitor.projectBreakdown.length === 0 ? (
                  <p className="adm-visitor-empty">لم يفتح هذا الزائر صفحة أي مشروع بعد.</p>
                ) : (
                  <div className="adm-visitor-proj-list">
                    {visitor.projectBreakdown.map((pb) => (
                      <div key={pb.id} className="adm-visitor-proj-item">
                        <div>
                          <strong>{pb.title}</strong>
                          <small>
                            آخر مشاهدة:{' '}
                            {pb.lastViewed
                              ? new Date(pb.lastViewed).toLocaleString('ar-EG', {
                                  dateStyle: 'short',
                                  timeStyle: 'short',
                                })
                              : '—'}
                          </small>
                        </div>
                        <div className="adm-visitor-proj-count">
                          <span className={`adm-repeat-badge ${pb.count > 1 ? 'is-repeat' : ''}`}>
                            {pb.count > 1 ? `تكرر ${pb.count} مرات` : 'مشاهدة واحدة'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="adm-visitor-section" style={{ marginBottom: 0 }}>
                <h5>السجل الزمني للعميل ({visitor.timeline.length})</h5>
                <div className="adm-visitor-timeline">
                  {visitor.timeline.slice(0, 30).map((ev) => {
                    const badge = EVENT_TYPE_LABELS[ev.event_type] || {
                      label: ev.event_type,
                      color: '#7a7366',
                    };
                    return (
                      <div key={ev.id} className="adm-visitor-tl-row">
                        <span
                          className="adm-inq-status-dot"
                          style={{ background: badge.color }}
                        >
                          {badge.label}
                        </span>
                        <span className="adm-visitor-tl-label">
                          {ev.target_label || ev.target_id || '—'}
                        </span>
                        <small dir="ltr">
                          {ev.created_at
                            ? new Date(ev.created_at).toLocaleString('ar-EG', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })
                            : ''}
                        </small>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Add Service Popup Modal */}
      {showServiceModal && (
        <div
          className="modal-overlay"
          style={{ zIndex: 95 }}
          onClick={() => setShowServiceModal(false)}
        >
          <div
            className="modal-box adm-service-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="adm-projects-toolbar" style={{ marginBottom: 14 }}>
              <h4>إضافة تخصص / خدمة جديدة</h4>
              <button
                type="button"
                className="adm-icon-btn"
                aria-label="إغلاق"
                onClick={() => setShowServiceModal(false)}
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <form onSubmit={handleConfirmAddService}>
              <div className="form-group">
                <label>عنوان الخدمة</label>
                <input
                  className="form-control"
                  required
                  autoFocus
                  placeholder="مثال: ماكيتات المستشفيات والجامعات"
                  value={newServiceDraft.title}
                  onChange={(e) =>
                    setNewServiceDraft((p) => ({ ...p, title: e.target.value }))
                  }
                />
              </div>
              <div className="form-group">
                <label>الأيقونة</label>
                <select
                  className="form-control"
                  value={newServiceDraft.icon}
                  onChange={(e) =>
                    setNewServiceDraft((p) => ({ ...p, icon: e.target.value }))
                  }
                >
                  <option value="fa-city">مدينة / كمبوند</option>
                  <option value="fa-building">برج / مول</option>
                  <option value="fa-house-chimney">فيلا / سكن</option>
                  <option value="fa-lightbulb">إضاءة ذكية</option>
                  <option value="fa-compass-drafting">تصميم هندسي</option>
                  <option value="fa-cubes">مجسمات 3D</option>
                  <option value="fa-layer-group">مخطط عام</option>
                </select>
              </div>
              <div className="form-group">
                <label>الوصف</label>
                <textarea
                  className="form-control"
                  rows="3"
                  required
                  placeholder="اكتب وصفاً مختصراً للخدمة..."
                  value={newServiceDraft.desc}
                  onChange={(e) =>
                    setNewServiceDraft((p) => ({ ...p, desc: e.target.value }))
                  }
                />
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setShowServiceModal(false)}
                >
                  إلغاء
                </button>
                <button type="submit" className="btn btn-primary">
                  <i className="fa-solid fa-plus" /> إضافة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mobile-Only Sticky Floating Unsaved Bar (docks smoothly when inline Save appears) */}
      <AnimatePresence>
        {isMobileAdmin && isDirty && !inlineSaveVisible && (
          <motion.div
            className="adm-floating-savebar"
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.95 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="adm-floating-savebar-text">
              <i className="fa-solid fa-circle-dot" />
              <span>غير محفوظ</span>
            </div>
            <div className="adm-floating-savebar-actions">
              <button
                type="button"
                className="btn btn-outline adm-discard-btn"
                onClick={() => {
                  setDraft(structuredClone(appData));
                  setIsAddingClient(false);
                  showNotice('تم التراجع عن التعديلات غير المحفوظة');
                }}
                disabled={saving}
              >
                تراجع
              </button>
              <button
                type="button"
                className="btn adm-save-btn is-dirty"
                onClick={handleSave}
                disabled={saving}
              >
                <i className={`fa-solid ${saving ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'}`} />
                {saving ? 'جاري النشر...' : 'حفظ ونشر'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Animated Toast */}
      <AnimatePresence>
        {notice.text && (
          <motion.div
            className={`adm-toast ${notice.type === 'err' ? 'is-err' : 'is-ok'}`}
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          >
            <i
              className={`fa-solid ${
                notice.type === 'err' ? 'fa-circle-exclamation' : 'fa-circle-check'
              }`}
            />
            <span>{notice.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
