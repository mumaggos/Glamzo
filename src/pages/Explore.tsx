import { LocalizedLink } from '../components/LocalizedLink';
import { Image } from "../components/Image";
import SeoHead from '../components/SeoHead';
import React, { useState, useEffect } from "react";
import { useSearchParams, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "../lib/supabase";
import { Business, Review } from "../types";
import { fetchAllReviews } from "../utils/reviewsHelper";
import { calculateDistanceInKm, getCoordinatesForCity } from "../utils/geoData";
import { MAIN_CATEGORIES, SUBCATEGORIES_BY_MAIN } from "../utils/categoriesData";
import { useAuth } from "../hooks/useAuth";
import { toggleFavorite, fetchCustomerFavorites } from "../utils/marketingHelper";
import {
  Search, MapPin, Grid, Compass, Star, SlidersHorizontal, Sliders, CheckCircle2,
  Loader2, X, Navigation, List, Map as MapIcon, Heart, Sparkles, ArrowRight, Store
} from "lucide-react";
import { APIProvider, Map, Marker } from "@vis.gl/react-google-maps";
import { useLocalizedNavigate } from '../hooks/useLocalizedNavigate';
// Removed obsolete local calculations

const getCategoryDisplayName = (name: string, t: any) => { return t(`categories.${name}`, { defaultValue: name }); };

// Marcador Oficial Glamzo no Mapa
const getCustomMarkerIcon = (rating: number, isHovered: boolean = false) => {
  const finalRating = rating > 0 ? rating : 5.0;
  const ratingText = `${finalRating.toFixed(1)}`;
  const bgColor = isHovered ? "#0f172a" : "#9333ea"; 
  const textColor = "#ffffff";
  const scale = isHovered ? 1.15 : 1;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${40 * scale}" height="${50 * scale}" viewBox="0 0 40 50">
      <g>
        <path d="M20 0C8.954 0 0 8.954 0 20c0 15 20 30 20 30s20-15 20-30C40 8.954 31.046 0 20 0z" fill="${bgColor}" stroke="#ffffff" stroke-width="2"/>
        <text x="20" y="21" fill="${textColor}" font-size="12px" font-family="Outfit, system-ui, sans-serif" font-weight="900" text-anchor="middle">
          ${ratingText}
        </text>
        <text x="20" y="28" fill="${textColor}" font-size="7px" font-family="Outfit, system-ui, sans-serif" font-weight="bold" text-anchor="middle">
          ★
        </text>
      </g>
    </svg>
  `;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg.trim())}`;
};

const mapStyles = [
  { featureType: "poi", elementType: "all", stylers: [{ visibility: "off" }] },
  { featureType: "transit", elementType: "all", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "labels.icon", stylers: [{ visibility: "off" }] }
];


function calculateImmediateSlots(shopId: string, hoursData: any[], bookingsData: any[]) {
  if (!hoursData) return [];
  const shopHours = hoursData.find((h: any) => h.business_id === shopId);
  if (!shopHours || shopHours.is_closed) return [];

  const now = new Date();
  
  const [openHourStr, openMinuteStr] = (shopHours.open_time || "09:00").split(':');
  const openHour = parseInt(openHourStr, 10);
  const openMinute = parseInt(openMinuteStr, 10);
  const openTotalMins = openHour * 60 + openMinute;

  let currentHour = now.getHours();
  let currentMinute = now.getMinutes();
  let startMinuteRounded = currentMinute < 30 ? 30 : 0;
  let startHourRounded = currentHour;
  if (startMinuteRounded === 0) startHourRounded += 1;
  
  let startTotalMins = startHourRounded * 60 + startMinuteRounded;
  
  if (startTotalMins < openTotalMins) {
    startTotalMins = openTotalMins;
  }

  const [closeHourStr, closeMinuteStr] = (shopHours.close_time || "19:00").split(':');
  const closeTotalMins = parseInt(closeHourStr, 10) * 60 + parseInt(closeMinuteStr, 10);

  const shopBookings = bookingsData.filter((b: any) => b.business_id === shopId);

  const slots = [];
  let currentSlotMins = startTotalMins;

  while (currentSlotMins + 30 <= closeTotalMins) {
    const sHour = Math.floor(currentSlotMins / 60);
    const sMin = currentSlotMins % 60;
    const timeStr = `${sHour.toString().padStart(2, '0')}:${sMin.toString().padStart(2, '0')}`;
    
    const slotStartMins = currentSlotMins;
    const slotEndMins = currentSlotMins + 30;

    let isAvailable = true;
    for (const b of shopBookings) {
      if (!b.start_time || !b.end_time) continue;
      const [bStartH, bStartM] = b.start_time.split(':');
      const bStartMins = parseInt(bStartH, 10) * 60 + parseInt(bStartM, 10);
      const [bEndH, bEndM] = b.end_time.split(':');
      const bEndMins = parseInt(bEndH, 10) * 60 + parseInt(bEndM, 10);

      if (slotStartMins < bEndMins && slotEndMins > bStartMins) {
        isAvailable = false;
        break;
      }
    }

    if (isAvailable) {
      slots.push(timeStr);
    }

    currentSlotMins += 30;
  }

  return slots.slice(0, 3);
}

export default function Explore() {
  const { t, i18n } = useTranslation();
  const currentLangCode = (i18n.language || 'pt').split('-')[0].toLowerCase();
  const { user } = useAuth();
  const navigate = useLocalizedNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewModeMobile, setViewModeMobile] = useState<"list" | "map">("list");
  const [viewLayout, setViewLayout] = useState<"list" | "grid">("list");
  const [searchRadius, setSearchRadius] = useState<number | null>(null);
  
  const [businesses, setBusinesses] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [userFavorites, setUserFavorites] = useState<string[]>([]);
  const [promotions, setPromotions] = useState<Record<string, { is_promoted: boolean }>>({});
  

  const [hoveredShopId, setHoveredShopId] = useState<string | null>(null);
  const [clickedPinId, setClickedPinId] = useState<string | null>(null);
  const { categorySlug, citySlug } = useParams<{ categorySlug?: string; citySlug?: string }>();

  // Helper to map URL slug to internal category ID
  const mapSlugToCategory = (slug?: string) => {
    if (!slug) return "All";
    const s = slug.toLowerCase();
    if (s === "cabeleireiro" || s === "barbearia" || s === "cabelo") return "Cabelo & Barbearia";
    if (s === "nails" || s === "manicure" || s === "unhas") return "Nails & Beauty";
    if (s === "estetica") return "Estética";
    if (s === "massagem" || s === "wellness" || s === "spa") return "Wellness";
    if (s === "domicilio") return "Ao domicílio";
    if (s === "noivas" || s === "eventos") return "Noivas & Eventos";
    return "All";
  };

  const initialCategory = categorySlug ? mapSlugToCategory(categorySlug) : (searchParams.get("category") || "All");
  const initialCity = citySlug ? citySlug.charAt(0).toUpperCase() + citySlug.slice(1).toLowerCase() : (searchParams.get("city") || "");

  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");
  const [localSearchQuery, setLocalSearchQuery] = useState(searchParams.get("q") || "");
  const [searchLocation, setSearchLocation] = useState(initialCity);
  const [localSearchLocation, setLocalSearchLocation] = useState(initialCity);

  useEffect(() => {
    const handler = setTimeout(() => {
      setSearchQuery(localSearchQuery);
      setSearchLocation(localSearchLocation);
    }, 800);
    return () => clearTimeout(handler);
  }, [localSearchQuery, localSearchLocation]);

  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>(searchParams.get("subcategory") || "All");
  const [userCoords, setUserCoords] = useState<{ latitude: number; longitude: number; } | null>(null);
  const [geoLocating, setGeoLocating] = useState(false);
  const [mapZoom, setMapZoom] = useState<number>(6);
  const [mapCenter, setMapCenter] = useState<{lat: number, lng: number} | null>(null);
  const [useNearMe, setUseNearMe] = useState(searchParams.get("nearMe") === "true");
  const [mapBounds, setMapBounds] = useState<any>(null);
  const [sortBy, setSortBy] = useState<string>("recomendados"); // recomendados, distancia, preco_asc, rating
  const [abertoAgora, setAbertoAgora] = useState(false);
  const [minimo4Estrelas, setMinimo4Estrelas] = useState(false);
  const [queryLimit, setQueryLimit] = useState(12);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    if (navigator.geolocation) {
      setGeoLocating(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
          setGeoLocating(false);
          // Only auto-enable nearMe if there is NO city route slug or explicit location query
          if (!citySlug && !searchParams.get("city") && !searchParams.get("loc") && !searchParams.get("nearMe")) {
             setLocalSearchLocation(t('home.nearMe'));
             setUseNearMe(true);
          }
        },
        () => {
          setGeoLocating(false);
        }
      );
    }
  }, [citySlug, searchParams, t]);

  const fetchExploreData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [bizRes, analyticsRes, servRes, realRev, hoursRes, bookingsRes] = await Promise.all([
        supabase.from("businesses").select("*").eq("status", "active").in("subscription_status", ["active", "trialing"]).limit(queryLimit),
        supabase.rpc("get_explore_shops_with_analytics"),
        supabase.from("services").select("*").eq("is_active", true),
        fetchAllReviews(),
        supabase.from('business_hours').select('*'),
        supabase.from('bookings').select('business_id, start_time, end_time, booking_date').gte('booking_date', new Date().toISOString().split('T')[0])
      ]);
      
      const nowFilter = new Date();
      let baseBiz = (bizRes.data || []).filter((b: any) => {
        const isActive = b.subscription_status === 'active';
        const isValidTrial = b.subscription_status === 'trialing' && b.trial_ends_at && new Date(b.trial_ends_at) > nowFilter;
        return (isActive || isValidTrial) && b.public_page_enabled !== false;
      });
      let analyticsData = analyticsRes.data || [];
      
      let loadedBiz = baseBiz.map(b => {
        const stats = analyticsData.find((a: any) => a.shop_id === b.id) || {};
        return {
           ...b,
           is_new: stats.is_new || false,
           is_popular: stats.is_popular || false,
           is_top_rated: stats.is_top_rated || false,
           available_slots: calculateImmediateSlots(b.id, hoursRes.data || [], bookingsRes.data || [])
        };
      });
      let loadedServices = servRes.data || [];
      let loadedReviews = realRev || [];
      
      
      setBusinesses(loadedBiz);
      setServices(loadedServices);
      setReviews(loadedReviews || []);
      
      
      const promoMap: Record<string, { is_promoted: boolean }> = {};
      const now = Date.now();
      loadedBiz.forEach((b) => {
        const isPromoted = !!b.is_promoted;
        const endsAt = b.promotion_ends_at;
        promoMap[b.id] = { is_promoted: isPromoted && (!endsAt || new Date(endsAt).getTime() > now) };
      });
      setPromotions(promoMap);
      
    } catch (err: any) {
      setErrorMsg(t('explore.failLoadDirectory'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExploreData();
  }, [queryLimit]);

  useEffect(() => {
    if (user?.id) fetchCustomerFavorites(user.id).then(setUserFavorites);
    else setUserFavorites([]);
  }, [user]);

  const handleToggleFavorite = async (businessId: string) => {
    if (!user) {
      alert(t('explore.loginToSaveFav'));
      return;
    }
    const isNowFav = await toggleFavorite(user.id, businessId);
    setUserFavorites((prev) => isNowFav ? [...prev, businessId] : prev.filter((id) => id !== businessId));
  };

  useEffect(() => {
    const params: Record<string, string> = {};
    if (searchQuery.trim()) params.q = searchQuery.trim();
    if (!citySlug && searchLocation.trim() && !useNearMe) params.city = searchLocation.trim();
    if (!categorySlug && selectedCategory !== "All") params.category = selectedCategory;
    if (selectedSubcategory !== "All") params.subcategory = selectedSubcategory;
    if (!citySlug && useNearMe) params.nearMe = "true";
    setSearchParams(params, { replace: true });
  }, [searchQuery, searchLocation, selectedCategory, selectedSubcategory, useNearMe, citySlug, categorySlug]);

  useEffect(() => {
    if (userCoords && (useNearMe || searchRadius !== null)) {
      setMapCenter({ lat: userCoords.latitude, lng: userCoords.longitude });
      if (searchRadius) {
        if (searchRadius <= 5) setMapZoom(12);
        else if (searchRadius <= 10) setMapZoom(11);
        else if (searchRadius <= 25) setMapZoom(10);
        else setMapZoom(9);
      } else {
        setMapZoom(12);
      }
    } else if (businesses.length > 0) {
      const lats = businesses.map(b => b.latitude ?? getCoordinatesForCity(b.district, b.city).latitude).filter(l => l !== undefined && l !== null);
      const lngs = businesses.map(b => b.longitude ?? getCoordinatesForCity(b.district, b.city).longitude).filter(l => l !== undefined && l !== null);
      if (lats.length > 0 && lngs.length > 0) {
        const minLat = Math.min(...lats);
        const maxLat = Math.max(...lats);
        const minLng = Math.min(...lngs);
        const maxLng = Math.max(...lngs);
        
        const centerLat = (minLat + maxLat) / 2;
        const centerLng = (minLng + maxLng) / 2;
        
        const maxDiff = Math.max(maxLat - minLat, maxLng - minLng);
        let zoom = 6;
        if (maxDiff < 0.05) zoom = 13;
        else if (maxDiff < 0.1) zoom = 12;
        else if (maxDiff < 0.5) zoom = 11;
        else if (maxDiff < 1) zoom = 9;
        else if (maxDiff < 2) zoom = 8;
        else if (maxDiff < 5) zoom = 7;
        
        setMapCenter({ lat: centerLat, lng: centerLng });
        setMapZoom(zoom);
      } else if (userCoords) {
        setMapCenter({ lat: userCoords.latitude, lng: userCoords.longitude });
        setMapZoom(6);
      }
    }
  }, [searchRadius, userCoords, businesses, useNearMe]);

  const handleNearMeToggle = () => {
    if (useNearMe) {
      setUseNearMe(false);
      setLocalSearchLocation("");
    } else {
      if (!userCoords && navigator.geolocation) {
        setGeoLocating(true);
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setUserCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
            setLocalSearchLocation(t('home.nearMe'));
            setUseNearMe(true);
            setGeoLocating(false);
          },
          () => {
            alert(t('explore.enableLocation'));
            setGeoLocating(false);
          }
        );
      } else if (userCoords) {
        setLocalSearchLocation(t('home.nearMe'));
        setUseNearMe(true);
      }
    }
  };

  const handleClearFilters = () => {
    setLocalSearchQuery(""); setSearchQuery("");
    setLocalSearchLocation(""); setSearchLocation("");
    setUseNearMe(false); setUserCoords(null);
    setSelectedCategory("All");
    setSortBy("recomendados");
    setAbertoAgora(false);
    setMinimo4Estrelas(false);
    setQueryLimit(12);
  };

  const processedBusinesses = businesses.map((b) => {
    const lat = b.latitude ?? getCoordinatesForCity(b.district, b.city).latitude;
    const lng = b.longitude ?? getCoordinatesForCity(b.district, b.city).longitude;
    let distance: number | null = null;
    if (userCoords) {
      distance = calculateDistanceInKm(userCoords.latitude, userCoords.longitude, lat, lng);
    }
    const bizReviews = reviews.filter((r) => r.business_id === b.id);
    let rating = bizReviews.length > 0 ? bizReviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / bizReviews.length : 0;
    let reviewsCount = bizReviews.length;
    const bServices = services.filter((s) => s.business_id === b.id);
    let realStartPrice = 0;
    let hasRealPromotion = !!promotions[b.id]?.is_promoted || !!b.is_promoted;
    
    // Simplification for the rewrite
    const isOpenNow = true; 
    const isPremiumVal = !!b.is_premium || (rating >= 4.5 && reviewsCount >= 1 && b.is_verified);
    const is_top_rated = rating >= 4.7 && reviewsCount > 0;
    const is_new = b.created_at ? (new Date().getTime() - new Date(b.created_at).getTime()) / (1000 * 3600 * 24) < 30 : false;
    return { ...b, lat, lng, distance, rating, reviewsCount, startPrice: realStartPrice, isOpenNow, is_promoted: hasRealPromotion, is_premium: isPremiumVal, is_top_rated, is_new };
  });

    const filteredBusinesses = processedBusinesses.filter((b) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = (b.name || "").toLowerCase().includes(q);
      const matchCat = (b.category || "").toLowerCase().includes(q);
      const matchServices = services.some(s => {
        if (!s || s.business_id !== b.id) return false;
        const sName = s.name || "";
        return sName.toLowerCase().includes(q);
      });
      if (!matchName && !matchCat && !matchServices) return false;
    }
    if (searchRadius !== null && b.distance !== null && b.distance > searchRadius) {
      return false;
    }
    if (searchLocation.trim() && !useNearMe) {
      const locQ = searchLocation.toLowerCase().trim();
      const matchCity = (b.city || "").toLowerCase().includes(locQ);
      const matchDist = (b.district || "").toLowerCase().includes(locQ);
      const matchAddress = (b.address || "").toLowerCase().includes(locQ);
      if (!matchCity && !matchDist && !matchAddress) return false;
    }
    
    // Bounds filtering
    if (searchRadius !== null) {
      if (mapBounds) {
        const lat = b.lat;
        const lng = b.lng;
        if (lat < mapBounds.south || lat > mapBounds.north || lng < mapBounds.west || lng > mapBounds.east) {
          return false;
        }
      } else if (useNearMe && userCoords && b.distance !== null) {
        // fallback to radius if no map bounds
        if (b.distance > 50) return false; // expanded default to 50km
      }
    }

    if (selectedCategory !== "All" && b.category !== selectedCategory) return false;
    if (abertoAgora && !b.isOpenNow) return false;
    if (minimo4Estrelas && b.rating < 4) return false;

    return true;
  });

  const sortedBusinesses = [...filteredBusinesses].sort((x, y) => {
    if (sortBy === 'distancia' && x.distance !== null && y.distance !== null) return x.distance - y.distance;
    if (sortBy === 'preco_asc') return x.startPrice - y.startPrice;
    if (sortBy === 'rating') return y.rating - x.rating;
    
    // Recomendados
    if (x.is_promoted && !y.is_promoted) return -1;
    if (!x.is_promoted && y.is_promoted) return 1;
    if (x.distance !== null && y.distance !== null && useNearMe) return x.distance - y.distance;
    if (x.is_verified && !y.is_verified) return -1;
    if (!x.is_verified && y.is_verified) return 1;
    return y.rating - x.rating;
  });

  const paginatedBusinesses = sortedBusinesses;
  const mapApiKey = import.meta.env.VITE_GOOGLE_MAPS_PLATFORM_KEY || "AIzaSyAFrWnn99CMO62Tn4QBanzYMItXnuZbhGg";

  
  const renderBusinessCard = (b: any, viewMode: 'list' | 'grid' = 'list') => {
    const isHighlighted = clickedPinId === b.id || hoveredShopId === b.id;
    
    // Social Proof Badge Logic (Mock)
    let badge = null;
    if (b.is_top_rated) {
      badge = <span className="bg-[#0f172a] text-white text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-md shadow-lg flex items-center gap-1"><Star className="w-3 h-3 fill-amber-400 text-amber-400"/> {t('explore.topRated')}</span>;
    } else if (b.is_popular) {
      badge = <span className="bg-rose-500 text-white text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-md shadow-lg flex items-center gap-1">{t('explore.highlyDemanded')}</span>;
    } else if (b.is_new) {
      badge = <span className="bg-emerald-500 text-white text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-md shadow-lg flex items-center gap-1"><CheckCircle2 className="w-3 h-3"/> {t('explore.newShop')}</span>;
    }
    
    const isGrid = viewMode === 'grid';
    // Use slots directly from the RPC response
    const availableSlots = Array.isArray(b.available_slots) ? b.available_slots : [];

    return (
      <LocalizedLink key={b.id}
         to={`/${b.slug}`}
         id={`shop-card-${b.id}`}
        onMouseEnter={() => setHoveredShopId(b.id)}
        onMouseLeave={() => setHoveredShopId(null)}
        className={`group flex ${viewMode === 'list' ? 'flex-col sm:flex-row' : 'flex-col'} w-full cursor-pointer bg-white rounded-2xl overflow-hidden transition-all font-['Inter'] ${isHighlighted ? 'ring-2 ring-purple-600 shadow-xl scale-[1.02] z-10' : 'border border-slate-100 shadow-sm hover:shadow-md'}`}
      >
        <div className={`relative ${viewMode === 'list' ? 'w-full sm:w-2/5 aspect-[16/10] sm:aspect-[4/3]' : 'w-full aspect-[16/10]'} bg-slate-100 shrink-0`}>
          <Image fill 
            src={b.cover_url || "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&q=80&w=600"} 
            alt={b.name}  
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" 
          />
          <div className="absolute top-3 left-3 flex flex-col gap-1.5 items-start">
            {b.is_promoted && (
              <span className="bg-white text-[#0f172a] text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-md shadow-lg">{t('explore.featured')}</span>
            )}
            {badge}
          </div>
          <button onClick={(e) => { e.preventDefault(); handleToggleFavorite(b.id); }} aria-label={userFavorites.includes(b.id) ? t('explore.removeFav') : t('explore.addFav')} className="absolute top-3 right-3 p-1.5 rounded-full text-white hover:scale-110 transition-transform drop-shadow-md z-10">
            <Heart className={`w-6 h-6 stroke-[1.5] transition-colors ${userFavorites.includes(b.id) ? "fill-rose-500 stroke-rose-500" : "fill-black/20 stroke-white"}`} />
          </button>
        </div>
        <div className={`p-4 flex flex-col gap-1.5 flex-1 ${viewMode === 'grid' ? 'justify-between' : 'justify-center'}`}>
          <div className="flex justify-between items-start">
            <h3 className="font-bold text-[#0f172a] text-base line-clamp-1 font-['Outfit']">{b.name}</h3>
            <div className="flex items-center gap-1 text-sm font-semibold text-[#0f172a] shrink-0">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>{b.rating > 0 ? b.rating.toFixed(1) : t('explore.new')}</span>
            </div>
          </div>
          <p className="text-xs font-medium text-purple-600 truncate">{t(`categories.${b.category}`, { defaultValue: b.category })}</p>
          <p className="text-xs text-slate-500 truncate">{b.city} {b.distance && `(${b.distance.toFixed(1)}km)`}</p>
          {viewMode === 'list' && b.description && (
            <p className="text-xs text-slate-400 mt-1 line-clamp-2">{b.description}</p>
          )}
          
          {/* Instant Booking Slots */}
          <div className="mt-3 pt-3 border-t border-slate-100 flex gap-2 overflow-x-auto no-scrollbar">
             {loading ? (
                <div className="flex gap-2 w-full animate-pulse">
                  <div className="h-7 bg-slate-200 rounded-lg w-14"></div>
                  <div className="h-7 bg-slate-200 rounded-lg w-14"></div>
                  <div className="h-7 bg-slate-200 rounded-lg w-14"></div>
                </div>
             ) : availableSlots.length > 0 ? (
                availableSlots.slice(0, 4).map((slot: any, idx: number) => {
                  const slotTime = typeof slot === 'string' ? slot : slot.time;
                  // If the RPC doesn't return dates, we can omit it or use today's date placeholder
                  const slotDate = typeof slot === 'string' ? new Date().toISOString().split('T')[0] : slot.date;
                  return (
                    <button key={idx} onClick={(e) => { e.preventDefault(); navigate(`/${b.slug}?date=${slotDate}&time=${slotTime}`); }} className="shrink-0 px-3 py-1.5 bg-slate-50 hover:bg-purple-50 text-slate-700 hover:text-purple-700 border border-slate-200 hover:border-purple-200 rounded-lg text-[11px] font-bold transition-colors">
                      {slotTime}
                    </button>
                  );
                })
             ) : (
                <span className="text-[11px] text-slate-500 font-medium py-1.5">{t('explore.noSlots')}</span>
             )}
          </div>
        </div>
      </LocalizedLink>
    );
  };



  const langPrefix = currentLangCode === 'pt' ? '' : `/${currentLangCode}`;

  const breadcrumbElements: any[] = [
    {
      "@type": "ListItem",
      "position": 1,
      "name": "Glamzo",
      "item": `https://www.glamzo.pt${langPrefix || '/'}`
    },
    {
      "@type": "ListItem",
      "position": 2,
      "name": t('explore.breadcrumbExplore', 'Explorar'),
      "item": `https://www.glamzo.pt${langPrefix}/explore`
    }
  ];

  let seoTitle = `${t('explore.exploreTitle')} | ${t('explore.seoTitleSuffix')}`;
  let seoDesc = t('explore.seoDesc');
  let seoH1 = t('explore.exploreTitle');

  if (categorySlug && citySlug) {
    const catName = getCategoryDisplayName(mapSlugToCategory(categorySlug), t);
    seoTitle = t('explore.catCitySeoTitle', { cat: catName, city: initialCity });
    seoDesc = t('explore.catCitySeoDesc', { cat: catName, city: initialCity });
    seoH1 = `${catName} — ${initialCity}`;
    breadcrumbElements.push({
      "@type": "ListItem",
      "position": 3,
      "name": seoH1,
      "item": `https://www.glamzo.pt${langPrefix}/explore/${citySlug}/${categorySlug}`
    });
  } else if (categorySlug) {
    const catName = getCategoryDisplayName(mapSlugToCategory(categorySlug), t);
    seoTitle = t('explore.catSeoTitle', { cat: catName });
    seoDesc = t('explore.catSeoDesc', { cat: catName });
    seoH1 = `${catName}`;
    breadcrumbElements.push({
      "@type": "ListItem",
      "position": 3,
      "name": seoH1,
      "item": `https://www.glamzo.pt${langPrefix}/categoria/${categorySlug}`
    });
  } else if (citySlug) {
    seoTitle = t('explore.citySeoTitle', { city: initialCity });
    seoDesc = t('explore.citySeoDesc', { city: initialCity });
    seoH1 = t('explore.citySeoH1', { city: initialCity });
    breadcrumbElements.push({
      "@type": "ListItem",
      "position": 3,
      "name": initialCity,
      "item": `https://www.glamzo.pt${langPrefix}/explore/${citySlug}`
    });
  }

  const exploreGraph: any[] = [
    {
      "@type": "BreadcrumbList",
      "itemListElement": breadcrumbElements
    }
  ];

  if (sortedBusinesses.length > 0) {
    exploreGraph.push({
      "@type": "ItemList",
      "name": seoH1,
      "numberOfItems": sortedBusinesses.length,
      "itemListElement": sortedBusinesses.slice(0, 20).map((b: any, idx: number) => ({
        "@type": "ListItem",
        "position": idx + 1,
        "name": b.name,
        "url": `https://www.glamzo.pt${langPrefix}/${b.slug}`
      }))
    });
  }

  const exploreSchema = {
    "@context": "https://schema.org",
    "@graph": exploreGraph
  };

  return (
    <div className="min-h-[100vh] font-sans flex flex-col bg-slate-50">
      <SeoHead 
        title={seoTitle} 
        description={seoDesc} 
        schema={exploreSchema}
        noindex={Boolean((citySlug || categorySlug) && !loading && sortedBusinesses.length === 0)}
      />
      {/* Barra de Filtros Topo */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-[1600px] mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4 flex-1 overflow-x-auto custom-scrollbar pb-1">
            <button onClick={() => setSelectedCategory("All")} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${selectedCategory === "All" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{t('explore.all')}</button>
            {MAIN_CATEGORIES.map((cat) => (
              <button key={cat.id} onClick={() => setSelectedCategory(cat.id)} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${selectedCategory === cat.id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{getCategoryDisplayName(cat.name, t)}</button>
            ))}
          </div>
          <div className="ml-4 pl-4 border-l border-slate-200 hidden md:flex items-center gap-3">
             <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input type="text" value={localSearchQuery} onChange={(e) => setLocalSearchQuery(e.target.value)} placeholder={t('explore.searchStore')} className="pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-purple-500" />
             </div>
             <div className="hidden lg:flex items-center gap-2">
      <select value={searchRadius !== null ? searchRadius.toString() : ""} onChange={(e) => setSearchRadius(e.target.value ? Number(e.target.value) : null)} className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 outline-none focus:border-purple-500">
        <option value="">{t('explore.radiusAll')}</option>
        <option value="5">{t('explore.radius5')}</option>
        <option value="10">{t('explore.radius10')}</option>
        <option value="25">{t('explore.radius25')}</option>
        <option value="50">{t('explore.radius50')}</option>
      </select>
      <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 outline-none focus:border-purple-500">
        <option value="recomendados">{t('explore.sortRecommended')}</option>
        <option value="distancia">{t('explore.sortDistance')}</option>
        <option value="preco_asc">{t('explore.sortPriceAsc')}</option>
        <option value="rating">{t('explore.sortRating')}</option>
      </select>
      <button onClick={() => setAbertoAgora(!abertoAgora)} className={`px-3 py-2 rounded-lg text-xs font-bold transition-colors ${abertoAgora ? 'bg-purple-100 text-purple-700 border border-purple-200' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
        {t('explore.openNow')}
      </button>
      <button onClick={() => setMinimo4Estrelas(!minimo4Estrelas)} className={`px-3 py-2 rounded-lg text-xs font-bold transition-colors ${minimo4Estrelas ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
        {t('explore.only4Stars')}
      </button>
   </div>
   <button onClick={() => setIsDrawerOpen(true)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors lg:ml-2">
     <SlidersHorizontal className="w-4 h-4" /> {t('explore.filters')}
   </button>
          </div>
          <div className="md:hidden ml-2 flex items-center">
             <button onClick={() => setIsDrawerOpen(true)} className="p-2 bg-slate-100 rounded-lg text-slate-700">
               <SlidersHorizontal className="w-5 h-5" />
             </button>
          </div>
        </div>
      </div>

      <div className="flex-1 flex w-full relative">
        {/* Lado Esquerdo - Lista (Mostrado em Mobile se list, Desktop sempre) */}
        <div className={`w-full lg:w-[55%] xl:w-[50%] flex-col h-[calc(100vh-65px)] overflow-y-auto custom-scrollbar bg-slate-50 p-4 lg:p-6 ${viewModeMobile === 'map' ? 'hidden lg:flex' : 'flex'}`}>
           <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h1 className="text-xl font-black text-slate-900 font-['Outfit']">{seoH1} <span className="text-slate-400 font-bold text-base">({sortedBusinesses.length})</span></h1>
              
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1 shadow-sm">
                  <button onClick={() => setViewLayout('list')} className={`p-1.5 rounded-md transition-colors ${viewLayout === 'list' ? 'bg-slate-100 text-slate-900' : 'text-slate-400 hover:text-slate-600'}`}>
                    <List className="w-4 h-4" />
                  </button>
                  <button onClick={() => setViewLayout('grid')} className={`p-1.5 rounded-md transition-colors ${viewLayout === 'grid' ? 'bg-slate-100 text-slate-900' : 'text-slate-400 hover:text-slate-600'}`}>
                    <Grid className="w-4 h-4" />
                  </button>
                </div>
              </div>
           </div>

           {/* B2B Salon Acquisition Callout */}
           <div className="mb-4 bg-gradient-to-r from-purple-900 via-indigo-900 to-purple-950 text-white rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-purple-800/40">
             <div className="flex items-center gap-3">
               <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                 <Store className="w-4 h-4 text-purple-200" />
               </div>
               <div>
                 <h3 className="text-xs sm:text-sm font-black tracking-tight text-white">{t('explore.partnerCalloutTitle')}</h3>
                 <p className="text-[11px] sm:text-xs text-purple-200">{t('explore.partnerCalloutDesc')}</p>
               </div>
             </div>
             <LocalizedLink
               to="/partner"
               className="inline-flex items-center justify-center px-3.5 py-1.5 bg-white text-purple-900 hover:bg-purple-50 rounded-xl text-xs font-black tracking-wide shrink-0 transition-transform active:scale-95 shadow-sm"
             >
               <span>{t('explore.partnerCalloutCta')}</span>
               <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
             </LocalizedLink>
           </div>
           
           {loading ? (
              <div className="flex flex-col items-center justify-center flex-1 py-20">
                <Loader2 className="w-8 h-8 text-purple-600 animate-spin mb-4" />
                <p className="text-sm font-medium text-slate-500">{t('explore.loadingShops')}</p>
              </div>
            ) : sortedBusinesses.length > 0 ? (
              <>
                <div className={viewLayout === 'list' ? "flex flex-col gap-4" : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"}>
                  {paginatedBusinesses.map((b) => renderBusinessCard(b, viewLayout))}
                </div>
                {sortedBusinesses.length === queryLimit && (
                  <div className="text-center pt-8 pb-12">
                    <button onClick={() => setQueryLimit(queryLimit + 12)} className="px-6 py-3 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 rounded-xl text-xs font-bold transition-colors shadow-sm">
                      {t('explore.loadMore')}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-6 mt-6">
                <div className="bg-white p-8 sm:p-10 border border-slate-200 rounded-3xl text-center flex flex-col items-center">
                  <div className="w-14 h-14 bg-slate-50 rounded-full flex items-center justify-center text-slate-400 mb-4">
                    <Search className="w-7 h-7" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 font-['Outfit']">{t('explore.noShopsFound')}</h2>
                  <p className="text-xs text-slate-500 mt-2 max-w-sm">{t('explore.tryClearFilters')}</p>
                  <button onClick={handleClearFilters} className="mt-5 px-6 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-bold">{t('explore.clearAll')}</button>
                  
                  <div className="mt-7 pt-6 border-t border-slate-100 w-full max-w-md">
                    <div className="bg-purple-50/80 border border-purple-100 rounded-2xl p-4 text-center">
                      <p className="text-xs font-black text-purple-900">{t('explore.noResultsPartnerTitle')}</p>
                      <p className="text-[11px] text-purple-700 mt-1">{t('explore.noResultsPartnerDesc')}</p>
                      <LocalizedLink to="/partner/signup" className="mt-3 inline-flex items-center justify-center px-4 py-1.5 bg-purple-600 text-white rounded-lg text-xs font-bold hover:bg-purple-700 transition-colors shadow-sm">
                        <span>{t('explore.noResultsPartnerCta')}</span>
                        <ArrowRight className="w-3 h-3 ml-1.5" />
                      </LocalizedLink>
                    </div>
                  </div>
                </div>

                {businesses.length > 0 && (
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-800 mb-3 font-['Outfit']">
                      {t('explore.recommendedGlobalTitle', 'Espaços em destaque na rede Glamzo')}
                    </h3>
                    <div className="flex flex-col gap-4">
                      {businesses.slice(0, 6).map((b) => renderBusinessCard(b, 'list'))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* SEO Local Discovery Links */}
            <div className="mt-8 pt-6 border-t border-slate-200/70">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">{t('explore.exploreCitiesTitle', 'Explorar por Cidade')}</p>
              <div className="flex flex-wrap gap-1.5">
                {['lisboa', 'porto', 'madrid', 'paris', 'berlin', 'amsterdam', 'bruxelles', 'antwerpen', 'milano', 'london', 'braga', 'faro'].map((c) => (
                  <LocalizedLink
                    key={c}
                    to={`/explore/${c}`}
                    className="text-[11px] font-semibold text-slate-600 hover:text-purple-700 bg-white border border-slate-200 px-2.5 py-1 rounded-lg capitalize"
                  >
                    {c}
                  </LocalizedLink>
                ))}
              </div>
            </div>
        </div>

        {/* Lado Direito - Mapa (Escondido em Mobile se list, Desktop sempre) */}
        <div className={`w-full lg:w-[45%] xl:w-[50%] lg:h-[calc(100vh-65px)] lg:sticky lg:top-[65px] bg-slate-200 ${viewModeMobile === 'list' ? 'hidden lg:block' : 'block h-[calc(100vh-65px)]'}`}>
           {mapApiKey ? (
             <APIProvider apiKey={mapApiKey} language={currentLangCode} libraries={['places', 'marker']}>
               <Map 
     center={mapCenter || (userCoords ? { lat: userCoords.latitude, lng: userCoords.longitude } : { lat: 39.3999, lng: -8.2245 })} 
     zoom={mapZoom} 
     disableDefaultUI 
     styles={mapStyles} 
     options={{ styles: mapStyles }}
     style={{ width: '100%', height: '100%' }}
     onCameraChanged={(e) => {
        setMapCenter(e.detail.center);
        setMapZoom(e.detail.zoom);
     }}
     onBoundsChanged={(e) => {
       if (e.detail.bounds) {
         setMapBounds(e.detail.bounds);
       }
     }}
  >
                 {userCoords && <Marker position={{ lat: userCoords.latitude, lng: userCoords.longitude }} icon="https://maps.google.com/mapfiles/ms/icons/blue-dot.png" />}
                 {sortedBusinesses.slice(0, 50).map((b) => (
                   <Marker 
     key={b.id} 
     position={{ lat: b.lat, lng: b.lng }} 
     icon={{ url: getCustomMarkerIcon(b.rating, hoveredShopId === b.id || clickedPinId === b.id)}} 
     onClick={() => {
       setClickedPinId(b.id);
       // We can still navigate, but we'll let them click the pin to focus list instead if they prefer. Let's just scroll to list.
       const cardEl = document.getElementById(`shop-card-${b.id}`);
       if (cardEl) {
         cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
       }
     }}
     onMouseOver={() => setHoveredShopId(b.id)}
     onMouseOut={() => setHoveredShopId(null)}
  />
                 ))}
               </Map>
             </APIProvider>
           ) : (
             <div className="flex flex-col items-center justify-center h-full bg-slate-100 text-slate-500 p-8 text-center">
                <MapPin className="w-8 h-8 mb-3 opacity-50" />
                <p className="text-sm font-bold">{t('explore.mapUnavailable')}</p>
                <p className="text-xs mt-1">{t('explore.configureMapApi')}</p>
             </div>
           )}
        </div>
      </div>

      {/* Mobile Floating Toggle Button */}
      <div className="lg:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-40">
         <button 
           onClick={() => setViewModeMobile(viewModeMobile === 'list' ? 'map' : 'list')}
           className="bg-slate-900 text-white px-6 py-3 rounded-full shadow-xl text-xs font-bold flex items-center gap-2 hover:bg-black transition-colors"
         >
           {viewModeMobile === 'list' ? (
             <><MapIcon className="w-4 h-4" /> {t('explore.showMap')}</>
           ) : (
             <><List className="w-4 h-4" /> {t('explore.showList')}</>
           )}
         </button>
      </div>

      {/* Gaveta Mobile para Filtros (Simplificada) */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setIsDrawerOpen(false)} />
          <div className="w-full max-w-sm bg-white h-full shadow-2xl relative flex flex-col animate-slide-in-right font-['Inter']">
            <div className="flex items-center justify-between p-5 border-b border-slate-100">
              <h2 className="font-bold text-slate-900 font-['Outfit']">{t('explore.filters')}</h2>
              <button onClick={() => setIsDrawerOpen(false)} aria-label={t('explore.closeAria', 'Fechar')} className="p-2 bg-slate-100 rounded-full"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
               <div>
                 <label className="block text-xs font-bold text-slate-700 mb-2">{t('explore.location')}</label>
                 <div className="relative mb-2">
                   <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                   <input type="text" value={localSearchLocation} onChange={(e) => setLocalSearchLocation(e.target.value)} placeholder={t('explore.locationPlaceholder')} className="w-full pl-9 pr-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs" />
                 </div>
                 <button onClick={handleNearMeToggle} className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors ${useNearMe ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-700'}`}>
                    <Navigation className="w-4 h-4" /> {t('explore.useMyLocation')}
                 </button>
               </div>
               <div>
      <label className="block text-xs font-bold text-slate-700 mb-2">{t('explore.searchRadius')}</label>
      <select value={searchRadius !== null ? searchRadius.toString() : ""} onChange={(e) => setSearchRadius(e.target.value ? Number(e.target.value) : null)} className="w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-purple-500 mb-4">
        <option value="">{t('explore.radiusAll')}</option>
        <option value="5">{t('explore.radius5')}</option>
        <option value="10">{t('explore.radius10')}</option>
        <option value="25">{t('explore.radius25')}</option>
        <option value="50">{t('explore.radius50')}</option>
      </select>
      <label className="block text-xs font-bold text-slate-700 mb-2">{t('explore.sortOrder')}</label>
      <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-purple-500 mb-4">
        <option value="recomendados">{t('explore.sortRecommended')}</option>
        <option value="distancia">{t('explore.sortDistance')}</option>
        <option value="preco_asc">{t('explore.sortPriceAsc')}</option>
        <option value="rating">{t('explore.sortRating')}</option>
      </select>
      <label className="block text-xs font-bold text-slate-700 mb-2">{t('explore.quickFilters')}</label>
      <div className="flex gap-2">
        <button onClick={() => setAbertoAgora(!abertoAgora)} className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-colors ${abertoAgora ? 'bg-purple-100 text-purple-700 border border-purple-200' : 'bg-slate-50 border border-slate-200 text-slate-700'}`}>
          {t('explore.openNow')}
        </button>
        <button onClick={() => setMinimo4Estrelas(!minimo4Estrelas)} className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-colors ${minimo4Estrelas ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'bg-slate-50 border border-slate-200 text-slate-700'}`}>
          {t('explore.only4Stars')}
        </button>
      </div>
   </div>
</div>
            <div className="p-5 border-t border-slate-100">
               <button onClick={() => setIsDrawerOpen(false)} className="w-full py-3.5 bg-purple-600 text-white rounded-xl text-sm font-bold shadow-md">{t('explore.applyFilters')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
