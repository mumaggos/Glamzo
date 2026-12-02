import React, { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import SeoHead from '../components/SeoHead';
import { blogPosts } from '../data/blogPosts';
import { ArrowLeft, ArrowRight, Calendar, User } from 'lucide-react';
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

export default function Article() {
  const { slug } = useParams<{ slug: string }>();
  const { t, i18n } = useTranslation();
  const activeLang = (i18n.language || 'pt').split('-')[0].toLowerCase();
  const langPrefix = activeLang === 'pt' ? '' : `/${activeLang}`;
  const dateLocale = DATE_LOCALES[activeLang] || 'en-US';

  const post = blogPosts.find((p) => p.slug === slug);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (!post) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 text-center px-4">
        <div>
          <h1 className="text-3xl font-bold mb-4">{t('blog.notFoundTitle')}</h1>
          <p className="text-neutral-600 mb-6">{t('blog.notFoundDesc')}</p>
          <LocalizedLink to="/recursos/blog" className="text-black font-semibold hover:underline">
            {t('blog.backToBlog')}
          </LocalizedLink>
        </div>
      </div>
    );
  }

  const relatedPosts = blogPosts.filter((p) => p.slug !== post.slug).slice(0, 3);
  const articleUrl = `https://www.glamzo.pt${langPrefix}/recursos/blog/${post.slug}`;

  const articleSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "headline": post.title,
        "description": post.excerpt,
        "image": post.imageUrl,
        "author": {
          "@type": "Organization",
          "name": post.author
        },
        "publisher": {
          "@type": "Organization",
          "name": "Glamzo",
          "url": "https://www.glamzo.pt",
          "logo": {
            "@type": "ImageObject",
            "url": "https://www.glamzo.pt/favicon-v2.svg"
          }
        },
        "datePublished": post.date,
        "dateModified": post.date,
        "mainEntityOfPage": articleUrl
      },
      {
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Glamzo", "item": `https://www.glamzo.pt${langPrefix || '/'}` },
          { "@type": "ListItem", "position": 2, "name": t('blog.title'), "item": `https://www.glamzo.pt${langPrefix}/recursos/blog` },
          { "@type": "ListItem", "position": 3, "name": post.title, "item": articleUrl }
        ]
      }
    ]
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <SeoHead
        title={`${post.title} | ${t('blog.schemaName')}`}
        description={post.excerpt}
        image={post.imageUrl}
        url={articleUrl}
        schema={articleSchema}
      />

      <main className="flex-grow pt-12 pb-16">
        <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <LocalizedLink
            to="/recursos/blog"
            className="inline-flex items-center gap-2 text-sm font-medium text-neutral-500 hover:text-black mb-8 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('blog.backToBlog')}
          </LocalizedLink>

          <header className="mb-10 text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-purple-700 mb-4">
              {post.category}
            </div>
            <h1 className="text-3xl md:text-5xl font-black tracking-tight text-neutral-900 mb-6 leading-tight">
              {post.title}
            </h1>
            <div className="flex items-center justify-center gap-6 text-sm text-neutral-500 font-medium">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4" />
                <span>{post.author}</span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                <span>
                  {new Date(post.date).toLocaleDateString(dateLocale, {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}
                </span>
              </div>
            </div>
          </header>

          <div className="aspect-video w-full rounded-2xl overflow-hidden mb-12 bg-neutral-100">
            <img
              src={post.imageUrl}
              alt={post.title}
              className="w-full h-full object-cover"
            />
          </div>

          <div
            className="prose prose-lg prose-neutral max-w-none prose-headings:font-bold prose-h2:text-2xl prose-h2:mt-12 prose-h2:mb-6 prose-a:text-purple-700 hover:prose-a:text-purple-900"
            dangerouslySetInnerHTML={{ __html: post.content }}
          />

          <div className="mt-16 pt-10 border-t border-neutral-200">
            <div className="bg-slate-900 text-white rounded-2xl p-8 text-center">
              <h2 className="text-2xl font-bold mb-3">{t('blog.articleBottomTitle')}</h2>
              <p className="text-slate-300 mb-6">
                {t('blog.articleBottomDesc')}
              </p>
              <div className="flex flex-col sm:flex-row justify-center gap-3">
                <LocalizedLink
                  to="/partner/signup"
                  className="inline-flex items-center justify-center px-6 py-3 text-base font-semibold rounded-xl text-slate-900 bg-white hover:bg-neutral-100 transition-colors"
                >
                  {t('blog.ctaBtn')}
                </LocalizedLink>
                <LocalizedLink
                  to="/partner"
                  className="inline-flex items-center justify-center px-6 py-3 text-sm font-semibold rounded-xl border border-white/20 text-white hover:bg-white/10 transition-colors"
                >
                  {t('blog.articleFeaturesBtn')}
                </LocalizedLink>
              </div>
            </div>
          </div>

          {/* Related Articles for Internal SEO Link Graph */}
          <div className="mt-14 pt-10 border-t border-neutral-200">
            <h3 className="text-lg font-black text-neutral-900 mb-6">{t('blog.moreGuidesTitle')}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {relatedPosts.map((rel) => (
                <LocalizedLink
                  key={rel.slug}
                  to={`/recursos/blog/${rel.slug}`}
                  className="p-4 rounded-xl border border-neutral-200 hover:border-neutral-900 transition-colors flex flex-col justify-between"
                >
                  <div>
                    <div className="text-[11px] font-bold text-purple-700 mb-1.5">{rel.category}</div>
                    <div className="text-sm font-bold text-neutral-900 line-clamp-2 mb-3">{rel.title}</div>
                  </div>
                  <span className="text-xs font-semibold text-neutral-700 inline-flex items-center gap-1">
                    {t('blog.readGuide')} <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </LocalizedLink>
              ))}
            </div>
          </div>
        </article>
      </main>
    </div>
  );
}

