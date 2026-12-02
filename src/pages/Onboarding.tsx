import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import { generateUniqueSlug } from '../utils/slugify';
import { PORTUGAL_GEO, getCoordinatesForCity } from '../utils/geoData';
import { optimizeImageBeforeUpload } from '../utils/imageOptimizer';
import { useLocalizedNavigate } from '../hooks/useLocalizedNavigate';
import { 
  ArrowLeft, ArrowRight, Check, Sparkles, 
  Loader2, Map as MapIcon,
  CreditCard, Clock, Users, Tablet
} from 'lucide-react';

const DRAFT_KEY = 'wizard_v1.5_draft';

const COUNTRY_BY_LANG: Record<string, { country: string; district: string; city: string }> = {
  pt: { country: 'Portugal', district: 'Lisboa', city: 'Lisboa' },
  es: { country: 'España', district: 'Madrid', city: 'Madrid' },
  fr: { country: 'France', district: 'Île-de-France', city: 'Paris' },
  de: { country: 'Deutschland', district: 'Berlin', city: 'Berlin' },
  nl: { country: 'Nederland', district: 'Noord-Holland', city: 'Amsterdam' },
  it: { country: 'Italia', district: 'Lombardia', city: 'Milano' },
  en: { country: 'United Kingdom', district: 'Greater London', city: 'London' }
};

const buildDefaultDraft = (langCode: string) => {
  const geo = COUNTRY_BY_LANG[langCode] || COUNTRY_BY_LANG.en;
  return {
    step1: { name: '', category: 'Cabelo & Barbearia', type: '', description: '', languages: [], phone: '', website: '' },
    step2: { country: geo.country, district: geo.district, city: geo.city, postalCode: '', address: '', doorNumber: '' },
    step3: { logoUrl: '', coverUrl: '', gallery: [] },
    step4: { hours: [] },
    step5: { services: [] },
    step6: { staff: [] },
    step7: { plan: 'PRO' },
    step8: { onlinePayments: true }
  };
};

export default function Onboarding() {
  const { t, i18n } = useTranslation();
  const langShort = (i18n.language || 'pt').split('-')[0].toLowerCase();
  const { user, refreshProfile } = useAuth();
  const navigate = useLocalizedNavigate();

  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 9;

  const [draft, setDraft] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Storage
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  useEffect(() => {
    const initialDefault = buildDefaultDraft(langShort);
    if (user) {
      supabase.from('businesses').select('id, setup_completed').eq('owner_id', user.id).maybeSingle().then(({ data }) => {
        if (data?.setup_completed) {
          navigate('/partner/dashboard', { replace: true });
        } else {
          const saved = localStorage.getItem(DRAFT_KEY);
          if (saved) {
            try {
              const parsed = JSON.parse(saved);
              const parsedDraft = parsed.draft || initialDefault;
              if (!parsedDraft.step2?.country) {
                parsedDraft.step2 = { ...initialDefault.step2, ...parsedDraft.step2, country: 'Portugal' };
              }
              setDraft(parsedDraft);
              setCurrentStep(parsed.step || 1);
            } catch {
              setDraft(initialDefault);
            }
          } else {
            setDraft(initialDefault);
          }
          setLoading(false);
        }
      });
    } else {
      const timer = setTimeout(() => {
        if (!user) navigate('/partner/login', { replace: true });
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [user, navigate, langShort]);

  useEffect(() => {
    if (draft) {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ draft, step: currentStep }));
    }
  }, [draft, currentStep]);

  const updateDraft = (stepKey: string, field: string, value: any) => {
    setDraft((prev: any) => ({
      ...prev,
      [stepKey]: {
        ...prev[stepKey],
        [field]: value
      }
    }));
  };

  const handleNext = () => {
    setErrorMsg(null);
    if (currentStep === 1 && !draft.step1.name.trim()) { setErrorMsg(t('onboarding.errNameRequired')); return; }
    if (currentStep === 2 && !draft.step2.address.trim()) { setErrorMsg(t('onboarding.errAddressRequired')); return; }
    
    if (currentStep < totalSteps) {
      setCurrentStep(c => c + 1);
    }
  };

  const handleBack = () => {
    setErrorMsg(null);
    if (currentStep > 1) {
      setCurrentStep(c => c - 1);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'logo' | 'cover') => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    type === 'logo' ? setUploadingLogo(true) : setUploadingCover(true);
    setErrorMsg(null);
    try {
      const optimized = await optimizeImageBeforeUpload(file);
      const filePath = `businesses/${user.id}-${type}-${Date.now()}.webp`;
      const { error: uploadErr } = await supabase.storage.from('avatars').upload(filePath, optimized.blob, { contentType: 'image/webp', upsert: true });
      if (uploadErr) throw uploadErr;
      const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(filePath);
      updateDraft('step3', type === 'logo' ? 'logoUrl' : 'coverUrl', publicUrl);
    } catch (err: any) {
      setErrorMsg(t('onboarding.errImgUpload'));
    } finally {
      type === 'logo' ? setUploadingLogo(false) : setUploadingCover(false);
    }
  };

  const submitAll = async () => {
    if (!user) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const businessSlug = await generateUniqueSlug(draft.step1.name);
      let latitude: number | null = null;
      let longitude: number | null = null;
      const countryName = draft.step2.country || '';
      const fullAddress = `${draft.step2.address}, ${draft.step2.doorNumber || ''} ${draft.step2.postalCode || ''} ${draft.step2.city}${draft.step2.district ? ', ' + draft.step2.district : ''}${countryName ? ', ' + countryName : ''}`;

      // 1. Try Google Maps Geocoder if loaded
      if (window.google?.maps) {
        try {
          const geocoder = new window.google.maps.Geocoder();
          const result = await new Promise<any>((resolve, reject) => {
            geocoder.geocode({ address: fullAddress }, (results, status) => {
              if (status === 'OK' && results?.[0]) resolve(results[0]);
              else reject(new Error('Geocoding failed'));
            });
          });
          latitude = result.geometry.location.lat();
          longitude = result.geometry.location.lng();
        } catch (err) {
          console.warn('Google geocoding in onboarding failed:', err);
        }
      }

      // 2. Try Nominatim (OSM) as fallback
      if (latitude === null || longitude === null) {
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(fullAddress)}`);
          const data = await res.json();
          if (data && data.length > 0) {
            latitude = parseFloat(data[0].lat);
            longitude = parseFloat(data[0].lon);
          }
        } catch (err) {
          console.warn('Nominatim geocoding in onboarding failed:', err);
        }
      }

      // 3. Last fallback: getCoordinatesForCity
      if (latitude === null || longitude === null) {
        const cityCoords = getCoordinatesForCity(draft.step2.district, draft.step2.city);
        latitude = cityCoords.latitude;
        longitude = cityCoords.longitude;
      }

      const businessPayload = {
        owner_id: user.id,
        name: draft.step1.name,
        slug: businessSlug,
        description: draft.step1.description || null,
        category: draft.step1.category || 'Cabelo & Barbearia',
        phone: draft.step1.phone,
        website: draft.step1.website || null,
        country: draft.step2.country || 'Portugal',
        district: draft.step2.district,
        city: draft.step2.city,
        address: draft.step2.address,
        postal_code: draft.step2.postalCode || null,
        door_number: draft.step2.doorNumber || null,
        latitude,
        longitude,
        logo_url: draft.step3.logoUrl || 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=150&h=150&q=70',
        cover_url: draft.step3.coverUrl || 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1200&h=400&q=75',
        status: 'active',
        setup_completed: true,
        is_verified: false,
        subscription_status: 'trialing',
        trial_ends_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
      };

      // 1. Insert Business
      const { data: bData, error: insertError } = await supabase.from('businesses').insert(businessPayload).select('id').single();
      
      if (insertError) {
        throw insertError;
      }
      
      const bId = bData?.id;

      // 2. Insert Services if any
      if (bId && draft.step5.services.length > 0) {
        const srvPayloads = draft.step5.services.map((s: any) => ({
          business_id: bId,
          name: s.name,
          price: parseFloat(s.price) || 0,
          duration_minutes: parseInt(s.duration) || 30,
          is_active: true
        }));
        await supabase.from('services').insert(srvPayloads);
      }

      // 3. Update Profile role
      await supabase.from('profiles').update({ role: 'business' }).eq('id', user.id);
      
      localStorage.removeItem(DRAFT_KEY);
      await refreshProfile();
      navigate('/partner/dashboard', { replace: true });

    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || t('onboarding.errSaveRetry'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !draft) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-50"><Loader2 className="w-8 h-8 animate-spin text-purple-600" /></div>;
  }

  const isPortugal = (draft.step2.country || 'Portugal') === 'Portugal';

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-4 animate-fade-in">
            <h2 className="text-xl font-black text-slate-900 mb-4">{t('onboarding.step1Title')}</h2>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">{t('onboarding.commercialNameLabel')} *</label>
              <input type="text" value={draft.step1.name} onChange={e => updateDraft('step1', 'name', e.target.value)} className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-sm focus:ring-2 focus:ring-purple-500" placeholder={t('onboarding.commercialNamePlaceholder')} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">{t('onboarding.categoryLabel')}</label>
                <select value={draft.step1.category} onChange={e => updateDraft('step1', 'category', e.target.value)} className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-sm">
                  <option value="Cabelo & Barbearia">{t('categories.Cabelo & Barbearia', 'Cabelo & Barbearia')}</option>
                  <option value="Nails & Beauty">{t('categories.Nails & Beauty', 'Nails & Beauty')}</option>
                  <option value="Estética">{t('categories.Estética', 'Estética')}</option>
                  <option value="Bem-Estar">{t('categories.Wellness', 'Bem-Estar')}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">{t('onboarding.phoneLabel')} *</label>
                <input type="text" value={draft.step1.phone} onChange={e => updateDraft('step1', 'phone', e.target.value)} className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-sm" placeholder={t('onboarding.phonePlaceholder')} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">{t('onboarding.descriptionLabel')}</label>
              <textarea value={draft.step1.description} onChange={e => updateDraft('step1', 'description', e.target.value)} rows={3} className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-sm" placeholder={t('onboarding.descriptionPlaceholder')} />
            </div>
          </div>
        );
      case 2:
        return (
          <div className="space-y-4 animate-fade-in">
            <h2 className="text-xl font-black text-slate-900 mb-4">{t('onboarding.step2Title')}</h2>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">{t('onboarding.countryLabel')} *</label>
              <select
                value={draft.step2.country || 'Portugal'}
                onChange={e => {
                  const newCountry = e.target.value;
                  setDraft((prev: any) => ({
                    ...prev,
                    step2: {
                      ...prev.step2,
                      country: newCountry,
                      district: newCountry === 'Portugal' ? 'Lisboa' : '',
                      city: newCountry === 'Portugal' ? 'Lisboa' : ''
                    }
                  }));
                }}
                className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-sm"
              >
                <option value="Portugal">Portugal</option>
                <option value="España">España</option>
                <option value="France">France</option>
                <option value="Deutschland">Deutschland</option>
                <option value="Nederland">Nederland</option>
                <option value="België / Belgique">België / Belgique</option>
                <option value="Italia">Italia</option>
                <option value="United Kingdom">United Kingdom</option>
                <option value="United States">United States</option>
                <option value="Brasil">Brasil</option>
                <option value="Other">{t('onboarding.countryOtherOption')}</option>
              </select>
            </div>
            {isPortugal ? (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">{t('onboarding.districtLabel')} *</label>
                  <select value={draft.step2.district} onChange={e => { updateDraft('step2', 'district', e.target.value); updateDraft('step2', 'city', PORTUGAL_GEO[e.target.value]?.[0] || ''); }} className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-sm">
                    {Object.keys(PORTUGAL_GEO).map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">{t('onboarding.cityLabel')} *</label>
                  <select value={draft.step2.city} onChange={e => updateDraft('step2', 'city', e.target.value)} className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-sm">
                    {(PORTUGAL_GEO[draft.step2.district] || []).map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">{t('onboarding.regionStateLabel')}</label>
                  <input type="text" value={draft.step2.district} onChange={e => updateDraft('step2', 'district', e.target.value)} className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-sm" placeholder={t('onboarding.regionStatePlaceholder')} />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">{t('onboarding.cityLabel')} *</label>
                  <input type="text" value={draft.step2.city} onChange={e => updateDraft('step2', 'city', e.target.value)} className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-sm" placeholder={t('onboarding.cityPlaceholder')} />
                </div>
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">{t('onboarding.streetLabel')} *</label>
              <input type="text" value={draft.step2.address} onChange={e => updateDraft('step2', 'address', e.target.value)} className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-sm" placeholder={t('onboarding.streetPlaceholder')} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">{t('onboarding.doorNumberLabel')} *</label>
                <input type="text" value={draft.step2.doorNumber} onChange={e => updateDraft('step2', 'doorNumber', e.target.value)} className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-sm" placeholder={t('onboarding.doorNumberPlaceholder')} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">{t('onboarding.postalCodeLabel')} *</label>
                <input type="text" value={draft.step2.postalCode} onChange={e => updateDraft('step2', 'postalCode', e.target.value)} className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-sm" placeholder={t('onboarding.postalCodePlaceholder')} />
              </div>
            </div>
            <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 flex items-start gap-2">
              <MapIcon className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              <p className="text-xs text-blue-800">{t('onboarding.mapInfoNote')}</p>
            </div>
          </div>
        );
      case 3:
        return (
          <div className="space-y-4 animate-fade-in">
            <h2 className="text-xl font-black text-slate-900 mb-4">{t('onboarding.step3Title')}</h2>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-center">
              <div><h4 className="text-sm font-bold text-slate-800">{t('onboarding.storeLogoTitle')}</h4><p className="text-xs text-slate-500">{t('onboarding.ratioSquare')}</p></div>
              <label className="bg-slate-900 text-white px-4 py-2 rounded-lg text-xs font-bold cursor-pointer">
                {uploadingLogo ? <Loader2 className="w-4 h-4 animate-spin" /> : t('onboarding.uploadBtn')}
                <input type="file" accept="image/*" className="hidden" onChange={e => handleFileUpload(e, 'logo')} />
              </label>
            </div>
            {draft.step3.logoUrl && <img loading="lazy" src={draft.step3.logoUrl} alt="Logo" className="w-16 h-16 rounded-full object-cover border" />}

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-center mt-4">
              <div><h4 className="text-sm font-bold text-slate-800">{t('onboarding.storeCoverTitle')}</h4><p className="text-xs text-slate-500">{t('onboarding.ratioWide')}</p></div>
              <label className="bg-slate-900 text-white px-4 py-2 rounded-lg text-xs font-bold cursor-pointer">
                {uploadingCover ? <Loader2 className="w-4 h-4 animate-spin" /> : t('onboarding.uploadBtn')}
                <input type="file" accept="image/*" className="hidden" onChange={e => handleFileUpload(e, 'cover')} />
              </label>
            </div>
            {draft.step3.coverUrl && <img loading="lazy" src={draft.step3.coverUrl} alt="Cover" className="w-full h-32 rounded-xl object-cover border" />}
          </div>
        );
      case 4:
        return (
          <div className="space-y-4 animate-fade-in">
            <h2 className="text-xl font-black text-slate-900 mb-4">{t('onboarding.step4Title')}</h2>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
              <Clock className="w-8 h-8 mx-auto mb-2 text-slate-400" />
              <p>{t('onboarding.hoursHint')}</p>
              <button onClick={handleNext} className="mt-3 px-4 py-2 bg-slate-200 text-slate-700 rounded-lg text-xs font-bold">{t('onboarding.configDashboardLaterBtn')}</button>
            </div>
          </div>
        );
      case 5:
        return (
          <div className="space-y-4 animate-fade-in">
            <h2 className="text-xl font-black text-slate-900 mb-4">{t('onboarding.step5Title')}</h2>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="flex gap-2 mb-3">
                <input id="newServiceName" type="text" placeholder={t('onboarding.serviceNamePlaceholder')} className="flex-1 px-3 py-2 border rounded-lg text-sm" />
                <input id="newServicePrice" type="number" placeholder={t('onboarding.priceEurPlaceholder')} className="w-24 px-3 py-2 border rounded-lg text-sm" />
                <button onClick={() => {
                  const n = (document.getElementById('newServiceName') as HTMLInputElement).value;
                  const p = (document.getElementById('newServicePrice') as HTMLInputElement).value;
                  if (n && p) {
                    updateDraft('step5', 'services', [...draft.step5.services, { name: n, price: p, duration: '30' }]);
                    (document.getElementById('newServiceName') as HTMLInputElement).value = '';
                    (document.getElementById('newServicePrice') as HTMLInputElement).value = '';
                  }
                }} className="bg-purple-600 text-white px-4 py-2 rounded-lg text-sm font-bold">{t('onboarding.addBtn')}</button>
              </div>
              <ul className="space-y-2">
                {draft.step5.services.map((s: any, idx: number) => (
                  <li key={idx} className="bg-white p-2 rounded-lg border text-sm flex justify-between items-center font-medium text-slate-700">
                    <span>{s.name}</span>
                    <span className="text-purple-600 font-bold">{s.price}€</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        );
      case 6:
        return (
          <div className="space-y-4 animate-fade-in">
            <h2 className="text-xl font-black text-slate-900 mb-4">{t('onboarding.step6Title')}</h2>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
              <Users className="w-8 h-8 mx-auto mb-2 text-slate-400" />
              <p>{t('onboarding.staffHint')}</p>
              <button onClick={handleNext} className="mt-3 px-4 py-2 bg-slate-200 text-slate-700 rounded-lg text-xs font-bold">{t('onboarding.justMeLaterBtn')}</button>
            </div>
          </div>
        );
      case 7:
        return (
          <div className="space-y-4 animate-fade-in">
            <h2 className="text-xl font-black text-slate-900 mb-4">{t('onboarding.step7Title')}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div onClick={() => updateDraft('step7', 'plan', 'PRO')} className={`cursor-pointer p-5 rounded-2xl border-2 transition-all ${draft.step7.plan === 'PRO' ? 'border-purple-600 bg-purple-50/50' : 'border-slate-200 bg-white'}`}>
                <div className="flex justify-between items-center mb-3">
                  <h3 className="font-black text-lg text-slate-900">{t('onboarding.planPro')}</h3>
                  {draft.step7.plan === 'PRO' && <Check className="w-5 h-5 text-purple-600" />}
                </div>
                <p className="text-2xl font-black text-purple-600 mb-1">{t('onboarding.firstMonthFree')}</p>
                <p className="text-sm text-slate-500 mb-4">{t('onboarding.then499')}</p>
                <ul className="text-sm text-slate-700 space-y-2 mb-4 font-medium">
                  <li>✔️ {t('onboarding.featSmartAgenda')}</li>
                  <li>✔️ {t('onboarding.featSmsReminders')}</li>
                  <li>✔️ {t('onboarding.featMarketplace')}</li>
                </ul>
              </div>
              <div onClick={() => updateDraft('step7', 'plan', 'PRO_TERMINAL')} className={`cursor-pointer p-5 rounded-2xl border-2 transition-all ${draft.step7.plan === 'PRO_TERMINAL' ? 'border-purple-600 bg-purple-50/50' : 'border-slate-200 bg-white'}`}>
                <div className="flex justify-between items-center mb-3">
                  <h3 className="font-black text-lg text-slate-900 flex items-center gap-2"><Tablet className="w-5 h-5" /> {t('onboarding.planProTerminal')}</h3>
                  {draft.step7.plan === 'PRO_TERMINAL' && <Check className="w-5 h-5 text-purple-600" />}
                </div>
                <p className="text-2xl font-black text-purple-600 mb-1">{t('onboarding.firstMonthFree')}</p>
                <p className="text-sm text-slate-500 mb-4">{t('onboarding.then4990')}</p>
                <ul className="text-sm text-slate-700 space-y-2 mb-4 font-medium">
                  <li>✔️ {t('onboarding.featAllPro')}</li>
                  <li>✔️ {t('onboarding.featPhysicalTerminal')}</li>
                  <li>✔️ {t('onboarding.featDeposit50')}</li>
                </ul>
              </div>
            </div>
          </div>
        );
      case 8:
        return (
          <div className="space-y-4 animate-fade-in">
            <h2 className="text-xl font-black text-slate-900 mb-4">{t('onboarding.step8Title')}</h2>
            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
              <CreditCard className="w-10 h-10 text-emerald-500 mb-4" />
              <h3 className="font-bold text-slate-800 text-lg mb-2">{t('onboarding.onlinePayQuestion')}</h3>
              <p className="text-sm text-slate-600 mb-6">{t('onboarding.onlinePayDesc')}</p>
              
              <div className="flex flex-col sm:flex-row gap-3">
                <button onClick={() => updateDraft('step8', 'onlinePayments', true)} className={`flex-1 py-3 rounded-xl font-bold text-sm border-2 transition-colors ${draft.step8.onlinePayments ? 'bg-emerald-500 text-white border-emerald-500' : 'bg-white text-slate-700 border-slate-200'}`}>
                  {t('onboarding.yesEnableStripe')}
                </button>
                <button onClick={() => updateDraft('step8', 'onlinePayments', false)} className={`flex-1 py-3 rounded-xl font-bold text-sm border-2 transition-colors ${!draft.step8.onlinePayments ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-700 border-slate-200'}`}>
                  {t('onboarding.noLocalOnly')}
                </button>
              </div>
              <p className="text-[10px] text-slate-500 mt-4">* {t('onboarding.onlinePayFootnote')}</p>
            </div>
          </div>
        );
      case 9:
        return (
          <div className="space-y-6 animate-fade-in">
            <h2 className="text-xl font-black text-slate-900 mb-4">{t('onboarding.step9Title')}</h2>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-slate-100 overflow-hidden shrink-0 border">
                  {draft.step3.logoUrl && <img loading="lazy" src={draft.step3.logoUrl} alt="Logo" className="w-full h-full object-cover" />}
                </div>
                <div>
                  <h3 className="font-black text-lg text-slate-900">{draft.step1.name}</h3>
                  <p className="text-xs text-slate-500">{draft.step2.address}, {draft.step2.doorNumber} - {draft.step2.city}{draft.step2.country ? `, ${draft.step2.country}` : ''}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm bg-slate-50 p-4 rounded-xl">
                <div><span className="text-slate-500 block text-xs uppercase font-bold">{t('onboarding.planSummaryLabel')}</span> <span className="font-bold text-purple-700">{draft.step7.plan}</span></div>
                <div><span className="text-slate-500 block text-xs uppercase font-bold">{t('onboarding.trialSummaryLabel')}</span> <span className="font-bold text-emerald-600">{t('onboarding.trialActiveValue')}</span></div>
                <div><span className="text-slate-500 block text-xs uppercase font-bold">{t('onboarding.paymentsSummaryLabel')}</span> <span className="font-bold">{draft.step8.onlinePayments ? t('onboarding.stripeConnectValue') : t('onboarding.localOnlyValue')}</span></div>
                <div><span className="text-slate-500 block text-xs uppercase font-bold">{t('onboarding.marketplaceSummaryLabel')}</span> <span className="font-bold text-emerald-600">{t('onboarding.activeValue')}</span></div>
              </div>
            </div>
            <button onClick={submitAll} disabled={submitting} className="w-full py-4 bg-gradient-to-r from-purple-600 to-rose-600 hover:from-purple-700 hover:to-rose-700 text-white rounded-xl font-black text-lg uppercase tracking-wide flex items-center justify-center gap-2 shadow-xl shadow-purple-500/20 disabled:opacity-50">
              {submitting ? <Loader2 className="w-6 h-6 animate-spin" /> : <Sparkles className="w-6 h-6" />}
              {t('onboarding.publishStoreBtn')}
            </button>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans selection:bg-purple-200">
      <div className="max-w-3xl mx-auto pt-10 pb-20 px-4">
        <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
          
          {/* Progress Bar */}
          <div className="h-2 bg-slate-100 w-full">
            <div className="h-full bg-gradient-to-r from-purple-500 to-rose-500 transition-all duration-500 ease-out" style={{ width: `${(currentStep / totalSteps) * 100}%` }} />
          </div>

          <div className="p-6 sm:p-10">
            {errorMsg && <div className="mb-6 p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm font-bold">{errorMsg}</div>}
            
            <div className="min-h-[400px]">
              {renderStep()}
            </div>

            {/* Navigation Footer */}
            {currentStep < totalSteps && (
              <div className="mt-10 pt-6 border-t border-slate-100 flex justify-between items-center">
                {currentStep > 1 ? (
                  <button onClick={handleBack} className="flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-slate-900 px-4 py-2">
                    <ArrowLeft className="w-4 h-4" /> {t('onboarding.backBtn')}
                  </button>
                ) : <div />}
                
                <button onClick={handleNext} className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 rounded-xl text-sm font-bold shadow-sm transition-all">
                  {t('onboarding.nextStepBtn')} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
            
            <div className="mt-8 text-center">
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                {t('onboarding.autosaveNote')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

