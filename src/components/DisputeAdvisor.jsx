// src/components/DisputeAdvisor.jsx
import React, { useState } from 'react';
import { supabase } from '../supabaseClient';
import LanguageSelector from './LanguageSelector';

export default function DisputeAdvisor({ token }) {
    const [legalArea, setLegalArea] = useState('');
    const [textInput, setTextInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);
    const [selectedLang, setSelectedLang] = useState('en');

    const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000';

    const effortColors = { Low: '#10b981', Medium: '#f59e0b', High: '#ef4444', None: '#64748b' };
    const optionIcons = {
        'Direct Negotiation': '🤝',
        'Legal Notice': '📜',
        'Formal Complaint / Authority': '🏛️',
        'No Action / Accept': '🔇',
    };

    const handleClassify = async () => {
        setError(null);
        setResult(null);

        if (!legalArea) {
            setError('Please select a legal area first.');
            return;
        }
        if (textInput.trim().length < 20) {
            setError('Please describe your dispute in at least a few sentences.');
            return;
        }

        setLoading(true);

        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) throw new Error('You must be logged in');

            const res = await fetch(`${BACKEND_URL}/api/classify-dispute`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${session.access_token}`,
                },
                body: JSON.stringify({ text: textInput, legalArea, targetLanguage: selectedLang }),
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Classification failed');
            setResult(data);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="dispute-advisor">
            {/* Step 1: Legal Area */}
            {!legalArea && (
                <div className="step-section">
                    <h3 className="step-label">Step 1: What type of dispute is this?</h3>
                    <div className="legal-area-toggle">
                        <button className="area-btn" onClick={() => setLegalArea('tenant')}>
                            <span className="area-icon">🏠</span>
                            <span className="area-title">Tenant / Rental</span>
                            <span className="area-desc">Deposit issues, eviction, maintenance, rent disputes</span>
                        </button>
                        <button className="area-btn" onClick={() => setLegalArea('employment')}>
                            <span className="area-icon">💼</span>
                            <span className="area-title">Employment</span>
                            <span className="area-desc">Wrongful termination, salary issues, PF/gratuity, harassment</span>
                        </button>
                    </div>
                </div>
            )}

            {/* Step 2: Describe Dispute */}
            {legalArea && !result && (
                <div className="step-section">
                    <div className="step-header-row">
                        <h3 className="step-label">Step 2: Describe your dispute</h3>
                        <button className="btn btn-ghost btn-sm" onClick={() => { setLegalArea(''); setResult(null); setError(null); }}>
                            ← Change Area
                        </button>
                    </div>

                    <textarea
                        className="text-input-area"
                        placeholder={legalArea === 'tenant'
                            ? "Describe your rental/tenant dispute...\n\nExample: 'My landlord has refused to return my security deposit of Rs 45,000 even though I vacated the flat 2 months ago. The flat was in good condition when I left. He says there was damage to the walls but it was just normal wear and tear.'"
                            : "Describe your employment dispute...\n\nExample: 'My employer terminated me without serving the 30-day notice period mentioned in my contract. They are withholding my last month salary and PF contributions. I worked at the company for 3 years.'"
                        }
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                        rows={8}
                    />

                    <div className="analyze-controls">
                        <LanguageSelector selectedLang={selectedLang} onChange={setSelectedLang} />
                        <button
                            className="btn btn-primary btn-lg"
                            onClick={handleClassify}
                            disabled={loading || textInput.trim().length < 20}
                        >
                            {loading ? (
                                <span className="btn-loading"><span className="spinner"></span> Classifying dispute with AI...</span>
                            ) : (
                                '🗂️ Get Escalation Advice'
                            )}
                        </button>
                    </div>

                    {error && <p className="error-msg">{error}</p>}
                </div>
            )}

            {/* Step 3: Results */}
            {result && (
                <div className="step-section">
                    <div className="step-header-row">
                        <h3 className="step-label">Dispute Analysis & Escalation Advice</h3>
                        <button className="btn btn-ghost btn-sm" onClick={() => { setResult(null); setTextInput(''); setError(null); }}>
                            ← New Dispute
                        </button>
                    </div>

                    {/* Issue Classification */}
                    <div className="issue-classification">
                        <div className="issue-badge">
                            <span className="issue-type-icon">{legalArea === 'tenant' ? '🏠' : '💼'}</span>
                            <span className="issue-type-label">{result.classification?.issueType}</span>
                        </div>
                        <p className="issue-summary">{result.classification?.summary}</p>
                    </div>

                    {/* Escalation Options Grid */}
                    {result.classification?.escalationOptions?.length > 0 && (
                        <div className="escalation-section">
                            <h4>📊 Escalation Options</h4>
                            <div className="escalation-grid">
                                {result.classification.escalationOptions.map((opt, i) => {
                                    const icon = optionIcons[opt.option] || '📌';
                                    return (
                                        <div key={i} className="escalation-card">
                                            <div className="escalation-header">
                                                <span className="escalation-icon">{icon}</span>
                                                <span className="escalation-name">{opt.option}</span>
                                            </div>
                                            <p className="escalation-desc">{opt.description}</p>
                                            <div className="escalation-meta">
                                                <div className="meta-item">
                                                    <span className="meta-label">⏱ Timeline</span>
                                                    <span className="meta-value">{opt.timeline}</span>
                                                </div>
                                                <div className="meta-item">
                                                    <span className="meta-label">💰 Cost</span>
                                                    <span className="meta-value">{opt.estimatedCost}</span>
                                                </div>
                                                <div className="meta-item">
                                                    <span className="meta-label">⚡ Effort</span>
                                                    <span className="meta-value" style={{ color: effortColors[opt.effort] || '#94a3b8' }}>{opt.effort}</span>
                                                </div>
                                                {opt.successRate && (
                                                    <div className="meta-item">
                                                        <span className="meta-label">📈 Success</span>
                                                        <span className="meta-value">{opt.successRate}</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Recommended Action */}
                    {result.classification?.recommendedAction && (
                        <div className="action-card recommended">
                            <h4>🎯 Recommended Action</h4>
                            <div className="action-content">
                                <p>{result.classification.recommendedAction}</p>
                            </div>
                        </div>
                    )}

                    {/* Relevant Acts */}
                    {result.classification?.relevantActs?.length > 0 && (
                        <div className="relevant-acts">
                            <h4>📚 Relevant Laws</h4>
                            <div className="acts-list">
                                {result.classification.relevantActs.map((act, i) => (
                                    <span key={i} className="act-tag">{act}</span>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
