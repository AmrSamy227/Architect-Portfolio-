import { supabase, supabaseAnonKey, supabaseUrl } from '../lib/supabase';
import {
  validateHttpsImageUrl,
  validateMaquetteImageFile,
} from '../lib/mediaValidation';

export const STORAGE_KEY = 'architect_site_data_v1';

export const DEFAULT_SITE_DATA = {
  profile: {
    brandName: 'ArchScale Studio',
    engineerName: 'م. علي سامي',
    roleTitle: 'تصميم وتنفيذ الماكيتات المعمارية والهندسية',
    heroHeadline: 'نحوّل مخططاتك الهندسية إلى مجسمات نابضة بالحياة',
    heroSubheadline:
      'متخصصون في تصنيع الماكيتات المعمارية عالية الدقة للمطورين العقاريين وشركات الاستثمار، مدعومة بأنظمة إضاءة ذكية تبرز أدق تفاصيل مشروعك.',
    aboutTitle: 'عن المهندس والشركة',
    aboutText:
      'بخبرة هندسية متخصصة في تحويل الرسومات ثنائية وثلاثية الأبعاد (CAD & 3D) إلى نماذج مصغرة فائقة الواقعية. نعتمد على أحدث تقنيات القطع بالليزر والطباعة ثلاثية الأبعاد مع تشطيبات يدوية دقيقة وإضاءة تفاعلية تساعد شركات التطوير العقاري على إبهار المستثمرين والعملاء في المعارض ومقرات البيع.',
    experienceYears: '+5',
    completedProjects: '+45',
    clientsCount: '+20',
    logoUrl: '',
    phone: '01000000000',
    whatsapp: '20100000000',
    email: 'contact@archscale.com',
    location: 'القاهرة، مصر',
    facebook: 'https://facebook.com',
    instagram: 'https://instagram.com',
    linkedin: 'https://linkedin.com',
  },
  services: [
    {
      icon: 'fa-city',
      title: 'ماكيتات الكمبوندات والمخططات العامة',
      desc: 'تجسيد كامل للمخططات العمرانية واللاندسكيب والبحيرات الصناعية والطرق بمقاييس رسم دقيقة.',
    },
    {
      icon: 'fa-building',
      title: 'ماكيتات الأبراج الإدارية والتجارية',
      desc: 'إبراز الواجهات الزجاجية والتفاصيل المعمارية للمولات والأبراج مع إضاءة داخلية وخارجية متكاملة.',
    },
    {
      icon: 'fa-house-chimney',
      title: 'ماكيتات الفلل والوحدات السكنية',
      desc: 'نماذج تفصيلية للفلل والقصور توضح التقسيم الداخلي والتشطيبات الخارجية بأعلى جودة.',
    },
    {
      icon: 'fa-lightbulb',
      title: 'أنظمة الإضاءة الذكية والتحكم',
      desc: 'برمجة إضاءة LED تفاعلية للتحكم في إظهار مراحل المشروع والوحدات المتاحة والمباعة.',
    },
  ],
  projects: [
    {
      id: 1700000001,
      title: 'كمبوند رويال جاردنز السكني',
      category: 'كمبوندات',
      client: 'شركة التطوير العقاري المتحدة',
      scale: '1:200',
      duration: '25 يوم',
      description:
        'ماكيت متكامل لكمبوند سكني على مساحة 40 فدان، يشمل الفلل والعمارات السكنية ومنطقة الخدمات واللاندسكيب مع نظام إضاءة ذكي مقسم لمراحل البيع.',
      coverImage:
        'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=900&q=80',
      gallery: [
        'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=900&q=80',
      ],
    },
    {
      id: 1700000002,
      title: 'برج كابيتال بيزنس الإداري',
      category: 'أبراج ومولات',
      client: 'مجموعة الأفق للاستثمار',
      scale: '1:100',
      duration: '18 يوم',
      description:
        'مجسم تفصيلي لبرج إداري وتجاري بارتفاع 22 طابق، تم تنفيذ الواجهات من الأكريليك المعالج بالليزر لإبراز التفاصيل الزجاجية والإضاءة الليلية.',
      coverImage:
        'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=900&q=80',
      gallery: [
        'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=900&q=80',
      ],
    },
    {
      id: 1700000003,
      title: 'فيلا مودرن - الساحل الشمالي',
      category: 'فلل ووحدات',
      client: 'عميل خاص / مكتب استشاري',
      scale: '1:50',
      duration: '12 يوم',
      description:
        'ماكيت فيلا سكنية بسقف قابل للإزالة لاستعراض التصميم الداخلي وتوزيع الغرف وحمام السباحة والحديقة المحيطة.',
      coverImage:
        'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80',
      gallery: [
        'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80',
      ],
    },
    {
      id: 1700000004,
      title: 'مول بلازا التجاري — التجمع الخامس',
      category: 'أبراج ومولات',
      client: 'شركة المدار للتطوير العقاري',
      scale: '1:150',
      duration: '22 يوم',
      description:
        'ماكيت مول تجاري وإداري مفتوح الواجهات مع إضاءة LED داخلية تبرز المحلات والبلازا الخارجية والنوافير المائية.',
      coverImage:
        'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=900&q=80',
      gallery: [
        'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=900&q=80',
      ],
    },
    {
      id: 1700000005,
      title: 'منتجع لاجونا السياحي — العين السخنة',
      category: 'كمبوندات',
      client: 'مجموعة البحر الأحمر للاستثمار',
      scale: '1:250',
      duration: '30 يوم',
      description:
        'مخطط عام متكامل لمنتجع ساحلي يضم شاليهات وبحيرات صناعية من الريزن الشفاف وإضاءة ليلية للممشى السياحي.',
      coverImage:
        'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=900&q=80',
      gallery: [
        'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=900&q=80',
      ],
    },
    {
      id: 1700000006,
      title: 'قصر كلاسيك — الشيخ زايد',
      category: 'فلل ووحدات',
      client: 'مكتب المهندس الاستشاري',
      scale: '1:50',
      duration: '15 يوم',
      description:
        'مجسم تفصيلي لفيلا كلاسيكية بواجهات حجرية محفورة بالليزر وسقف قابل للرفع لعرض التصميم الداخلي.',
      coverImage:
        'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80',
      gallery: [
        'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80',
      ],
    },
  ],
  clients: [
    { name: 'النخيل للتطوير العقاري', tag: 'القاهرة الجديدة' },
    { name: 'مجموعة الأفق للاستثمار', tag: 'العاصمة الإدارية' },
    { name: 'المدار للتنمية العمرانية', tag: 'التجمع الخامس' },
    { name: 'رويال جاردنز العقارية', tag: 'الشيخ زايد' },
    { name: 'كابيتال بيزنس جروب', tag: 'المعادي' },
    { name: 'البحر الأحمر للاستثمار', tag: 'العين السخنة' },
  ],
  testimonials: [
    {
      quote:
        'الماكيت كان نقطة الجذب الرئيسية في جناحنا بمعرض Cityscape. دقة تفاصيل اللاندسكيب ونظام إضاءة مراحل البيع ساعدت فريق المبيعات في إقناع العملاء من النظرة الأولى.',
      author: 'م. طارق المنصور',
      role: 'مدير عام المشاريع — شركة النخيل للتطوير العقاري',
      context: 'معرض Cityscape مصر',
    },
    {
      quote:
        'الالتزام بموعد التسليم قبل افتتاح مقر المبيعات كان حاسماً بالنسبة لنا. التنفيذ جاء مطابقاً للوحات CAD والواجهات الزجاجية طلعت بجودة ممتازة.',
      author: 'أ. سلمى الشريف',
      role: 'مديرة التسويق — مجموعة الأفق للاستثمار',
      context: 'مقر المبيعات · العاصمة الإدارية',
    },
    {
      quote:
        'سقف الفلل القابل للإزالة أعطى المستثمرين تصوراً واضحاً للتقسيم الداخلي بدون الحاجة لشرح طويل، والشحن والتركيب تمّا باحترافية كاملة.',
      author: 'م. كريم عبد الرحمن',
      role: 'المدير التنفيذي — رويال جاردنز العقارية',
      context: 'معرض NextMove العقاري',
    },
  ],
};

export function loadAppData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        ...DEFAULT_SITE_DATA,
        ...parsed,
      };
    }
  } catch {
    // Fallback to default data if localStorage is unavailable or malformed
  }
  return DEFAULT_SITE_DATA;
}

export function saveAppData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function resetAppData() {
  localStorage.removeItem(STORAGE_KEY);
  return DEFAULT_SITE_DATA;
}

function mapRowToProject(row) {
  return {
    id: Number(row.id),
    title: row.title || '',
    category: row.category || 'كمبوندات',
    client: row.client || '',
    scale: row.scale || '1:100',
    duration: row.duration || '15 يوم',
    description: row.description || '',
    coverImage: row.cover_image || '',
    gallery: Array.isArray(row.gallery) ? row.gallery : [],
  };
}

export async function fetchSiteDataFromSupabase() {
  if (!supabase) return null;
  try {
    const [{ data: settingsRow, error: settingsErr }, { data: projectRows, error: projErr }] =
      await Promise.all([
        supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
        supabase
          .from('projects')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('id', { ascending: false }),
      ]);

    if (settingsErr && projErr) return null;

    const merged = {
      profile: settingsRow?.profile
        ? { ...DEFAULT_SITE_DATA.profile, ...settingsRow.profile }
        : DEFAULT_SITE_DATA.profile,
      services:
        Array.isArray(settingsRow?.services) && settingsRow.services.length > 0
          ? settingsRow.services
          : DEFAULT_SITE_DATA.services,
      clients:
        Array.isArray(settingsRow?.clients) && settingsRow.clients.length > 0
          ? settingsRow.clients
          : DEFAULT_SITE_DATA.clients,
      testimonials:
        Array.isArray(settingsRow?.testimonials) && settingsRow.testimonials.length > 0
          ? settingsRow.testimonials
          : DEFAULT_SITE_DATA.testimonials,
      projects:
        Array.isArray(projectRows) && projectRows.length > 0
          ? projectRows.map(mapRowToProject)
          : DEFAULT_SITE_DATA.projects,
    };

    saveAppData(merged);
    return merged;
  } catch {
    return null;
  }
}

function withTimeout(promise, ms = 15000, message = 'انتهت مهلة الاتصال بالخادم، تحقق من الإنترنت وحاول مرة أخرى.') {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

export async function saveAllToSupabase(draft) {
  if (!supabase) throw new Error('Supabase client is not configured');

  if (draft.profile?.logoUrl && draft.profile.logoUrl.trim() !== '') {
    const logoCheck = validateHttpsImageUrl(draft.profile.logoUrl);
    if (!logoCheck.valid) {
      throw new Error(`رابط الشعار: ${logoCheck.error}`);
    }
  }

  for (const p of draft.projects) {
    const coverCheck = validateHttpsImageUrl(p.coverImage);
    if (!coverCheck.valid) {
      throw new Error(`المشروع "${p.title}": ${coverCheck.error}`);
    }
    if (Array.isArray(p.gallery)) {
      for (const gUrl of p.gallery) {
        const gCheck = validateHttpsImageUrl(gUrl);
        if (!gCheck.valid) {
          throw new Error(`معرض المشروع "${p.title}": ${gCheck.error}`);
        }
      }
    }
  }

  // Run site_settings upsert & projects ID lookup in parallel with a strict 15s timeout
  const [{ error: settingsErr }, { data: existingRows, error: fetchErr }] = await withTimeout(
    Promise.all([
      supabase.from('site_settings').upsert(
        {
          id: 1,
          profile: draft.profile,
          services: draft.services,
          clients: draft.clients,
          testimonials: draft.testimonials,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      ),
      supabase.from('projects').select('id'),
    ]),
    15000
  );
  if (settingsErr) throw settingsErr;
  if (fetchErr) throw fetchErr;

  const keepIds = new Set(draft.projects.map((p) => Number(p.id)));
  const deleteIds = (existingRows || [])
    .map((r) => Number(r.id))
    .filter((id) => !keepIds.has(id));

  if (deleteIds.length > 0) {
    const { error: delErr } = await withTimeout(
      supabase.from('projects').delete().in('id', deleteIds),
      15000
    );
    if (delErr) throw delErr;
  }

  if (draft.projects.length > 0) {
    const payload = draft.projects.map((p, idx) => ({
      id: Number(p.id),
      title: p.title,
      category: p.category,
      client: p.client || '',
      scale: p.scale || '1:100',
      duration: p.duration || '15 يوم',
      description: p.description || '',
      cover_image: p.coverImage || '',
      gallery: Array.isArray(p.gallery) && p.gallery.length > 0 ? p.gallery : [p.coverImage].filter(Boolean),
      sort_order: idx + 1,
    }));
    const { error: upsertErr } = await withTimeout(
      supabase.from('projects').upsert(payload, { onConflict: 'id' }),
      15000
    );
    if (upsertErr) throw upsertErr;
  }

  saveAppData(draft);
}

export async function uploadMaquetteImage(file) {
  if (!supabase) throw new Error('Supabase client is not configured');
  const { filePath, contentType } = await validateMaquetteImageFile(file);

  const { error: uploadErr } = await supabase.storage
    .from('maquette-media')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType,
    });

  if (uploadErr) throw uploadErr;

  const { data } = supabase.storage.from('maquette-media').getPublicUrl(filePath);
  return data.publicUrl;
}


export async function submitPublicInquiry({
  clientName,
  projectType,
  scale,
  notes,
  turnstileToken = '',
  honeypot = '',
}) {
  if (!supabaseUrl || !supabaseAnonKey) {
    return {
      ok: false,
      status: 503,
      error: 'service_unavailable',
      message: 'تعذر الاتصال بالخادم، يمكنك التواصل مباشرة عبر واتساب.',
    };
  }

  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/submit-inquiry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
      },
      body: JSON.stringify({
        clientName,
        projectType,
        scale: scale || '1:100',
        notes: notes || '',
        turnstileToken,
        honeypot,
      }),
    });

    const data = await res.json().catch(() => ({}));
    return {
      ok: res.ok && data?.ok === true,
      status: res.status,
      error: data?.error || '',
      retryAfter: data?.retryAfter,
      message:
        data?.message ||
        (res.ok ? 'تم تسجيل طلبك بنجاح.' : 'تعذر إرسال الطلب حالياً، يرجى المحاولة أو التواصل عبر واتساب.'),
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'network_error',
      message: 'تعذر الاتصال بالشبكة، يمكنك المتابعة مباشرة عبر واتساب.',
    };
  }
}

export async function fetchInquiriesFromSupabase() {
  if (!supabase) return { data: [], missingTable: false };
  const { data, error } = await supabase
    .from('inquiries')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) {
    const msg = error.message || '';
    if (msg.includes('relation') || msg.includes('does not exist')) {
      return { data: [], missingTable: true };
    }
    throw error;
  }
  return { data: data || [], missingTable: false };
}

export async function createInquiryInSupabase(payload) {
  if (!supabase) throw new Error('Supabase client is not configured');
  const { data, error } = await supabase
    .from('inquiries')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateInquiryInSupabase(id, patch) {
  if (!supabase) throw new Error('Supabase client is not configured');
  const { data, error } = await supabase
    .from('inquiries')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteInquiryInSupabase(id) {
  if (!supabase) throw new Error('Supabase client is not configured');
  const { error } = await supabase.from('inquiries').delete().eq('id', id);
  if (error) throw error;
}
