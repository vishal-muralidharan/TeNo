import React, { useId, useRef, useState } from 'react';
import { useTheme } from '../ThemeContext';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { termsConsentFields } from '../lib/legal';
import { useDialog } from '../lib/useDialog';

export default function TermsAgreementModal({ user, profileName, onClose }) {
  const { styleMode } = useTheme();
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef(null);
  const titleId = useId();
  useDialog(dialogRef, { onClose, closeOnEscape: false });

  const isModern = styleMode === 'modern';

  const handleAccept = async () => {
    if (!agreed) return;
    setLoading(true);
    setError('');
    try {
      const userRef = doc(db, 'users', user.uid);
      await setDoc(userRef, {
        uid: user.uid,
        email: user.email || '',
        name: profileName || user.displayName || '',
        ...termsConsentFields(),
        updatedAt: serverTimestamp()
      }, { merge: true });
      if (onClose) onClose();
    } catch (error) {
      console.error('Error accepting terms:', error);
      setError('could not save, try again.');
      setLoading(false);
    }
  };

  return (
    <div className={`confirm-modal-overlay ${isModern ? 'confirm-modal-overlay--modern' : ''}`} style={{ zIndex: 9999 }}>
      <style>{`
        .confirm-modal a {
          color: var(--text-primary);
        }
        .confirm-modal a:focus-visible {
          outline-color: var(--text-primary);
        }
      `}</style>
      <div
        ref={dialogRef}
        className={`confirm-modal ${isModern ? 'confirm-modal--modern' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={{ width: '90%', maxWidth: '500px', padding: '24px' }}
      >
        <h3 id={titleId} style={{ marginTop: 0, marginBottom: '16px' }}>Updated Legal Terms</h3>
        <p style={{ marginBottom: '16px', lineHeight: '1.5', fontSize: '0.95rem' }}>
          We've updated our legal terms to better protect your privacy and outline our services.
          Please review the following documents:
        </p>
        <ul style={{ textAlign: 'left', paddingLeft: '20px', marginBottom: '20px', fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <li><a href="/terms" target="_blank" rel="noopener noreferrer">Terms of Service</a></li>
          <li><a href="/terms-and-conditions" target="_blank" rel="noopener noreferrer">Terms and Conditions</a></li>
          <li><a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a></li>
        </ul>
        
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', marginBottom: '24px', cursor: 'pointer', fontSize: '0.9rem', textAlign: 'left' }}>
          <input 
            type="checkbox" 
            checked={agreed} 
            onChange={(e) => setAgreed(e.target.checked)} 
            style={{ marginTop: '4px' }}
          />
          <span>I have read and agreed to the Terms of Service, Terms and Conditions, and Privacy Policy.</span>
        </label>

        {error && <p role="alert" style={{ marginBottom: '12px', fontSize: '0.9rem' }}>{error}</p>}

        <div className="confirm-modal-actions" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className={`btn-primary ${isModern ? 'confirm-modal-confirm--modern' : ''}`}
            onClick={handleAccept}
            disabled={!agreed || loading}
            style={{
              opacity: (!agreed || loading) ? 0.5 : 1,
              cursor: (!agreed || loading) ? 'not-allowed' : 'pointer',
              padding: '8px 24px',
            }}
          >
            {loading ? 'Saving...' : 'Continue'}
          </button>
        </div>
      </div>
    </div>
  );
}
