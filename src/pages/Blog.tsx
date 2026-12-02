import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import SeoHead from '../components/SeoHead';
import { blogPosts } from '../data/blogPosts';
import { ArrowRight, BookOpen } from 'lucide-react';
import { LocalizedLink } from '../components/LocalizedLink';

const DATE_LOCALES: Record<string, string> = {
  pt: 'pt-PT',
  en: 'en-US',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  nl: 'nl-NL',
  it: 'it-IT',
};

export default function Blog() {
  const { t, i18n } = useTranslation();
  const activeLang = (i18n.language || 'pt').split('-')[0].toLowerCase();
  const langPrefix = activeLang === 'pt' ? '' : `/${activeLang}`;
  const dateLocale = DATE_LOCALES[activeLang] || 'en-US';

  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const categories = useMemo(
    () => ['ALL', ...Array.from(new Set(blogPosts.map((p) => p.category)))],
    []
  );

  const filteredPosts = useMemo(
    () =>
      selectedCategory === 'ALL'
        ? blogPosts
        : blogPosts.filter((p) => p.category === selectedCategory),
    [selectedCategory]
  );

  const blogUrl = `https://www.glamzo.pt${langPrefix}/recursos/blog`;

  const blogSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Blog",
        "name": t('blog.schemaName'),
        "description": t('blog.schemaDesc'),
        "url": blogUrl,
        "publisher": {
          "@type": "Organization",
          "name": "Glamzo",
          "url": "https://www.glamzo.pt"
        }
      },
      {
        "@type": "ItemList",
        "itemListElement": blogPosts.map((post, idx) => ({
          "@type": "ListItem",
          "position": idx + 1,
          "name": post.title,
          "url": `https://www.glamzo.pt${langPrefix}/recursos/blog/${post.slug}`
        }))
      },
      {
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Glamzo", "item": `https://www.glamzo.pt${langPrefix || '/'}` },
          { "@type": "ListItem", "position": 2, "name": t('blog.title'), "item": blogUrl }
        ]
      }
    ]
  };

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col">
      <SeoHead
        title={t('blog.seoTitle')}
        description={t('blog.seoDesc')}
        url={blogUrl}
        schema={blogSchema}
      />

      <main className="flex-grow pt-12 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-10">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-purple-700 mb-4">
              <BookOpen className="w-4 h-4" />
              <span>{t('blog.heroBadge')}</span>
            </div>
            <h1 className="text-4xl md:text-5xl font-black tracking-tight text-neutral-900 mb-5">
              {t('blog.heroHeading')}
            </h1>
            <p className="text-lg text-neutral-600 leading-relaxed">
              {t('blog.heroDesc')}
            </p>
          </div>

          {/* Interactive Category Filter */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-12" role="tablist" aria-label={t('blog.filterAria')}>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors ${
                  selectedCategory === cat
                    ? 'bg-neutral-900 text-white'
                    : 'bg-white text-neutral-600 border border-neutral-200 hover:border-neutral-400 hover:text-neutral-900'
                }`}
              >
                {cat === 'ALL' ? t('blog.allCategories') : cat}
              </button>
            ))}
          </div>

          {/* Articles Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredPosts.map((post) => (
              <LocalizedLink
                key={post.slug}
                to={`/recursos/blog/${post.slug}`}
                className="group flex flex-col bg-white rounded-2xl border border-neutral-200 overflow-hidden hover:shadow-lg hover:border-neutral-900 transition-all duration-300"
              >
                <div className="aspect-[16/10] overflow-hidden relative bg-neutral-100">
                  <img
                    src={post.imageUrl}
                    alt={post.title}
                    className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700"
                    loading="lazy"
                  />
                </div>
                <div className="p-6 flex-grow flex flex-col">
                  <div className="flex items-center gap-2 text-xs text-neutral-500 mb-3 font-medium">
                    <span className="text-purple-700 font-bold">{post.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {new Date(post.date).toLocaleDateString(dateLocale, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric'
                      })}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-neutral-900 mb-3 line-clamp-2 group-hover:text-purple-700 transition-colors">
                    {post.title}
                  </h2>
                  <p className="text-neutral-600 text-sm mb-6 line-clamp-3">
                    {post.excerpt}
                  </p>
                  <div className="mt-auto flex items-center justify-between text-sm font-semibold text-neutral-900">
                    <span>{post.author}</span>
                    <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </LocalizedLink>
            ))}
          </div>

          <div className="mt-20 bg-slate-900 text-white rounded-3xl p-8 md:p-12 text-center">
            <h2 className="text-3xl font-black mb-4">{t('blog.bottomTitle')}</h2>
            <p className="text-slate-300 max-w-2xl mx-auto mb-8 text-lg">
              {t('blog.bottomDesc')}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <LocalizedLink
                to="/partner/signup"
                className="inline-flex h-14 items-center justify-center rounded-xl bg-white px-8 text-base font-bold text-slate-900 hover:bg-neutral-100 transition-colors"
              >
                {t('blog.bottomCta')}
              </LocalizedLink>
              <LocalizedLink
                to="/calculadora-comissoes-salao"
                className="inline-flex h-14 items-center justify-center rounded-xl border border-white/25 px-6 text-sm font-bold text-white hover:bg-white/10 transition-colors"
              >
                {t('blog.bottomCalcCta')}
              </LocalizedLink>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

