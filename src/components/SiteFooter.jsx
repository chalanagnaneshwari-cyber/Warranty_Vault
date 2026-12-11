import React, { useState } from 'react';
import { Github, LifeBuoy, MessageSquareHeart, Star, X } from 'lucide-react';

const SUPPORT_EMAIL = 'chalanagnaneshwari@gmail.com';
const REPO_URL = 'https://github.com/chalanagnaneshwari-cyber/Warranty_Vault';

function mailto(subject, body = '') {
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export default function SiteFooter() {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const submit = (event) => {
    event.preventDefault();
    const subject = `WarrantyVault feedback (${rating ? `${rating}/5` : 'no rating'})`;
    const body = `Rating: ${rating ? `${rating}/5` : 'Not provided'}\n\nFeedback:\n${message || '(no message)'}\n\n---\nSent from WarrantyVault`;
    window.location.href = mailto(subject, body);
    setSent(true);
    window.setTimeout(() => {
      setOpen(false);
      setSent(false);
      setMessage('');
      setRating(0);
      setHover(0);
    }, 1200);
  };

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <span className="site-footer-name">WarrantyVault</span>
          <span className="site-footer-credit">Created by <strong>Gnaneshwari Vinod Kumar</strong></span>
        </div>

        <div className="site-footer-actions">
          <button type="button" className="site-footer-link" onClick={() => { setOpen(true); setSent(false); }}>
            <MessageSquareHeart size={15} />
            <span>Feedback &amp; rating</span>
          </button>
          <a className="site-footer-link" href={mailto('WarrantyVault help desk request', 'Hi, I need help with:\n\n')}>
            <LifeBuoy size={15} />
            <span>Help desk</span>
          </a>
          <a className="site-footer-link" href={REPO_URL} target="_blank" rel="noreferrer">
            <Github size={15} />
            <span>GitHub</span>
          </a>
        </div>
      </div>

      {open && (
        <div className="feedback-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="feedback-modal" role="dialog" aria-modal="true" aria-label="Feedback and rating">
            <div className="feedback-head">
              <div>
                <h3>Feedback &amp; rating</h3>
                <p>Tell us how WarrantyVault is working for you.</p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>

            {sent ? (
              <div className="feedback-sent">
                <MessageSquareHeart size={28} />
                <strong>Thank you!</strong>
                <p>Your email app should open with your feedback.</p>
              </div>
            ) : (
              <form onSubmit={submit} className="feedback-form">
                <div className="feedback-stars" aria-label="Rating">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      className={`star-btn ${value <= (hover || rating) ? 'active' : ''}`}
                      onMouseEnter={() => setHover(value)}
                      onMouseLeave={() => setHover(0)}
                      onClick={() => setRating(value)}
                      aria-label={`Rate ${value} out of 5`}
                      aria-pressed={rating === value}
                    >
                      <Star size={24} fill={value <= (hover || rating) ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                  <span className="feedback-rating-label">{rating ? `${rating}/5` : 'Rate your experience'}</span>
                </div>

                <label className="field">
                  <span>Message (optional)</span>
                  <textarea
                    className="input textarea"
                    rows="4"
                    placeholder="What worked well, or what should we improve?"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                </label>

                <div className="feedback-actions">
                  <a className="btn btn-secondary" href={mailto('WarrantyVault help desk request', 'Hi, I need help with:\n\n')}>
                    <LifeBuoy size={15} /> Help desk
                  </a>
                  <button type="submit" className="btn btn-primary">
                    <MessageSquareHeart size={15} /> Send feedback
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </footer>
  );
}
