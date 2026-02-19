// src/components/ActSearchBar.jsx
import React, { useState } from 'react';
import { supabase } from '../supabaseClient';

export default function ActSearchBar({ token }) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);
    const [expandedId, setExpandedId] = useState(null);

    const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000';

    const handleSearch = async (searchQuery) => {
        const q = (searchQuery || query).trim();
        if (q.length < 2) return;

        setLoading(true);
        setSearched(true);

        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) throw new Error('You must be logged in');

            const res = await fetch(`${BACKEND_URL}/api/search-acts?q=${encodeURIComponent(q)}&limit=20`, {
                headers: { Authorization: `Bearer ${session.access_token}` },
            });

            if (!res.ok) throw new Error('Search failed');
            const data = await res.json();
            setResults(data.results || []);
        } catch (err) {
            console.error('Search error:', err);
            setResults([]);
        } finally {
            setLoading(false);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') handleSearch();
    };

    return (
        <div className="act-search">
            {/* Search Bar */}
            <div className="act-search-bar">
                <div className="search-input-wrap">
                    <span className="search-icon-left">🔍</span>
                    <input
                        type="text"
                        className="act-search-input"
                        placeholder="Search for an Act or Policy (e.g., Contract Act, Labour Law, Tenancy...)"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={handleKeyDown}
                    />
                    {query && (
                        <button className="search-clear" onClick={() => { setQuery(''); setResults([]); setSearched(false); }}>✕</button>
                    )}
                </div>
                <button
                    className="btn btn-primary"
                    onClick={() => handleSearch()}
                    disabled={loading || query.trim().length < 2}
                >
                    {loading ? <span className="spinner"></span> : 'Search'}
                </button>
            </div>

            {/* Results */}
            {loading && (
                <div className="act-search-loading">
                    <div className="loading-spinner-lg"></div>
                    <p>Searching acts and policies...</p>
                </div>
            )}

            {!loading && searched && results.length === 0 && (
                <div className="act-search-empty">
                    <span className="empty-icon">📭</span>
                    <p>No acts or policies found for "<strong>{query}</strong>"</p>
                    <p className="empty-hint">Try different keywords like "property", "labour", "consumer", "marriage"</p>
                </div>
            )}

            {!loading && results.length > 0 && (
                <div className="act-results">
                    <p className="results-count">{results.length} act{results.length !== 1 ? 's' : ''} found</p>
                    <div className="act-results-list">
                        {results.map((act) => (
                            <div
                                key={act.id}
                                className={`act-result-card ${expandedId === act.id ? 'expanded' : ''}`}
                                onClick={() => setExpandedId(expandedId === act.id ? null : act.id)}
                            >
                                <div className="act-result-header">
                                    <div className="act-result-meta">
                                        <strong className="act-result-title">{act.title}</strong>
                                        {act.act_id && <span className="act-result-id">{act.act_id}</span>}
                                        {act.enactment_date && <span className="act-result-date">📅 {act.enactment_date}</span>}
                                    </div>
                                    <span className="act-expand-icon">{expandedId === act.id ? '▲' : '▼'}</span>
                                </div>

                                {act.description && (
                                    <p className="act-result-desc">
                                        {expandedId === act.id ? act.description : act.description.substring(0, 150) + (act.description.length > 150 ? '...' : '')}
                                    </p>
                                )}

                                {expandedId === act.id && (
                                    <div className="act-result-detail">
                                        {act.content && (
                                            <div className="act-content-preview">
                                                <h5>📖 Content Preview</h5>
                                                <p>{act.content}</p>
                                            </div>
                                        )}

                                        {act.keywords && act.keywords.length > 0 && (
                                            <div className="act-keywords">
                                                <h5>🏷️ Keywords</h5>
                                                <div className="keywords-list">
                                                    {act.keywords.slice(0, 12).map((kw, i) => (
                                                        <span
                                                            key={i}
                                                            className="keyword-tag clickable"
                                                            onClick={(e) => { e.stopPropagation(); setQuery(kw); handleSearch(kw); }}
                                                        >
                                                            {kw}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
