import { Image } from "../components/Image";
import { LocalizedLink } from '../components/LocalizedLink';
import React, { useState, useEffect } from 'react';
import { Helmet } from "react-helmet-async";
import { useTranslation } from 'react-i18next';
import { useParams, useLocation, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Business, Review } from '../types';
import { fetchReviewsForBusiness, submitReview } from '../utils/reviewsHelper';
import { getCountryIsoCode } from '../utils/countryIsoHelper';
import { startChatSession, fetchMessagesForSession, submitMessage } from '../utils/communicationHelper';
import { useAuth } from '../hooks/useAuth';
import BookingModal from '../components/BookingModal';
import toast from 'react-hot-toast';
import ErrorBoundary from '../components/ErrorBoundary';
import SeoHead from '../components/SeoHead';
import SecurityBadge from '../components/SecurityBadge';
import { toggleFavorite, isFavorite, reportReview, createDispute } from '../utils/marketingHelper';
import { useLocalizedNavigate } from '../hooks/useLocalizedNavigate';
import { formatCurrency } from '../utils/currency';
import {
  MapPin, Phone, Mail, Globe, Calendar, CheckCircle2, 
  ArrowLeft, Loader2, Share2, Compass, MessageSquare,
  Clock, X, Check, Sparkles, AlertCircle,
  Star, Heart, Flag, FileWarning, Smartphone
} from 'lucide-react';

export default function BusinessDetail() {
  const { t, i18n } = useTranslation();
  const langShort = (i18n.language || 'pt').split('-')[0].toLowerCase();
  const langPrefix = langShort === 'pt' ? '' : `/${langShort}`;
  const [searchParams] = useSearchParams();
  const { slug } = useParams<{ slug: string }>();
  const { user, profile } = useAuth();
  const navigate = useLocalizedNavigate();
  const location = useLocation();

  const [business, setBusiness] = useState<Business | null>(null);
  const [isStoreOnline, setIsStoreOnline] = useState(false);
  const [availability, setAvailability] = useState<{ available: boolean, label: string } | null>(null);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingServices, setLoadingServices] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [favoriteActive, setFavoriteActive] = useState(false);

  // States de Reviews e Reportes
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [newReviewRating, setNewReviewRating] = useState(5);
  const [newReviewComment, setNewReviewComment] = useState('');
  const [newReviewService, setNewReviewService] = useState('');
  const [reviewPhotos, setReviewPhotos] = useState<File[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [expandedPhoto, setExpandedPhoto] = useState<string | null>(null);
  const [reportingReviewId, setReportingReviewId] = useState<string | null>(null);
  const [reportReasonText, setReportReasonText] = useState('');

  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<any | null>(null);

  const [staff, setStaff] = useState<any[]>([]);
  const [businessHours, setBusinessHours] = useState<any[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(true);

  // Review Filters & Pagination
  const [reviewFilterRating, setReviewFilterRating] = useState<number | null>(null);
  const [reviewSortOrder, setReviewSortOrder] = useState<'recent' | 'highest' | 'lowest'>('recent');
  const [showAllReviews, setShowAllReviews] = useState(false);

  // Carregar Estabelecimento
  useEffect(() => {
    const fetchBusinessBySlug = async () => {
      if (!slug) return;
      setLoading(true);
      try {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
        const matchColumn = isUuid ? 'id' : 'slug';
        
        let { data, error } = await supabase.from('businesses').select('*, profiles!businesses_owner_id_fkey(last_active)').eq(matchColumn, slug).maybeSingle();
        if (error) {
          console.error('SUPABASE ERROR (with last_active):', error);
          // Fallback if last_active column doesn't exist
          const fallback = await supabase.from('businesses').select('*').eq(matchColumn, slug).maybeSingle();
          data = fallback.data;
          error = fallback.error;
        }
        if (data) {
          if (data.profiles && data.profiles.last_active) {
            const last = new Date(data.profiles.last_active).getTime();
            const now = new Date().getTime();
            setIsStoreOnline(now - last < 5 * 60 * 1000);
          }
          // Increment page views / QR scans
          const isQr = new URLSearchParams(window.location.search).get('source') === 'qr';
          if (isQr) {
            supabase.rpc('increment_store_stats', { store_id: data.id, stat_type: 'qr_scans_count' }).then((res) => {
              if (res.error) console.error("Error incrementing QR scans:", res.error);
            });
          } else {
            supabase.rpc('increment_store_stats', { store_id: data.id, stat_type: 'page_views' }).then((res) => {
              if (res.error) console.error("Error incrementing page views:", res.error);
            });
          }
          if (data.subscription_status === 'suspended') {
            setErrorMsg(t('businessDetail.suspendedErr'));
          } else {
            setBusiness(data as Business);
            // Fetch business hours
            const { data: hoursData } = await supabase.from('business_hours').select('*').eq('business_id', data.id);
            if (hoursData) setBusinessHours(hoursData);
            
            // Fetch services
            const { data: servicesData } = await supabase.from('services').select('*').eq('business_id', data.id);
            if (servicesData) setServices(servicesData);
            
            // Fetch staff
            const { data: staffData } = await supabase.from('staff').select('*').eq('business_id', data.id).eq('is_active', true);
            if (staffData) setStaff(staffData);

            
            // QR Scan tracking
            const isFromQr = searchParams.get('source') === 'qr';
            if (isFromQr) {
               try {
                 const qrKey = `qr_tracked_${data.id}`;
                 if (!sessionStorage.getItem(qrKey)) {
                   fetch("/api/business/qr-scan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ businessId: data.id }) }).catch(() => {});
                   sessionStorage.setItem(qrKey, 'true');
                 }
               } catch(e) {}
            }
  
          }
        } else {
          setErrorMsg(t('businessDetail.notFoundErr'));
        }
      } catch (err) {
        console.error('Fetch Business Catch Error:', err);
        setErrorMsg(t('businessDetail.connErr'));
      } finally {
        setLoading(false);
      }
    };
    fetchBusinessBySlug();
  }, [slug]);

  // Carregar Serviços
  useEffect(() => {
    const fetchServices = async () => {
      if (!business?.id) return;
      setLoadingServices(true);
      try {
        const { data } = await supabase.from('services').select(`*, category:service_categories(name, icon)`).eq('business_id', business.id).eq('is_active', true).order('created_at', { ascending: false });
        setServices(data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingServices(false);
      }
    };
    fetchServices();
  }, [business?.id]);

  // Carregar Avaliações
  useEffect(() => {
    const loadReviews = async () => {
      if (!business?.id) return;
      setLoadingReviews(true);
      try {
        const data = await fetchReviewsForBusiness(business.id);
        setReviews(data || []);
      } finally {
        setLoadingReviews(false);
      }
    };
    loadReviews();
  }, [business?.id]);

  useEffect(() => {
    if (user && business?.id) {
      isFavorite(user.id, business.id).then(setFavoriteActive);
    }
  }, [user, business?.id]);

  useEffect(() => {
    if (business?.id && !user) {
      const source = searchParams.get('source');
      const autoFavorite = searchParams.get('autoFavorite');
      
      if (source === 'qr' && autoFavorite === 'true') {
        localStorage.setItem('pendingFavoriteShopId', business.id);
        localStorage.setItem('returnTo', location.pathname + location.search);
      }
    }
  }, [business?.id, user, searchParams, location.pathname, location.search]);

  const handleOpenBooking = (service: any | null) => {
    if (!user) {
      if (service) sessionStorage.setItem('pre_selected_service_id', service.id);
      localStorage.setItem('returnTo', location.pathname + location.search);
      if (business?.id) {
        localStorage.setItem('pendingFavoriteShopId', business.id);
      }
      navigate(`/login`);
      return;
    }
    setSelectedService(service || null);
    setBookingOpen(true);
  };

  const handleToggleFavorite = async () => {
    if (!user) {
      toast(t('businessDetail.loginToFav'));
      navigate(`/login?redirect=${encodeURIComponent(location.pathname)}`);
      return;
    }
    if (business?.id) setFavoriteActive(await toggleFavorite(user.id, business.id));
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handlePhotoSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setReviewPhotos(Array.from(e.target.files).slice(0, 5)); // Limit to 5 photos
    }
  };

  const handleCreateReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      localStorage.setItem('returnTo', location.pathname + location.search);
      navigate('/login');
      return;
    }
    if (!business?.id) return;
    setSubmittingReview(true);
    try {
      let uploadedUrls: string[] = [];
      if (reviewPhotos.length > 0) {
        setUploadingPhotos(true);
        for (const file of reviewPhotos) {
          const fileExt = file.name.split('.').pop();
          const fileName = `${Math.random()}.${fileExt}`;
          const filePath = `${user.id}/${fileName}`;
          
          const { error: uploadError, data } = await supabase.storage
            .from('review-photos')
            .upload(filePath, file);
            
          if (uploadError) throw uploadError;
          
          const { data: { publicUrl } } = supabase.storage.from('review-photos').getPublicUrl(filePath);
          uploadedUrls.push(publicUrl);
        }
        setUploadingPhotos(false);
      }

      const author = profile?.full_name || user.email?.split('@')[0] || t('businessDetail.clientFallback');
      const input = {
        business_id: business.id,
        customer_id: user.id,
        customer_name: author,
        rating: newReviewRating,
        comment: newReviewComment || '',
        service_id: null,
        service_name: newReviewService || t('businessDetail.generalService'),
        image_urls: uploadedUrls.length > 0 ? uploadedUrls : null
      };
      const created = await submitReview(input as any);
      created.customer_stats = { total_reviews: 1, total_photos: uploadedUrls.length };
      setReviews(prev => [created, ...prev]);
      setNewReviewComment(''); setNewReviewService(''); setReviewPhotos([]); setReviewFormOpen(false);
      toast(t('businessDetail.reviewSubmittedToast'));
    } catch (e: any) {
      console.error(e);
      toast(t('businessDetail.reviewErrorToast', { msg: e.message }));
    } finally {
      setSubmittingReview(false);
      setUploadingPhotos(false);
    }
  };

  const handleReportReviewSubmit = async (reviewId: string) => {
    if (!user) return toast(t('businessDetail.loginReportToast'));
    if (!reportReasonText.trim()) return toast(t('businessDetail.reasonRequiredToast'));
    try {
      await reportReview(reviewId, reportReasonText.trim());
      setReviews(prev => prev.map(r => r.id === reviewId ? { ...r, is_reported: true, report_reason: reportReasonText.trim() } : r));
      setReportingReviewId(null); setReportReasonText('');
      toast(t('businessDetail.reportSentToast'));
    } catch (e) { console.error(e); }
  };



  if (loading) return <div className="min-h-screen flex items-center justify-center bg-[#F8F9FC]"><Loader2 className="w-8 h-8 animate-spin text-purple-600" /></div>;
  if (errorMsg || !business) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center bg-[#F8F9FC] px-4 text-center">
        <SeoHead
          title={`${errorMsg || t('businessDetail.notFoundTitle')} | Glamzo`}
          description={t('notFound.desc', 'Este espaço não está disponível de momento.')}
          noindex={true}
        />
        <h1 className="text-2xl font-black text-slate-800 mb-2">{errorMsg || t('businessDetail.notFoundTitle')}</h1>
        <p className="text-sm text-slate-500 max-w-md mb-6">{t('notFound.desc', 'Descubra outros salões verificados na rede Glamzo ou registe o seu espaço.')}</p>
        <div className="flex flex-wrap gap-3 justify-center">
          <LocalizedLink to="/explore" className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition-colors">
            {t('navbar.explore', 'Explorar Salões')}
          </LocalizedLink>
          <LocalizedLink to="/partner" className="px-5 py-2.5 rounded-xl bg-purple-600 text-white text-sm font-bold hover:bg-purple-700 transition-colors">
            {t('navbar.forPartners', 'Sou Parceiro (Glamzo PRO)')}
          </LocalizedLink>
        </div>
      </div>
    );
  }

  let finalRating = reviews.length > 0 ? reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / reviews.length : 5.0;
  let finalReviewsCount = reviews.length;

  const getSeoData = () => {
    if (!business) return null;
    
    const title = business.city
      ? t('businessDetail.seoTitleTemplate', { name: business.name, city: business.city })
      : t('businessDetail.seoTitleCityless', { name: business.name });
    const desc = business.description
      ? `${business.description.substring(0, 110)} — ${business.name}${business.city ? ` (${business.city})` : ''} | Glamzo`
      : business.city
      ? t('businessDetail.seoDescTemplate', { name: business.name, city: business.city, services: services.slice(0, 3).map(s => s.name).join(', ') || business.category || 'Beleza' })
      : t('businessDetail.seoDescDefault', { name: business.name });
    const image = business.cover_url || business.logo_url || 'https://www.glamzo.pt/favicon-v2.svg';
    const canonicalUrl = `https://www.glamzo.pt${langPrefix}/${business.slug}`;
    
    let aggregateRating = undefined;
    if (finalRating > 0 && finalReviewsCount > 0) {
      aggregateRating = {
        "@type": "AggregateRating",
        "ratingValue": finalRating.toFixed(1),
        "reviewCount": finalReviewsCount
      };
    }

    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const openingHoursSpecification = (businessHours || [])
      .filter((h: any) => !h.is_closed && h.open_time && h.close_time)
      .map((h: any) => ({
        "@type": "OpeningHoursSpecification",
        "dayOfWeek": typeof h.day_of_week === 'number' ? dayNames[h.day_of_week] : h.day_of_week,
        "opens": String(h.open_time).slice(0, 5),
        "closes": String(h.close_time).slice(0, 5)
      }));

    const offerCatalog = services.length > 0 ? {
      "@type": "OfferCatalog",
      "name": t('businessDetail.servicesCatalogName', { name: business.name }),
      "itemListElement": services.slice(0, 20).map((s: any) => ({
        "@type": "Offer",
        "itemOffered": {
          "@type": "Service",
          "name": s.name,
          "description": s.description || undefined
        },
        "price": Number(s.discount_price || s.price || 0).toFixed(2),
        "priceCurrency": business.currency || "EUR"
      }))
    } : undefined;

    const schema = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": ["BeautySalon", "LocalBusiness"],
          "@id": `${canonicalUrl}#business`,
          "name": business.name,
          "image": image,
          "url": canonicalUrl,
          "description": business.description || desc,
          "address": {
            "@type": "PostalAddress",
            "streetAddress": `${business.address || ''} ${business.door_number || ''}`.trim(),
            "addressLocality": business.city,
            "addressRegion": business.district || undefined,
            "postalCode": business.postal_code,
            "addressCountry": getCountryIsoCode(business.country)
          },
          "geo": (business.latitude && business.longitude) ? {
            "@type": "GeoCoordinates",
            "latitude": business.latitude,
            "longitude": business.longitude
          } : undefined,
          "telephone": business.phone,
          "priceRange": "€€",
          "aggregateRating": aggregateRating,
          "openingHoursSpecification": openingHoursSpecification.length > 0 ? openingHoursSpecification : undefined,
          "hasOfferCatalog": offerCatalog
        },
        {
          "@type": "BreadcrumbList",
          "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Glamzo", "item": `https://www.glamzo.pt${langPrefix || '/'}` },
            { "@type": "ListItem", "position": 2, "name": t('businessDetail.breadcrumbExplore'), "item": `https://www.glamzo.pt${langPrefix}/explore` },
            { "@type": "ListItem", "position": 3, "name": business.name, "item": canonicalUrl }
          ]
        }
      ]
    };
    
    return { title, desc, image, canonicalUrl, schema };
  };
  const seoData = getSeoData();


  const now = new Date();
  const hasValidSubscription = business?.subscription_status === 'active' || (business?.subscription_status === 'trialing' && business?.trial_ends_at && new Date(business.trial_ends_at) > now);

  // Temporarily relaxed filter for testing
  if (false && business && (!hasValidSubscription || business.public_page_enabled === false)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8F9FC] p-6 text-center animate-fade-in">
        <div className="w-16 h-16 bg-slate-200 rounded-full flex items-center justify-center mb-4">
          <AlertCircle className="w-8 h-8 text-slate-500" />
        </div>
        <h1 className="text-2xl font-black text-slate-900 mb-2">{t('businessDetail.unavailableTitle')}</h1>
        <p className="text-slate-500 text-sm max-w-sm mb-6">
          {t('businessDetail.unavailableDesc')}
        </p>
        <button 
          onClick={() => navigate('/')} 
          className="bg-slate-900 text-white px-6 py-3 rounded-xl font-bold text-sm hover:bg-slate-800 transition"
        >
          {t('businessDetail.backToExplore')}
        </button>
      </div>
    );
  }

  return (


    <>
      {seoData && <SeoHead title={seoData.title} description={seoData.desc} image={seoData.image} url={seoData.canonicalUrl} schema={seoData.schema} isStorefront={true} />}
      {business.logo_url && (
        <Helmet>
          <link rel="icon" href={business.logo_url} />
        </Helmet>
      )}
      
      <div className="bg-[#F8F9FC] min-h-screen pb-20 font-sans text-slate-800">
        
        {/* Banner Premium */}
        <div className="h-[320px] w-full relative bg-slate-900 overflow-hidden">
          <Image fill priority 
            src={business.cover_url || 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1200&q=80'}
            alt={business.name}
            className="w-full h-full object-cover opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#F8F9FC] via-[#F8F9FC]/20 to-transparent" />

          {/* Top Actions */}
          <div className="absolute top-6 left-4 sm:left-8 z-10">
            <LocalizedLink to="/explore" className="flex items-center gap-2 bg-white/90 backdrop-blur-md hover:bg-white text-slate-900 text-xs font-bold px-4 py-2.5 rounded-full shadow-lg transition-all">
              <ArrowLeft className="w-4 h-4 text-purple-600" /> <span className="hidden sm:inline">{t('businessDetail.back')}</span>
            </LocalizedLink>
          </div>
          <div className="absolute top-6 right-4 sm:right-8 z-10 flex gap-2">
            <button onClick={handleToggleFavorite} className="flex items-center gap-2 bg-white/90 backdrop-blur-md hover:bg-white text-slate-900 text-xs font-bold px-4 py-2.5 rounded-full shadow-lg transition-all">
              <Heart className={`w-4 h-4 ${favoriteActive ? 'fill-rose-500 text-rose-500' : 'text-slate-400'}`} />
              <span className="hidden sm:inline">{favoriteActive ? t('businessDetail.savedFavBtn') : t('businessDetail.saveBtn')}</span>
            </button>
            <button onClick={handleShare} className="flex items-center gap-2 bg-white/90 backdrop-blur-md hover:bg-white text-slate-900 text-xs font-bold px-4 py-2.5 rounded-full shadow-lg transition-all">
              <Share2 className="w-4 h-4 text-purple-600" />
            </button>
          </div>
        </div>

        {/* Layout Bento Grid */}
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 -mt-24 relative z-20">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Coluna Principal (Esquerda) */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* Header da Loja */}
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/60 shadow-sm flex flex-col sm:flex-row items-center sm:items-start gap-6 relative overflow-hidden">
                <div className="w-28 h-28 rounded-2xl overflow-hidden shadow-lg bg-white shrink-0 border-4 border-white relative">
                  <Image fill priority alt={business.name} src={business.logo_url || 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=150&q=70'} className="w-full h-full object-cover" />
                </div>
                <div className="text-center sm:text-left flex-1">
                  <div className="flex justify-center sm:justify-start gap-2 mb-2">
                    <span className="px-3 py-1 bg-purple-50 text-purple-600 text-[10px] uppercase font-black rounded-full tracking-widest">{t(`categories.${business.category}`, { defaultValue: business.category })}</span>
                    {business.is_verified && <span className="px-3 py-1 bg-emerald-50 text-emerald-600 text-[10px] uppercase font-black rounded-full tracking-widest flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> {t('businessDetail.verified')}</span>}
                  </div>
                  <h1 className="text-3xl font-black text-slate-900 tracking-tight">{business.name}</h1>
                  <p className="text-sm text-slate-500 mt-2 flex items-center justify-center sm:justify-start gap-1.5"><MapPin className="w-4 h-4" /> {[business.city, business.district].filter(Boolean).join(', ')}</p>
                  <div className="flex items-center justify-center sm:justify-start gap-1.5 mt-3 text-sm text-slate-700 font-bold">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    <span>{finalRating.toFixed(1)}</span>
                    <span className="text-slate-400 font-normal">{t('businessDetail.reviewsParen', { count: finalReviewsCount })}</span>
                  </div>
                </div>
              </div>

              {/* Sobre */}
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/60 shadow-sm">
                <h2 className="text-lg font-black text-slate-900 mb-3">{t('businessDetail.aboutSpaceTitle')}</h2>
                <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{business.description || t('businessDetail.defaultSpaceDesc')}</p>
              </div>

              {/* Secção A Nossa Equipa */}
              {staff && staff.length > 0 && (
                <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/60 shadow-sm animate-fade-in">
                  <h3 className="text-lg font-black text-slate-900 mb-4 px-1">{t('businessDetail.teamTab')}</h3>
                  <div className="flex gap-4 overflow-x-auto pb-4 px-1 scrollbar-hide snap-x">
                    {staff.map((member, idx) => {
                      if (!member) return null;
                      const nameStr = String(member.full_name || t('businessDetail.teamFallback'));
                      const firstChar = nameStr.charAt(0).toUpperCase();
                      const firstName = nameStr.split(' ')[0];
                      return (
                        <div key={member.id || idx} className="flex flex-col items-center min-w-[72px] snap-start">
                          {member.avatar_url ? (
                            <img loading="lazy"
                              src={member.avatar_url}
                              alt={nameStr}
                              className="w-16 h-16 rounded-full object-cover border-2 border-white shadow-md ring-1 ring-slate-100"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center border-2 border-white shadow-md ring-1 ring-slate-100 text-slate-500 font-black text-xl">
                              {firstChar}
                            </div>
                          )}
                          <span className="text-xs font-bold text-slate-700 mt-2 text-center w-full truncate px-1">
                            {firstName}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Serviços Premium */}
              <div id="booking-section" className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/60 shadow-sm">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-lg font-black text-slate-900">{t('businessDetail.servicesMenuTitle')}</h2>
                  <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-full text-xs font-bold">{services.length}</span>
                </div>

                {loadingServices ? (
                  <div className="py-10 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-purple-600" /></div>
                ) : (services || []).length === 0 ? (
                  <div className="text-center py-6 text-slate-500 font-medium bg-slate-50 rounded-2xl">{t('businessDetail.noServices')}</div>
                ) : (
                  <div className="space-y-3">
                    {(services || []).map((srv) => (
                      <div key={srv.id} className="p-4 border border-slate-100 hover:border-purple-200 hover:shadow-md rounded-2xl transition-all flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 group bg-slate-50/50 hover:bg-white">
                        <div>
                          <h4 className="text-base font-bold text-slate-900">{srv.name}</h4>
                          <p className="text-xs text-slate-500 mt-1 line-clamp-2 max-w-md">{srv.description}</p>
                          <span className="inline-block mt-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-white border border-slate-200 px-2 py-1 rounded-lg">⏱ {srv.duration_minutes} {t('businessDetail.minLabel')}</span>
                        </div>
                        <div className="flex items-center justify-between w-full sm:w-auto gap-6 sm:border-l sm:border-slate-100 sm:pl-6">
                          <span className="text-lg font-black text-slate-900">{formatCurrency(Number(srv.price), business?.currency)}</span>
                          <button onClick={() => handleOpenBooking(srv)} className="px-5 py-2.5 bg-slate-900 hover:bg-purple-600 text-white text-xs font-bold rounded-xl transition-colors">
                            {t('businessDetail.reserveBtn')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* AVALIAÇÕES */}
              {expandedPhoto && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4" onClick={() => setExpandedPhoto(null)}>
                  <button className="absolute top-4 right-4 p-2 bg-white/10 rounded-full text-white hover:bg-white/20 transition-colors">
                    <X className="w-6 h-6" />
                  </button>
                  <img loading="lazy" src={expandedPhoto} className="max-w-full max-h-[90vh] object-contain rounded-xl" alt="Expanded review" onClick={(e) => e.stopPropagation()} />
                </div>
              )}
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/60 shadow-sm space-y-6 text-left">
                <div className="flex justify-between items-center border-b border-slate-100 pb-4 flex-wrap gap-2">
                  <div>
                    <h3 className="text-lg font-black text-slate-900">{t('businessDetail.clientReviewsTitle')}</h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">{t('businessDetail.clientReviewsSubtitle', { rating: finalRating.toFixed(1), count: finalReviewsCount })}</p>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button onClick={() => { 
  if (!user) { 
    localStorage.setItem('returnTo', location.pathname + location.search);
    navigate('/login'); 
    return; 
  } 
  setReviewFormOpen(!reviewFormOpen); 
}} className="px-4 py-2 bg-purple-50 hover:bg-purple-100 text-purple-600 text-xs font-bold rounded-xl transition-all flex items-center gap-1 cursor-pointer">
                      <Sparkles className="w-4 h-4" />
                      <span>{reviewFormOpen ? t('businessDetail.closeFormBtn') : t('businessDetail.rateSalonBtn')}</span>
                    </button>
                  </div>
                </div>

                
                {reviews.length > 0 && !loadingReviews && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
                      <button onClick={() => setReviewFilterRating(null)} className={`shrink-0 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${reviewFilterRating === null ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'}`}>{t('businessDetail.allRatingsBtn')}</button>
                      {[5, 4, 3, 2, 1].map(star => (
                        <button key={star} onClick={() => setReviewFilterRating(star)} className={`shrink-0 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1 ${reviewFilterRating === star ? 'bg-amber-100 text-amber-700 border border-amber-200' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'}`}>
                          <span>{star}</span><Star className="w-3.5 h-3.5 fill-current" />
                        </button>
                      ))}
                    </div>
                    <select 
                      value={reviewSortOrder} 
                      onChange={(e) => setReviewSortOrder(e.target.value as any)}
                      className="text-xs p-1.5 bg-white border border-slate-200 rounded-lg text-slate-700 outline-none focus:border-purple-500"
                    >
                      <option value="recent">{t('businessDetail.sortRecent')}</option>
                      <option value="highest">{t('businessDetail.sortHighest')}</option>
                      <option value="lowest">{t('businessDetail.sortLowest')}</option>
                    </select>
                  </div>
                )}
                
                {reviewFormOpen && (
                  <form onSubmit={handleCreateReviewSubmit} className="p-5 bg-slate-50 border border-slate-200 rounded-2xl space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1">{t('businessDetail.rating1to5Label')}</label>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button type="button" key={star} aria-label={t('businessDetail.ratingAria', { n: star })} onClick={() => setNewReviewRating(star)} className="text-amber-400 focus:outline-none cursor-pointer">
                              <Star className={`w-6 h-6 ${star <= newReviewRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1">{t('businessDetail.serviceDoneLabel')}</label>
                        <select value={newReviewService} onChange={(e) => setNewReviewService(e.target.value)} className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-xl text-slate-800 outline-none focus:border-purple-500">
                          <option value="">{t('businessDetail.chooseServiceOpt')}</option>
                          {(services || []).map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
                          <option value={t('businessDetail.otherGeneralOpt')}>{t('businessDetail.otherGeneralOpt')}</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">{t('businessDetail.yourCommentLabel')}</label>
                      <textarea placeholder={t('businessDetail.commentPlaceholder')} rows={3} value={newReviewComment} onChange={(e) => setNewReviewComment(e.target.value)} className="w-full text-xs p-3 bg-white border border-slate-200 rounded-xl text-slate-800 outline-none focus:border-purple-500" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">{t('businessDetail.photosLabel')}</label>
                      <input type="file" multiple accept="image/*" onChange={handlePhotoSelection} className="block w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-purple-50 file:text-purple-700 hover:file:bg-purple-100" />
                      {reviewPhotos.length > 0 && <p className="text-[10px] text-slate-500 mt-1">{t('businessDetail.photosSelected', { count: reviewPhotos.length })}</p>}
                    </div>
                    <div className="flex justify-end pt-2">
                      <button type="submit" disabled={submittingReview} className="px-5 py-2.5 bg-slate-900 hover:bg-black text-white font-bold rounded-xl text-xs flex items-center gap-2 transition-all">
                        {submittingReview ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                        {uploadingPhotos ? t('businessDetail.uploadingPhotos') : t('businessDetail.submitReviewBtn')}
                      </button>
                    </div>
                  </form>
                )}

                {loadingReviews ? (
                  <div className="py-8 flex justify-center"><Loader2 className="w-6 h-6 text-purple-400 animate-spin" /></div>
                ) : reviews.length > 0 ? (
                  <>
                    <div className="divide-y divide-slate-100">
                      {reviews
                        .filter(r => reviewFilterRating === null || Number(r.rating) === reviewFilterRating)
                        .sort((a, b) => {
                          if (reviewSortOrder === 'recent') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
                          if (reviewSortOrder === 'highest') return Number(b.rating) - Number(a.rating);
                          if (reviewSortOrder === 'lowest') return Number(a.rating) - Number(b.rating);
                          return 0;
                        })
                        .slice(0, showAllReviews ? undefined : 3)
                        .map((r) => (
                        <div key={r.id} className="py-5 first:pt-0 last:pb-0">
                          <div className="flex justify-between items-start gap-3">
                            <div>
                              <span className="font-bold text-slate-800 text-sm block">{r.customer_name}</span>
                              <div className="flex items-center gap-2 mt-0.5">
                                {r.service_name && <><span className="text-[10px] text-slate-500 font-medium">{t('businessDetail.servicePrefix')} <span className="font-semibold text-purple-600">{r.service_name}</span></span><span className="text-[10px] text-slate-400">•</span></>}
                                <span className="text-[10px] text-slate-500 font-medium">⭐ {r.customer_stats?.total_reviews || 1} {t('businessDetail.reviewsTag')}</span>
                                <span className="text-[10px] text-slate-400">•</span>
                                <span className="text-[10px] text-slate-500 font-medium">📷 {r.customer_stats?.total_photos || (r.image_urls?.length || 0)} {t('businessDetail.photosTag')}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-0.5">
                              {[1, 2, 3, 4, 5].map((star) => (<Star key={star} className={`w-3.5 h-3.5 ${star <= Number(r.rating) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />))}
                            </div>
                          </div>
                          {r.comment && <p className="text-slate-600 mt-3 text-xs leading-relaxed">{r.comment}</p>}
                          
                          {r.image_urls && r.image_urls.length > 0 && (
                            <div className="flex gap-2 mt-3 overflow-x-auto pb-2 custom-scrollbar">
                              {r.image_urls.map((url, i) => (
                                <img loading="lazy" 
                                  key={i} 
                                  src={url} 
                                  alt="Review photo" 
                                  className="h-20 w-20 object-cover rounded-xl cursor-pointer border border-slate-200 hover:opacity-90 transition-opacity flex-shrink-0"
                                  onClick={() => setExpandedPhoto(url)}
                                />
                              ))}
                            </div>
                          )}
                          
                          {r.reply_text && (
                            <div className="mt-3 bg-slate-50 border border-slate-100 rounded-xl p-3">
                              <div className="flex items-center gap-1 mb-1">
                                <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider">{t('businessDetail.ownerReplyLabel')}</span>
                              </div>
                              <p className="text-slate-600 text-xs leading-relaxed">{r.reply_text}</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    {(reviews || []).filter(r => reviewFilterRating === null || Number(r.rating) === reviewFilterRating).length === 0 && (
                       <div className="text-center py-6 text-slate-500 text-xs">{t('businessDetail.noReviewsMatch')}</div>
                    )}
                    {(reviews || []).filter(r => reviewFilterRating === null || Number(r.rating) === reviewFilterRating).length > 3 && !showAllReviews && (
                      <div className="mt-2 pt-4 border-t border-slate-100 flex justify-center">
                        <button onClick={() => setShowAllReviews(true)} className="text-xs font-bold text-purple-600 bg-purple-50 hover:bg-purple-100 px-4 py-2 rounded-xl transition-colors">
                          {t('businessDetail.viewAllReviewsCount', { count: (reviews || []).filter(r => reviewFilterRating === null || Number(r.rating) === reviewFilterRating).length })}
                        </button>
                      </div>
                    )}
                    {showAllReviews && (
                       <div className="mt-2 pt-4 border-t border-slate-100 flex justify-center">
                         <button onClick={() => setShowAllReviews(false)} className="text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 px-4 py-2 rounded-xl transition-colors">
                           {t('businessDetail.showLessBtn')}
                         </button>
                       </div>
                    )}
                  </>
                ) : (
                  <div className="text-center py-10 bg-slate-50 rounded-2xl border border-slate-100"><MessageSquare className="w-8 h-8 text-slate-400 mx-auto mb-2" /><p className="text-xs text-slate-500">{t('businessDetail.noReviewsBeFirst')}</p></div>
                )}
              </div>

            </div>

            {/* Coluna Lateral (Direita) */}
            <div className="space-y-6">
              
              {/* CTA Reserva Card */}
              <div className="bg-gradient-to-br from-purple-600 to-indigo-600 p-6 sm:p-8 rounded-3xl text-white shadow-xl relative overflow-hidden">
                <div className="absolute -right-10 -bottom-10 w-32 h-32 bg-white/10 rounded-full blur-2xl" />
                <h3 className="text-xl font-black mb-2 relative z-10">{t('businessDetail.bookServiceCtaTitle')}</h3>
                <p className="text-xs text-purple-100 mb-6 relative z-10">{t('businessDetail.bookServiceCtaDesc')}</p>
                <button onClick={(e) => { e.preventDefault(); document.getElementById("booking-section")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} className="w-full py-4 bg-white text-slate-900 hover:bg-slate-50 rounded-2xl text-sm font-black uppercase tracking-wider shadow-lg transition-all flex justify-center items-center gap-2 relative z-10">
                  <Calendar className="w-5 h-5" /> {t('businessDetail.reserveNowBtn')}
                </button>
              </div>

              {/* Informações */}
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/60 shadow-sm space-y-5">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider mb-2">{t('businessDetail.infoTitle')}</h3>
                
                {(businessHours || []).length > 0 && (
                  <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 mb-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Clock className="w-4 h-4 text-slate-500" />
                      <h4 className="font-bold text-sm text-slate-800">{t('businessDetail.hoursTitle')}</h4>
                    </div>
                    <div className="space-y-2 text-xs">
                      {((Array.isArray(t('businessDetail.weekdays', { returnObjects: true })) ? t('businessDetail.weekdays', { returnObjects: true }) : ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']) as string[]).map((day, idx) => {
                        const h = (businessHours || []).find(bh => bh.weekday === idx);
                        if (!h) return null;
                        return (
                          <div key={idx} className="flex justify-between items-center py-1 border-b border-slate-100/50 last:border-0">
                            <span className="font-bold text-slate-600">{day}</span>
                            <span className={h.is_closed ? "text-rose-500 font-bold" : "text-slate-500 font-mono"}>
                              {h.is_closed ? t('businessDetail.closedDay') : `${h.open_time?.substring(0,5)} - ${h.close_time?.substring(0,5)}`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                
                {(() => {
                  const hasCoords = business.latitude && business.longitude;
                  const fullAddress = `${business.address || ''} ${business.door_number || ''}, ${business.postal_code || ''} ${business.city || ''}`.trim();
                  
                  const directionsUrl = hasCoords
                    ? `https://www.google.com/maps/dir/?api=1&destination=${business.latitude},${business.longitude}`
                    : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fullAddress)}`;

                  const streetViewUrl = hasCoords
                    ? `https://www.google.com/maps?layer=c&cbll=${business.latitude},${business.longitude}`
                    : `https://www.google.com/maps?layer=c&q=${encodeURIComponent(fullAddress)}`;

                  return (
                    <div className="flex flex-col gap-4 text-sm bg-slate-50 p-4 rounded-xl border border-slate-100">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex gap-3">
                          <MapPin className="w-5 h-5 text-purple-600 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold text-slate-900 block">{business.city}</span>
                            <span className="text-slate-600 text-xs block mt-0.5">{fullAddress}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <a 
                          href={directionsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 shadow-sm"
                        >
                          {t('businessDetail.directionsBtn')}
                        </a>
                        <a 
                          href={streetViewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 border border-slate-200 shadow-sm"
                        >
                          {t('businessDetail.streetViewBtn')}
                        </a>
                      </div>
                    </div>
                  );
                })()}

                <div className="flex items-center gap-3 text-sm">
                  <Phone className="w-5 h-5 text-slate-400 shrink-0" />
                  <a href={`tel:${business.phone}`} className="font-bold text-slate-700 hover:text-purple-600">{business.phone}</a>
                </div>

                {/* BOTÕES DE CONTACTO RÁPIDOS */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <button 
                    onClick={() => window.dispatchEvent(new Event('open-glamzo-chat'))}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition mb-3"
                  >
                    <div className={`w-2.5 h-2.5 rounded-full ${isStoreOnline ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-slate-400'}`}></div>
                    {t('businessDetail.chatWithShopBtn')}
                  </button>
                  <a 
                    href={business.whatsapp || `https://wa.me/${(business.phone || '').replace(/[^0-9]/g, '')}`} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="flex items-center justify-center gap-2 w-full py-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold transition-all"
                  >
                    <MessageSquare className="w-4 h-4 fill-emerald-600" />
                    {t('businessDetail.whatsappBtn')}
                  </a>
                  {business.website && (
                    <a href={business.website} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 w-full py-3 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-bold transition-all">
                      <Globe className="w-4 h-4 text-purple-600" />
                      {t('businessDetail.visitWebsiteBtn')}
                    </a>
                  )}
                </div>
              </div>

            </div>
          </div>
        </div>

        {/* Discreet B2B Store Acquisition Loop */}
        <div className="mt-12 bg-slate-900 text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4 border border-slate-800">
          <div className="text-center sm:text-left">
            <p className="text-xs font-bold uppercase tracking-wider text-purple-300 mb-1">{t('businessDetail.proAcquisitionLabel')}</p>
            <p className="text-sm sm:text-base font-bold text-white">
              {t('businessDetail.proAcquisitionDesc')}
            </p>
          </div>
          <LocalizedLink
            to="/partner"
            className="shrink-0 bg-white hover:bg-slate-100 text-slate-900 font-black text-xs sm:text-sm px-5 py-3 rounded-xl transition-colors"
          >
            {t('businessDetail.proAcquisitionCta')} →
          </LocalizedLink>
        </div>
      </div>

      {bookingOpen && (
        <ErrorBoundary>
          <BookingModal
            isOpen={bookingOpen}
            onClose={() => setBookingOpen(false)}
            business={business}
            services={services}
            user={user}
            profile={profile}
            initialSelectedService={selectedService}
          />
        </ErrorBoundary>
      )}
    </>
  );
}


