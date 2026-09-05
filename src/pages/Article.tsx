import React, { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import SeoHead from '../components/SeoHead';
import { blogPosts } from '../data/blogPosts';
import { ArrowLeft, Calendar, User } from 'lucide-react';
import Footer from '../components/Footer';

export default function Article() {
  const { slug } = useParams<{ slug: string }>();
  const post = blogPosts.find((p) => p.slug === slug);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (!post) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 text-center px-4">
        <div>
          <h1 className="text-3xl font-bold mb-4">Artigo não encontrado</h1>
          <Link to="/recursos/blog" className="text-black font-semibold hover:underline">
            Voltar ao Blog
          </Link>
        </div>
      </div>
    );
  }

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": post.title,
    "description": post.excerpt,
    "image": post.imageUrl,
    "author": {
      "@type": "Person",
      "name": post.author
    },
    "publisher": {
      "@type": "Organization",
      "name": "Glamzo",
      "logo": {
        "@type": "ImageObject",
        "url": "https://www.glamzo.pt/favicon-v2.svg"
      }
    },
    "datePublished": post.date,
    "dateModified": post.date
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <SeoHead 
        title={`${post.title} | Blog Glamzo PRO`}
        description={post.excerpt}
        image={post.imageUrl}
        schema={articleSchema}
      />
      
      {/* Navbar Minimalista */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-md border-b border-neutral-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex items-center gap-2">
              <span className="text-2xl font-black tracking-tighter text-black">
                GLAMZO
              </span>
              <span className="bg-black text-white text-[10px] font-bold px-2 py-0.5 rounded-sm tracking-wider uppercase ml-1">
                PRO
              </span>
            </Link>
            <div className="flex items-center gap-4">
              <Link to="/recursos/blog" className="text-sm font-medium text-neutral-600 hover:text-black">
                Ver todos os artigos
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-grow pt-24 pb-16">
        <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <Link to="/recursos/blog" className="inline-flex items-center gap-2 text-sm font-medium text-neutral-500 hover:text-black mb-8 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Voltar ao Blog
          </Link>

          <header className="mb-10 text-center">
            <div className="inline-block px-3 py-1 bg-neutral-100 text-neutral-800 text-xs font-bold uppercase tracking-widest rounded-full mb-6">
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
                <span>{new Date(post.date).toLocaleDateString('pt-PT', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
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
            className="prose prose-lg prose-neutral max-w-none prose-headings:font-bold prose-h2:text-2xl prose-h2:mt-12 prose-h2:mb-6 prose-a:text-black hover:prose-a:text-neutral-600"
            dangerouslySetInnerHTML={{ __html: post.content }}
          />

          <div className="mt-16 pt-10 border-t border-neutral-200">
            <div className="bg-neutral-50 rounded-2xl p-8 text-center border border-neutral-100">
              <h3 className="text-2xl font-bold mb-3 text-black">Pronto para transformar o seu salão?</h3>
              <p className="text-neutral-600 mb-6">Junte-se a centenas de profissionais de beleza que já otimizaram o seu negócio com a Glamzo PRO.</p>
              <Link 
                to="/partner/signup"
                className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-semibold rounded-xl text-white bg-black hover:bg-neutral-800 transition-colors"
              >
                Criar Conta Gratuita
              </Link>
            </div>
          </div>
        </article>
      </main>
      <Footer />
    </div>
  );
}
