import React, { useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { exportUserData } from '../api/user';
import { useTheme } from '../ThemeContext';
import { getUiConfig } from '../utils/uiConfig';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import LegalValue from '../components/LegalValue';
import { LEGAL_CONTACTS } from '../lib/legal';

export default function DPDPPage({ currentUser, onSignOut }) {
  const { styleMode } = useTheme();
  const ui = getUiConfig(styleMode);
  const [isExporting, setIsExporting] = useState(false);
  const [exportResult, setExportResult] = useState(null);

  const handleExport = async () => {
    setIsExporting(true);
    setExportResult(null);
    try {
      const data = await exportUserData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const date = new Date().toISOString().split('T')[0];
      a.download = `teno-data-export-${date}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setExportResult({ role: 'status', text: 'Data exported successfully.' });
    } catch (error) {
      console.error(error);
      setExportResult({ role: 'alert', text: 'Failed to export data, try again.' });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="app-layout">
      <SEO title="Manage Data (DPDP)" description="Manage your data and privacy rights according to the DPDP Act." />
      <Header user={currentUser} onSignOut={onSignOut} />
      <main className="main-content" style={{ padding: '24px', maxWidth: '800px', margin: '0 auto', overflowY: 'auto' }}>
        <Link to="/settings" style={{ display: 'inline-block', marginBottom: '24px', color: 'var(--text-muted)' }}>← {ui.nav.back}</Link>
        <h2 style={{ marginBottom: '24px' }}>{ui.settings.dpdpTitle}</h2>
        
        <section style={{ marginBottom: '32px' }}>
          <h3>Data We Process</h3>
          <ul style={{ paddingLeft: '20px', marginTop: '12px', lineHeight: '1.6' }}>
            <li>Name and Email address (for authentication and account management).</li>
            <li>Saved URLs (links you choose to store).</li>
            <li>Labels (categories you create for organizing links).</li>
            <li>Reminders (tasks and notes you create, their due dates, and when you completed them).</li>
            <li>Prompts.</li>
            <li>Cart items.</li>
            <li>Click counts and last-opened times for saved links and cart items.</li>
            <li>Theme preferences.</li>
            <li>Members of a shared label see your name and email.</li>
          </ul>
        </section>

        <section style={{ marginBottom: '32px' }}>
          <h3>Your Rights (DPDP Act)</h3>
          <ul style={{ paddingLeft: '20px', marginTop: '12px', lineHeight: '1.6' }}>
            <li><strong>Right to Access:</strong> You can view all data we hold about you or download it below.</li>
            <li><strong>Right to Correction & Erasure:</strong> You can change your name or change your password in Settings; labels owned by other people keep your old name. Your email can be corrected by contacting the grievance officer; you can delete your account to erase your data.</li>
            <li><strong>Right of Grievance Redressal:</strong> Contact our Grievance Officer if you have privacy concerns.</li>
            <li><strong>Right to Nominate:</strong> You may nominate an individual to act on your behalf regarding your data in the event of death or incapacity.</li>
          </ul>
        </section>

        <section style={{ marginBottom: '32px' }}>
          <h3>Data Management Tools</h3>
          <p style={{ marginBottom: '12px', color: 'var(--text-muted)' }}>Download a complete copy of all your data stored in TeNo.</p>
          <button 
            type="button" 
            className="btn-primary" 
            onClick={handleExport}
            disabled={isExporting}
            style={{ opacity: isExporting ? 0.5 : 1, cursor: isExporting ? 'not-allowed' : 'pointer' }}
          >
            {isExporting ? 'Preparing Download...' : 'Download My Data (JSON)'}
          </button>
          {exportResult && <p role={exportResult.role}>{exportResult.text}</p>}
        </section>

        <section style={{ marginBottom: '32px' }}>
          <h3>Grievance Officer</h3>
          <div style={{ padding: '16px', background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius)', marginTop: '12px' }}>
            <p><strong>Name:</strong> <LegalValue value={LEGAL_CONTACTS.grievanceOfficerName} todo="Insert Name" /></p>
            <p><strong>Designation:</strong> <LegalValue value={LEGAL_CONTACTS.grievanceOfficerDesignation} todo="Insert Designation" /></p>
            <p><strong>Email:</strong> <LegalValue value={LEGAL_CONTACTS.grievanceOfficerEmail} todo="Insert Email" email /></p>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
