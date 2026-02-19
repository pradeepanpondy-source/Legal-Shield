// src/components/LegalSearch.jsx
import React, { useState } from 'react';
import { supabase } from '../supabaseClient';
import LanguageSelector from './LanguageSelector';

export default function LegalSearch({ token }) {
    const [file, setFile] = useState(null);
    const [textInput, setTextInput] = useState('');
    const [mode, setMode] = useState('file'); // 'file' or 'text'
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);
    const [dragOver, setDragOver] = useState(false);
    const [selectedLang, setSelectedLang] = useState('en');

    const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000';

    const handleAnalyze = async () => {
        setError(null);
        setResult(null);

        if (mode === 'file' && !file) {
            setError('Please select a document to analyze.');
            return;
        }
        if (mode === 'text' && textInput.trim().length < 20) {
            setError('Please enter at least 20 characters of text to analyze.');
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
                formData.append('targetLanguage', selectedLang);

                res = await fetch(`${BACKEND_URL}/api/upload-document`, {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${session.access_token}`,
                    },
                    body: formData,
                });
            } else {
                res = await fetch(`${BACKEND_URL}/api/upload-document`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${session.access_token}`,
                    },
                    body: JSON.stringify({ text: textInput, targetLanguage: selectedLang }),
                });
            }

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || 'Analysis failed');
            }

            const data = await res.json();
            setResult(data);
            setFile(null);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="legal-search">
            {/* Mode Toggle */}
            <div className="search-mode-toggle">
                <button
                    className={`mode-btn ${mode === 'file' ? 'active' : ''}`}
                    onClick={() => setMode('file')}
                >
                    📄 Upload Document
                </button>
                <button
                    className={`mode-btn ${mode === 'text' ? 'active' : ''}`}
                    onClick={() => setMode('text')}
                >
                    ✍️ Paste Text
                </button>
            </div>

            {/* Input Area */}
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
                                <h3>Drop your document here</h3>
                                <p>or click to browse</p>
                                <p className="upload-hint">Supports TXT, PDF, DOC, DOCX files</p>
                            </>
                        )}
                        <input
                            type="file"
                            accept=".txt,.pdf,.doc,.docx,.md"
                            onChange={(e) => setFile(e.target.files[0])}
                            className="file-input-hidden"
                        />
                    </div>
                </div>
            ) : (
                <textarea
                    className="text-input-area"
                    placeholder="Paste your contract, agreement, or legal document text here...\n\nExample: 'This rental agreement is entered into between the landlord and the tenant for a monthly rent of Rs 15,000 with a security deposit of Rs 45,000...'"
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    rows={8}
                />
            )}

            <div className="analyze-controls">
                <LanguageSelector selectedLang={selectedLang} onChange={setSelectedLang} />
                <button
                    className="btn btn-primary btn-lg"
                    onClick={handleAnalyze}
                    disabled={loading || (mode === 'file' && !file) || (mode === 'text' && textInput.trim().length < 20)}
                >
                    {loading ? (
                        <span className="btn-loading"><span className="spinner"></span> Analyzing with AI...</span>
                    ) : (
                        '⚖️ Find Relevant Laws & Explain'
                    )}
                </button>
            </div>

            {error && <p className="error-msg">{error}</p>}

            {/* Results */}
            {result && (
                <div className="legal-result">
                    {/* Matched Documents */}
                    {result.matchedDocuments && result.matchedDocuments.length > 0 && (
                        <div className="matched-docs">
                            <h4>📚 Matched Acts & Policies</h4>
                            <div className="matched-docs-grid">
                                {result.matchedDocuments.map((doc, i) => (
                                    <div key={doc.id || i} className="matched-doc-card">
                                        <div className="matched-doc-rank">#{i + 1}</div>
                                        <div className="matched-doc-info">
                                            <strong>{doc.title}</strong>
                                            {doc.act_id && <p style={{ color: 'var(--primary-light)', fontSize: '0.75rem', marginBottom: '0.15rem' }}>{doc.act_id}</p>}
                                            {doc.description && <p>{doc.description.substring(0, 120)}{doc.description.length > 120 ? '...' : ''}</p>}
                                        </div>
                                        <div className="matched-doc-score">
                                            <span className="score-pill">{doc.score} matches</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Keywords */}
                    {result.keywordsFound && result.keywordsFound.length > 0 && (
                        <div className="keywords-found">
                            <h4>🔑 Keywords Detected</h4>
                            <div className="keywords-list">
                                {result.keywordsFound.map((kw, i) => (
                                    <span key={i} className="keyword-tag">{kw}</span>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* AI Explanation */}
                    {result.explanation && (
                        <div className="ai-explanation">
                            <div className="explanation-header">
                                <span className="ai-badge">🤖 AI Legal Analysis</span>
                            </div>
                            <div className="explanation-content">
                                {result.explanation.split('\n').map((line, i) => {
                                    if (line.startsWith('## ')) return <h3 key={i}>{line.replace('## ', '')}</h3>;
                                    if (line.startsWith('### ')) return <h4 key={i}>{line.replace('### ', '')}</h4>;
                                    if (line.startsWith('**') && line.endsWith('**')) return <p key={i}><strong>{line.replace(/\*\*/g, '')}</strong></p>;
                                    if (line.startsWith('- ')) return <li key={i}>{line.replace('- ', '')}</li>;
                                    if (line.trim() === '') return <br key={i} />;
                                    return <p key={i}>{line}</p>;
                                })}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
