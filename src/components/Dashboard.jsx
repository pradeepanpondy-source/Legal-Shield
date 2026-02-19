// src/components/Dashboard.jsx
import React, { useState, useEffect } from 'react';
import ContractUpload from './ContractUpload';
import ContractList from './ContractList';
import FairnessIndex from './FairnessIndex';
import LegalSearch from './LegalSearch';
import ContractAnalyzer from './ContractAnalyzer';
import DisputeAdvisor from './DisputeAdvisor';
import ActSearchBar from './ActSearchBar';

export default function Dashboard({ token, user, onLogout }) {
    const [contracts, setContracts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('act-search');

    async function fetchContracts() {
        setLoading(true);
        try {
            const res = await fetch('/api/contracts', {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to load contracts');
            setContracts(data);
        } catch (e) {
            console.error(e.message);
            setContracts([]);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchContracts();
    }, []);

    return (
        <div className="dashboard">
            {/* Sidebar */}
            <aside className="sidebar">
                <div className="sidebar-brand">
                    <span className="sidebar-icon">⚖️</span>
                    <span className="sidebar-title">LegalShield</span>
                </div>
                <nav className="sidebar-nav">
                    <button
                        className={`sidebar-link ${activeTab === 'act-search' ? 'active' : ''}`}
                        onClick={() => setActiveTab('act-search')}
                    >
                        <span className="nav-icon">📚</span>
                        <span>Learn Acts</span>
                    </button>
                    <button
                        className={`sidebar-link ${activeTab === 'legal-search' ? 'active' : ''}`}
                        onClick={() => setActiveTab('legal-search')}
                    >
                        <span className="nav-icon">🔍</span>
                        <span>Legal Search</span>
                    </button>
                    <button
                        className={`sidebar-link ${activeTab === 'contract-risk' ? 'active' : ''}`}
                        onClick={() => setActiveTab('contract-risk')}
                    >
                        <span className="nav-icon">⚖️</span>
                        <span>Contract Risk</span>
                    </button>
                    <button
                        className={`sidebar-link ${activeTab === 'dispute' ? 'active' : ''}`}
                        onClick={() => setActiveTab('dispute')}
                    >
                        <span className="nav-icon">🗂️</span>
                        <span>Dispute Advisor</span>
                    </button>
                    <button
                        className={`sidebar-link ${activeTab === 'contracts' ? 'active' : ''}`}
                        onClick={() => setActiveTab('contracts')}
                    >
                        <span className="nav-icon">📄</span>
                        <span>My Contracts</span>
                    </button>
                    <button
                        className={`sidebar-link ${activeTab === 'upload' ? 'active' : ''}`}
                        onClick={() => setActiveTab('upload')}
                    >
                        <span className="nav-icon">⬆️</span>
                        <span>Upload Contract</span>
                    </button>
                    <button
                        className={`sidebar-link ${activeTab === 'fairness' ? 'active' : ''}`}
                        onClick={() => setActiveTab('fairness')}
                    >
                        <span className="nav-icon">📊</span>
                        <span>Fairness Index</span>
                    </button>
                    <button
                        className={`sidebar-link ${activeTab === 'info' ? 'active' : ''}`}
                        onClick={() => setActiveTab('info')}
                    >
                        <span className="nav-icon">💡</span>
                        <span>Legal Info</span>
                    </button>
                </nav>
                <div className="sidebar-footer">
                    <div className="user-info">
                        <div className="user-avatar">{user.name.charAt(0).toUpperCase()}</div>
                        <div className="user-details">
                            <span className="user-name">{user.name}</span>
                            <span className="user-email">{user.email}</span>
                        </div>
                    </div>
                    <button className="btn btn-logout" onClick={onLogout}>
                        Logout
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="main-content">
                <header className="main-header">
                    <div>
                        <h1 className="page-title">
                            {activeTab === 'act-search' && 'Learn Acts & Policies'}
                            {activeTab === 'contracts' && 'My Contracts'}
                            {activeTab === 'upload' && 'Upload Contract'}
                            {activeTab === 'fairness' && 'Community Fairness Index'}
                            {activeTab === 'legal-search' && 'Legal Acts Search'}
                            {activeTab === 'contract-risk' && 'Contract Risk Analyzer'}
                            {activeTab === 'dispute' && 'Dispute Advisor'}
                            {activeTab === 'info' && 'Legal Information'}
                        </h1>
                        <p className="page-subtitle">
                            {activeTab === 'act-search' && 'Search and explore Indian acts, laws, and policies to learn your rights'}
                            {activeTab === 'contracts' && 'View and manage your analyzed contracts'}
                            {activeTab === 'upload' && 'Upload a contract for AI-powered analysis'}
                            {activeTab === 'fairness' && 'Community-driven fairness metrics and trends'}
                            {activeTab === 'legal-search' && 'Upload a document to find relevant Indian laws and get AI-powered explanations'}
                            {activeTab === 'contract-risk' && 'Upload a contract to extract clauses, detect risks, and get AI-powered suggestions'}
                            {activeTab === 'dispute' && 'Describe your dispute to get classified escalation options with timeline and cost estimates'}
                            {activeTab === 'info' && 'Clear legal explanations tailored for you'}
                        </p>
                    </div>
                </header>

                <div className="main-body">
                    {activeTab === 'act-search' && (
                        <ActSearchBar token={token} />
                    )}

                    {activeTab === 'contracts' && (
                        loading ? (
                            <div className="loading-state">
                                <div className="loading-spinner-lg"></div>
                                <p>Loading your contracts...</p>
                            </div>
                        ) : contracts.length === 0 ? (
                            <div className="empty-state">
                                <span className="empty-icon-lg">📄</span>
                                <h3>No contracts yet</h3>
                                <p>Upload a contract to get started with AI-powered analysis.</p>
                                <button className="btn btn-primary" onClick={() => setActiveTab('upload')}>Upload Contract</button>
                            </div>
                        ) : (
                            <ContractList contracts={contracts} />
                        )
                    )}

                    {activeTab === 'upload' && (
                        <ContractUpload token={token} onUploadSuccess={fetchContracts} />
                    )}

                    {activeTab === 'fairness' && (
                        <FairnessIndex token={token} />
                    )}

                    {activeTab === 'legal-search' && (
                        <LegalSearch token={token} />
                    )}

                    {activeTab === 'contract-risk' && (
                        <ContractAnalyzer token={token} />
                    )}

                    {activeTab === 'dispute' && (
                        <DisputeAdvisor token={token} />
                    )}

                    {activeTab === 'info' && (
                        <div className="info-section">
                            <div className="info-grid">
                                <div className="info-card">
                                    <div className="info-card-icon">🏠</div>
                                    <h3>First-Time Renters</h3>
                                    <p>Understand your rental agreement, know your rights as a tenant, and identify unfair clauses before signing.</p>
                                </div>
                                <div className="info-card">
                                    <div className="info-card-icon">💼</div>
                                    <h3>Gig Workers</h3>
                                    <p>Review freelance contracts, understand payment terms, IP rights, and non-compete clauses that may affect you.</p>
                                </div>
                                <div className="info-card">
                                    <div className="info-card-icon">🏢</div>
                                    <h3>Small Businesses</h3>
                                    <p>Analyze vendor agreements, partnership contracts, and service-level agreements to protect your business interests.</p>
                                </div>
                                <div className="info-card">
                                    <div className="info-card-icon">👨‍💼</div>
                                    <h3>Young Professionals</h3>
                                    <p>Navigate employment contracts, understand non-disclosure agreements, and stock option plans with confidence.</p>
                                </div>
                            </div>
                            <div className="info-banner">
                                <div className="info-banner-content">
                                    <h3>🤖 How Our AI Helps</h3>
                                    <ul>
                                        <li><strong>Risk Identification:</strong> Automatically flags unfavorable clauses and terms</li>
                                        <li><strong>Dispute Timeline Prediction:</strong> Estimates potential dispute resolution timelines</li>
                                        <li><strong>Fairness Scoring:</strong> Community-driven fairness ratings for contract types</li>
                                        <li><strong>Plain Language Summaries:</strong> Complex legal text translated to simple English</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
