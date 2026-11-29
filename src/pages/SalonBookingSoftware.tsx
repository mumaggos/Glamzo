import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import SeoHead from '../components/SeoHead';
import { 
  CalendarCheck, 
  Users, 
  CreditCard, 
  TrendingUp, 
  Smartphone, 
  ShieldCheck, 
  CheckCircle2, 
  ArrowRight
} from 'lucide-react';

export default function SalonBookingSoftware() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const softwareSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "url": "https://www.glamzo.pt/salon-booking-software",
        "name": "Glamzo Salon Software"
      },
      {
        "@type": "Organization",
        "name": "Glamzo",
        "url": "https://www.glamzo.pt",
        "logo": "https://www.glamzo.pt/favicon-v2.svg"
      },
      {
        "@type": "SoftwareApplication",
        "name": "Glamzo",
        "operatingSystem": "Web",
        "applicationCategory": "BusinessApplication",
        "description": "Salon booking and management software for beauty businesses.",
        "url": "https://www.glamzo.pt/salon-booking-software",
        "offers": {
          "@type": "Offer",
          "price": "4.99",
          "priceCurrency": "EUR"
        }
      }
    ]
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans selection:bg-purple-100 selection:text-purple-900">
      <SeoHead 
        title="Salon Booking Software & Management Platform | Glamzo"
        description="Salon booking and management software for beauty businesses. Manage appointments, clients and your business with Glamzo."
        schema={softwareSchema}
      />

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4 sm:px-6 lg:px-8 bg-white border-b border-slate-100 text-center">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-purple-50 text-purple-700 font-semibold text-xs mb-8">
            <CheckCircle2 className="w-4 h-4" />
            <span>Built for beauty businesses</span>
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.1] mb-6">
            Salon Booking Software &amp; Management Platform
          </h1>
          <p className="text-lg sm:text-xl text-slate-600 mb-10 max-w-2xl mx-auto leading-relaxed">
            Manage appointments, clients, services and your beauty business in one simple platform.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link 
              to="/partner/signup" 
              className="w-full sm:w-auto bg-slate-900 hover:bg-purple-600 text-white font-bold text-base py-4 px-8 rounded-2xl transition-all shadow-lg flex items-center justify-center"
            >
              Start Free
            </Link>
            <a 
              href="#features" 
              className="w-full sm:w-auto bg-white border-2 border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 font-bold text-base py-4 px-8 rounded-2xl transition-all flex items-center justify-center"
            >
              See How It Works
            </a>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-6 text-sm font-medium text-slate-500">
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> No setup fee</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> Easy to use</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> Web-based system</span>
          </div>
        </div>
      </section>

      {/* Comparison / Problem Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-slate-900 text-center">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-6">
            Tired of complicated salon software?
          </h2>
          <p className="text-xl text-slate-300 mb-10">
            Looking for a simpler alternative to expensive booking platforms? Glamzo gives you everything you need to run your beauty salon without the clutter.
          </p>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-24 px-4 sm:px-6 lg:px-8 bg-slate-50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">Simple Salon Management</h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">Everything you need to streamline your day-to-day operations.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {/* Feature 1 */}
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-purple-100 text-purple-600 rounded-2xl flex items-center justify-center mb-6">
                <Smartphone className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Online Booking</h3>
              <p className="text-slate-600 leading-relaxed">
                Accept bookings 24/7. Your clients can easily schedule services online through your dedicated beauty booking page.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center mb-6">
                <CalendarCheck className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Manage Your Appointments</h3>
              <p className="text-slate-600 leading-relaxed">
                A clear, intuitive salon appointment software calendar. Drag, drop, and organize your daily schedule with ease.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mb-6">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Manage Your Clients</h3>
              <p className="text-slate-600 leading-relaxed">
                Keep track of client histories, preferences, and contact information. Build loyalty and reduce no-shows.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mb-6">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Secure Online Payments</h3>
              <p className="text-slate-600 leading-relaxed">
                Process payments securely. Take upfront deposits for your beauty business and protect your time.
              </p>
            </div>

            {/* Feature 5 */}
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mb-6">
                <TrendingUp className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Grow Your Beauty Business</h3>
              <p className="text-slate-600 leading-relaxed">
                Track your performance, manage your staff, and scale your operations with powerful business tools.
              </p>
            </div>
            
            {/* Feature 6 */}
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center mb-6">
                <CreditCard className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Salon Management Software</h3>
              <p className="text-slate-600 leading-relaxed">
                From scheduling to billing, get a complete salon booking system designed specifically for the beauty industry.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-white text-center">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-6">
            Ready to simplify your salon management?
          </h2>
          <p className="text-xl text-slate-600 mb-10">
            Join other professionals using our beauty salon software to grow their business.
          </p>
          <Link 
            to="/partner/signup" 
            className="inline-flex items-center gap-2 bg-slate-900 hover:bg-purple-600 text-white font-bold text-lg py-4 px-10 rounded-2xl transition-all shadow-xl"
          >
            Start Free Today <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
