import React from 'react';
import { LocalizedLink } from './LocalizedLink';
import { Image } from './Image';
import { Heart, Star, Navigation, Tag } from 'lucide-react';
import { formatCurrency } from '../utils/currency';

export const BusinessCard = ({ b, t, currentLangCode }: { b: any, t: any, currentLangCode: string }) => {
  const realRating = Number(b.rating || 0);
  const realReviews = Number(b.reviews_count ?? b.reviews ?? 0);
  const cardImg = b.cover_url || b.logo_url || b.images?.[0] || 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=400&q=80';
  const targetUrl = b.slug ? `/${b.slug}` : `/business/${b.id}`;

  return (
    <LocalizedLink
      to={targetUrl}
      className="group block relative no-underline flex flex-col h-full bg-white transition-all duration-300"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl mb-3 shadow-[0_2px_12px_rgba(0,0,0,0.04)]">
        <Image
          src={cardImg}
          alt={b.name}
          sizes="(max-width: 640px) 280px, 320px"
          className="object-cover w-full h-full transition-transform duration-500 group-hover:scale-105"
        />
        {/* Desconto Ribbon */}
        {(b.hasDiscount || b.hasRealPromotion) && (
          <div className="absolute top-3 left-3 bg-[#E91E63] text-white text-[11px] font-bold px-2 py-1 rounded-sm flex items-center shadow-sm">
             <Tag className="w-3 h-3 mr-1" />
             {t('explore.featured', 'Destaque')}
          </div>
        )}
        <button aria-label={t('home.addToFavorites', 'Adicionar aos favoritos')} className="absolute top-3 right-3 p-2 text-white/90 hover:text-white hover:scale-110 transition-transform active:scale-95 drop-shadow-md z-10 rounded-full hover:bg-black/10" onClick={(e) => { e.preventDefault(); }}>
          <Heart className="w-5 h-5" />
        </button>
      </div>

      <div className="flex flex-col flex-1 px-1">
        <div className="flex justify-between items-start mb-1 gap-2">
          <h3 className="font-semibold text-[16px] text-gray-900 leading-tight truncate">
            {b.name}
          </h3>
          <div className="flex items-center gap-1 shrink-0 bg-white shadow-sm border border-gray-100 rounded-full px-1.5 py-0.5">
            <Star className="w-[12px] h-[12px] fill-current text-yellow-500" />
            <span className="text-[13px] font-bold text-gray-900">
              {realRating > 0 ? realRating.toFixed(1) : t('home.new', 'Novo')}
            </span>
            {realReviews > 0 && (
              <span className="text-[11px] text-gray-500">({realReviews})</span>
            )}
          </div>
        </div>

        <p className="text-[14px] text-gray-500 truncate mb-1">
          {[b.address, b.city].filter(Boolean).join(', ')}
        </p>
        
        {b.distance != null && (
          <p className="text-[13px] text-gray-400 mb-1">
             <Navigation className="w-3 h-3 inline-block mr-1 opacity-70" />
             {b.distance.toFixed(1)} km
          </p>
        )}

        <div className="mt-auto pt-2">
          <p className="text-[14px] text-gray-900 font-medium">
             {b.startPrice > 0
               ? `${t('business.from', { defaultValue: 'A partir de ' })} ${formatCurrency(b.startPrice, b.currency || 'EUR')}`
               : t('categories.' + b.category, { defaultValue: b.category || t('categories.Beleza & Bem-estar', 'Beleza & Bem-estar') })}
          </p>
        </div>
      </div>
    </LocalizedLink>
  );
};
