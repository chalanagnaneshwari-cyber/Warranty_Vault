import React from 'react';
import { Link } from 'react-router-dom';
import {
  BellRing, ReceiptText, ShieldCheck, Sparkles,
} from 'lucide-react';
import SiteFooter from '../components/SiteFooter.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';

const logoUrl = `${import.meta.env.BASE_URL}logo.png`;

function Brand() {
  return (
    <>
      <span className="brand-mark logo-mark">
        <img src={logoUrl} alt="PramaanVault logo" />
      </span>
      <span className="auth-brand-text">
        <strong>PramaanVault</strong>
        <small>Bills &amp; warranties, together</small>
      </span>
    </>
  );
}

export default function AuthLayout({
  title, subtitle, children, footer, onBrandDoubleClick,
}) {
  return (
    <div className="auth-shell">
      <aside className="auth-aside">
        <Link
          to="/"
          className="auth-brand"
          aria-label="PramaanVault home"
          onClick={onBrandDoubleClick ? (event) => event.preventDefault() : undefined}
          onDoubleClick={onBrandDoubleClick}
        >
          <Brand />
        </Link>

        <div className="auth-hero">
          <span className="auth-eyebrow"><Sparkles size={14} /> Your personal Pramaan vault</span>
          <h1>Every bill. Every warranty. One calm place.</h1>
          <p>
            Stop digging through email and drawers right before a repair.
            PramaanVault keeps receipts and coverage countdowns side by side.
          </p>

          <ul className="auth-points">
            <li>
              <ReceiptText size={18} />
              <span>
                <strong>Bills stay attached</strong>
                <small>Snap a receipt and it is stored with the product.</small>
              </span>
            </li>
            <li>
              <BellRing size={18} />
              <span>
                <strong>Never miss expiry</strong>
                <small>Amber and red alerts appear before coverage ends.</small>
              </span>
            </li>
            <li>
              <ShieldCheck size={18} />
              <span>
                <strong>Private to your account</strong>
                <small>Your vault is scoped to you in MongoDB.</small>
              </span>
            </li>
          </ul>
        </div>

        <p className="auth-aside-foot">Secure sessions with HTTP-only cookies.</p>
      </aside>

      <main className="auth-main">
        <div className="auth-theme-float"><ThemeToggle compact /></div>
        <div className="auth-card">
          <div className="auth-mobile-brand" onDoubleClick={onBrandDoubleClick}><Brand /></div>
          <h1>{title}</h1>
          <p className="auth-subtitle">{subtitle}</p>
          {children}
          {footer ? <div className="auth-footer">{footer}</div> : null}
        </div>
        <SiteFooter />
      </main>
    </div>
  );
}



