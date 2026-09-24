import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import SeoHead from '../components/SeoHead';
import { blogPosts } from '../data/blogPosts';
import { ArrowRight, BookOpen } from 'lucide-react';
import Footer from '../components/Footer';

export default function Blog() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const blogSchema = {
    "@context": "https://schema.org",
    "@type": "Blog",
    "name": "Blog Glamzo PRO - Recursos para Salões de Beleza",
    "description": "Dicas, guias e estratégias para crescer o seu salão de beleza, barbearia ou clínica de estética.",
    "url": "https://www.glamzo.pt/recursos/blog",
    "publisher": {
      "@type": "Organization",
      "name": "Glamzo"
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col">
      <SeoHead 
        title="Blog e Recursos para Salões de Beleza | Glamzo PRO"
        description="Dicas de marketing, gestão e decoração para crescer a sua barbearia ou salão de beleza. Transforme o seu negócio com a Glamzo PRO."
        schema={blogSchema}
      />
      
      {/* Navbar Minimalista */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-neutral-200">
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
              <Link to="/partner" className="text-sm font-medium text-neutral-600 hover:text-black">
                Voltar à Glamzo PRO
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-grow pt-24 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/5 text-black text-sm font-semibold mb-6">
              <BookOpen className="w-4 h-4" />
              <span>Centro de Recursos</span>
            </div>
            <h1 className="text-4xl md:text-5xl font-black tracking-tight text-neutral-900 mb-6">
              O Motor de Crescimento para o seu Negócio de Beleza
            </h1>
            <p className="text-lg text-neutral-600 leading-relaxed">
              Estratégias testadas, dicas de gestão e marketing para lotar a sua agenda e escalar os lucros do seu salão, barbearia ou spa.
            </p>
          </div>

          {/* Grid de Artigos */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {blogPosts.map((post) => (
              <Link 
                key={post.slug} 
                to={`/recursos/blog/${post.slug}`}
                className="group flex flex-col bg-white rounded-2xl border border-neutral-200 overflow-hidden hover:shadow-xl hover:border-black transition-all duration-300"
              >
                <div className="aspect-[16/10] overflow-hidden relative bg-neutral-100">
                  <img 
                    src={post.imageUrl} 
                    alt={post.title}
                    className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700"
                    loading="lazy"
                  />
                  <div className="absolute top-4 left-4">
                    <span className="bg-white/90 backdrop-blur-sm px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-black">
                      {post.category}
                    </span>
                  </div>
                </div>
                <div className="p-6 flex-grow flex flex-col">
                  <p className="text-sm text-neutral-500 mb-3 font-medium">
                    {new Date(post.date).toLocaleDateString('pt-PT', { year: 'numeric', month: 'long', day: 'numeric' })}
                  </p>
                  <h3 className="text-xl font-bold text-neutral-900 mb-3 line-clamp-2 group-hover:text-black">
                    {post.title}
                  </h3>
                  <p className="text-neutral-600 text-sm mb-6 line-clamp-3">
                    {post.excerpt}
                  </p>
                  <div className="mt-auto flex items-center justify-between text-sm font-semibold text-black">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-neutral-200 flex items-center justify-center">
                        <span className="text-[10px]">G</span>
                      </div>
                      <span>{post.author}</span>
                    </div>
                    <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
          
          <div className="mt-20 bg-black text-white rounded-3xl p-8 md:p-12 text-center">
            <h2 className="text-3xl font-black mb-4">Cansado de gerir o salão no papel?</h2>
            <p className="text-neutral-400 max-w-2xl mx-auto mb-8 text-lg">
              A Glamzo PRO automatiza as suas marcações, reduz faltas com SMS e calcula as comissões da equipa num piscar de olhos.
            </p>
            <Link 
              to="/partner/signup" 
              className="inline-flex h-14 items-center justify-center rounded-xl bg-white px-8 text-base font-bold text-black hover:bg-neutral-100 transition-colors"
            >
              Aderir com 1º Mês Grátis (Depois 4,99€/mês)
            </Link>
          </div>
        </div>
      </main>
      
      <Footer />
    </div>
  );
}
