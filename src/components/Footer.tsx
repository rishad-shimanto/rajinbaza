import React, { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { localized, safeUrl } from '../lib/format.ts';
import { isJsonResponse, isStaticMode } from '../lib/staticCatalog.ts';
import { buildWhatsAppHref, DEFAULT_COUNTRY_CODE } from '../lib/contactButtons.ts';

export const Footer: React.FC = () => {
  const { bootstrap, lang, navigate, notify } = useStore();
  const site = bootstrap?.site;
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    if (isStaticMode()) {
      setEmail('');
      notify(
        lang === 'bn'
          ? 'নিউজলেটার সাবস্ক্রিপশন লাইভ সার্ভারে সংরক্ষিত হয়।'
          : 'Newsletter signup requires the live server backend.',
        'info',
      );
      setSubmitting(false);
      return;
    }
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (!isJsonResponse(res)) {
        notify('Newsletter signup requires the live server backend.', 'info');
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Subscription failed.', 'error');
        return;
      }
      setEmail('');
      notify(data.message || 'Subscribed to updates.');
    } catch {
      notify('Could not subscribe right now.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const pdp = bootstrap?.productPage;
  const waHref =
    pdp?.whatsappEnabled !== false
      ? buildWhatsAppHref(
          pdp?.whatsappNumber,
          pdp?.whatsappCountryCode || DEFAULT_COUNTRY_CODE,
        )
      : '';
  const displayPhone =
    (pdp?.callEnabled !== false && pdp?.callPhoneNumber?.trim()) || '';

  return (
    <footer className="no-print bg-[#0A2A16] text-white/90 mt-20">
      <div className="max-w-[1320px] mx-auto px-4 lg:px-6 py-14 grid gap-10 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="text-xl font-bold tracking-tight text-white">
            {site?.siteName || 'RAJIN BAZAR'}
          </div>
          <p className="mt-3 text-sm text-white/75 leading-relaxed">
            {localized(
              lang,
              site?.footerTextEn ||
                'Pure organic honey, wood-pressed oils, desi cow ghee, and authentic spices delivered across Bangladesh.',
              site?.footerTextBn,
            )}
          </p>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-4">
            {lang === 'bn' ? 'দরকারি লিংক' : 'Quick Links'}
          </h4>
          <ul className="space-y-2.5 text-sm text-white/75">
            <li>
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="hover:text-white cursor-pointer"
              >
                {lang === 'bn' ? 'সব পণ্য' : 'Shop All Products'}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate('/track')}
                className="hover:text-white cursor-pointer"
              >
                {lang === 'bn' ? 'অর্ডার ট্র্যাক করুন' : 'Track Your Order'}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate('/account')}
                className="hover:text-white cursor-pointer"
              >
                {lang === 'bn' ? 'আমার অ্যাকাউন্ট' : 'Customer Account'}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="hover:text-white cursor-pointer"
              >
                Admin Portal
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-4">
            {lang === 'bn' ? 'যোগাযোগ' : 'Contact & Support'}
          </h4>
          <div className="space-y-2 text-sm text-white/75">
            <p>{site?.address || 'Banani, Dhaka-1213, Bangladesh'}</p>
            {displayPhone && <p className="font-mono">{displayPhone}</p>}
            <p>{site?.email || 'support@rajinbazar.com.bd'}</p>
            <div className="flex items-center gap-4 pt-2 text-xs">
              {safeUrl(site?.facebookUrl) && (
                <a
                  href={safeUrl(site?.facebookUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white underline underline-offset-4"
                >
                  Facebook
                </a>
              )}
              {safeUrl(site?.instagramUrl) && (
                <a
                  href={safeUrl(site?.instagramUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white underline underline-offset-4"
                >
                  Instagram
                </a>
              )}
              {safeUrl(site?.youtubeUrl) && (
                <a
                  href={safeUrl(site?.youtubeUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white underline underline-offset-4"
                >
                  YouTube
                </a>
              )}
            </div>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-4">
            {lang === 'bn' ? 'নিউজলেটার' : 'Newsletter'}
          </h4>
          <p className="text-sm text-white/75 mb-3">
            {lang === 'bn'
              ? 'নতুন পণ্য ও ছাড়ের খবর সবার আগে পেতে ইমেইল দিন।'
              : 'Get fresh harvest alerts and exclusive family combo offers.'}
          </p>
          <form onSubmit={handleSubscribe} className="flex gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="flex-1 min-w-0 h-10 px-3 rounded-lg bg-white/10 border border-white/20 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-white"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-4 h-10 rounded-lg bg-white text-[#14532D] text-xs font-semibold hover:bg-[#EFF3F0] cursor-pointer shrink-0"
            >
              {lang === 'bn' ? 'যোগ দিন' : 'Join'}
            </button>
          </form>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-[1320px] mx-auto px-4 lg:px-6 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-white/65">
          <span>
            © {new Date().getFullYear()} {site?.siteName || 'RAJIN BAZAR'}. All rights reserved.
          </span>
          <span>Payments: Cash on Delivery · bKash · Nagad · Cards</span>
        </div>
      </div>

      {/* WhatsApp Support Link — only shown when enabled with a saved number */}
      {waHref && (
        <a
          href={waHref}
          target="_blank"
          rel="noreferrer"
          className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#15803D] text-white text-xs font-medium shadow-lg hover:bg-[#14532D] transition-colors"
          aria-label="Chat on WhatsApp"
        >
          <MessageCircle className="w-4 h-4" />
          <span className="hidden sm:inline">WhatsApp</span>
        </a>
      )}
    </footer>
  );
};
