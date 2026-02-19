// src/components/ContractAnalyzer.jsx
import React, { useState } from 'react';
import { supabase } from '../supabaseClient';
import LanguageSelector from './LanguageSelector';

export default function ContractAnalyzer({ token }) {
    const [legalArea, setLegalArea] = useState('');
    const [mode, setMode] = useState('file');
    const [file, setFile] = useState(null);
    const [textInput, setTextInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);
    const [validationError, setValidationError] = useState(null);
    const [dragOver, setDragOver] = useState(false);
    const [selectedLang, setSelectedLang] = useState('en');

    const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000';

    function getRiskColor(score) {
        if (score <= 30) return '#10b981';
        if (score <= 60) return '#f59e0b';
        return '#ef4444';
    }

    function getRiskLabel(score) {
        if (score <= 30) return 'Low Risk';
        if (score <= 60) return 'Medium Risk';
        return 'High Risk';
    }

    function getClauseColor(level) {
        switch ((level || '').toLowerCase()) {
            case 'low': return '#10b981';
            case 'medium': return '#f59e0b';
            case 'high': return '#ef4444';
            default: return '#6366f1';
        }
    }

    const handleAnalyze = async () => {
        setError(null);
        setResult(null);
        setValidationError(null);

        if (!legalArea) {
            setError('Please select a legal area first.');
            return;
        }
        if (mode === 'file' && !file) {
            setError('Please select a document to analyze.');
            return;
        }
        if (mode === 'text' && textInput.trim().length < 50) {
            setError('Please enter at least 50 characters of contract text.');
            return;
        }

        setLoading(true);

        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) throw new Error('You must be logged in');

            let res;

            if (mode === 'file') {
                const formData = new FormData();
                formData.append('file', file);
                formData.append('legalArea', legalArea);
                formData.append('targetLanguage', selectedLang);

                res = await fetch(`${BACKEND_URL}/api/analyze-contract`, {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${session.access_token}` },
                    body: formData,
                });
            } else {
                res = await fetch(`${BACKEND_URL}/api/analyze-contract`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${session.access_token}`,
                    },
                    body: JSON.stringify({ text: textInput, legalArea, targetLanguage: selectedLang }),
                });
            }

            const data = await res.json();

            if (!res.ok) {
                if (data.validationFailed) {
                    setValidationError(data.message);
                    return;
                }
                throw new Error(data.error || 'Analysis failed');
            }

            setResult(data);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const riskScore = result?.analysis?.overallRiskScore ?? 0;
    const circumference = 2 * Math.PI * 54; // radius = 54
    const dashOffset = circumference - (riskScore / 100) * circumference;

    return (
        <div className="contract-analyzer">
            {/* Step 1: Legal Area Selection */}
            {!legalArea && (
                <div className="step-section">
                    <h3 className="step-label">Step 1: Select Legal Area</h3>
                    <div className="legal-area-toggle">
                        <button className="area-btn" onClick={() => setLegalArea('tenant')}>
                            <span className="area-icon">🏠</span>
                            <span className="area-title">Tenant / Rental</span>
                            <span className="area-desc">Lease agreements, rent contracts, property disputes</span>
                        </button>
                        <button className="area-btn" onClick={() => setLegalArea('employment')}>
                            <span className="area-icon">💼</span>
                            <span className="area-title">Employment</span>
                            <span className="area-desc">Job contracts, offer letters, termination, NDA, non-compete</span>
                        </button>
                    </div>
                </div>
            )}

            {/* Step 2: Document Upload */}
            {legalArea && !result && (
                <div className="step-section">
                    <div className="step-header-row">
                        <h3 className="step-label">
                            Step 2: Upload Your {legalArea === 'tenant' ? 'Rental' : 'Employment'} Contract
                        </h3>
                        <button className="btn btn-ghost btn-sm" onClick={() => { setLegalArea(''); setResult(null); setError(null); setValidationError(null); }}>
                            ← Change Area
                        </button>
                    </div>

                    <div className="search-mode-toggle">
                        <button className={`mode-btn ${mode === 'file' ? 'active' : ''}`} onClick={() => setMode('file')}>
                            📄 Upload File
                        </button>
                        <button className={`mode-btn ${mode === 'text' ? 'active' : ''}`} onClick={() => setMode('text')}>
                            ✍️ Paste Text
                        </button>
                    </div>

                    {mode === 'file' ? (
                        <div
                            className={`upload-dropzone ${dragOver ? 'dragover' : ''} ${file ? 'has-file' : ''}`}
                            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                            onDragLeave={() => setDragOver(false)}
                            onDrop={(e) => { e.preventDefault(); setDragOver(false); setFile(e.dataTransfer.files[0]); }}
                        >
                            <div className="dropzone-content">
                                {file ? (
                                    <>
                                        <div className="file-icon">📄</div>
                                        <p className="file-name">{file.name}</p>
                                        <p className="file-size">{(file.size / 1024).toFixed(1)} KB</p>
                                        <button className="btn btn-ghost" onClick={() => setFile(null)}>Remove</button>
                                    </>
                                ) : (
                                    <>
                                        <div className="upload-icon">📁</div>
                                        <h3>Drop your contract here</h3>
                                        <p>or click to browse</p>
                                        <p className="upload-hint">Supports TXT, PDF, DOC, DOCX</p>
                                    </>
                                )}
                                <input type="file" accept=".txt,.pdf,.doc,.docx,.md" onChange={(e) => setFile(e.target.files[0])} className="file-input-hidden" />
                            </div>
                        </div>
                    ) : (
                        <textarea
                            className="text-input-area"
                            placeholder={legalArea === 'tenant'
                                ? "Paste your rental agreement text here...\n\nExample: 'This rental agreement is entered into between the landlord Mr. X and the tenant Ms. Y for a monthly rent of Rs 15,000 with a security deposit of Rs 45,000...'"
                                : "Paste your employment contract text here...\n\nExample: 'This employment agreement is between XYZ Pvt Ltd and the employee for the position of Software Engineer with a monthly salary of Rs 80,000...'"
                            }
                            value={textInput}
                            onChange={(e) => setTextInput(e.target.value)}
                            rows={10}
                        />
                    )}

                    {/* Validation Error */}
                    {validationError && (
                        <div className="validation-error">
                            <span className="validation-icon">🚫</span>
                            <div>
                                <strong>Document Rejected</strong>
                                <p>{validationError}</p>
                            </div>
                        </div>
                    )}

                    <div className="analyze-controls">
                        <LanguageSelector selectedLang={selectedLang} onChange={setSelectedLang} />
                        <button
                            className="btn btn-primary btn-lg"
                            onClick={handleAnalyze}
                            disabled={loading || (mode === 'file' && !file) || (mode === 'text' && textInput.trim().length < 50)}
                        >
                            {loading ? (
                                <span className="btn-loading"><span className="spinner"></span> Analyzing clauses with AI...</span>
                            ) : (
                                '🔍 Analyze Contract Risk'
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
                        <h3 className="step-label">Risk Analysis Results</h3>
                        <button className="btn btn-ghost btn-sm" onClick={() => { setResult(null); setError(null); setValidationError(null); }}>
                            ← Analyze Another
                        </button>
                    </div>

                    {/* Overall Risk Score Gauge */}
                    <div className="risk-gauge-container">
                        <div className="risk-gauge">
                            <svg width="140" height="140" viewBox="0 0 120 120">
                                <circle cx="60" cy="60" r="54" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="8" />
                                <circle
                                    cx="60" cy="60" r="54" fill="none"
                                    stroke={getRiskColor(riskScore)}
                                    strokeWidth="8"
                                    strokeLinecap="round"
                                    strokeDasharray={circumference}
                                    strokeDashoffset={dashOffset}
                                    transform="rotate(-90 60 60)"
                                    style={{ transition: 'stroke-dashoffset 1s ease-out, stroke 0.5s ease' }}
                                />
                            </svg>
                            <div className="risk-gauge-text">
                                <span className="risk-score" style={{ color: getRiskColor(riskScore) }}>{riskScore}</span>
                                <span className="risk-label">{getRiskLabel(riskScore)}</span>
                            </div>
                        </div>
                        <div className="risk-summary">
                            <p>{result.analysis?.summary}</p>
                        </div>
                    </div>

                    {/* Per-Clause Risk Cards */}
                    {result.analysis?.clauses?.length > 0 && (
                        <div className="clause-section">
                            <h4>📋 Clause-by-Clause Analysis</h4>
                            <div className="clause-cards">
                                {result.analysis.clauses.map((c, i) => (
                                    <div key={i} className="clause-card" style={{ borderLeftColor: getClauseColor(c.riskLevel) }}>
                                        <div className="clause-header">
                                            <span className="clause-name">{c.clause}</span>
                                            <span className="clause-badge" style={{ background: getClauseColor(c.riskLevel) + '22', color: getClauseColor(c.riskLevel) }}>
                                                {c.riskLevel}
                                            </span>
                                        </div>
                                        <p className="clause-explanation">{c.explanation}</p>
                                        {c.suggestions && (
                                            <div className="clause-suggestion">
                                                <span className="suggestion-icon">💡</span>
                                                <span>{c.suggestions}</span>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* What You Should Do */}
                    {result.analysis?.whatYouShouldDo && (
                        <div className="action-card">
                            <h4>✅ What You Should Do</h4>
                            <div className="action-content">
                                {result.analysis.whatYouShouldDo.split('\n').map((line, i) => (
                                    <p key={i}>{line}</p>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Keywords */}
                    {result.keywordsFound?.length > 0 && (
                        <div className="keywords-found">
                            <h4>🔑 Keywords Detected</h4>
                            <div className="keywords-list">
                                {result.keywordsFound.map((kw, i) => (
                                    <span key={i} className="keyword-tag">{kw}</span>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
