// src/components/ContractList.jsx
import React, { useState } from 'react';

export default function ContractList({ contracts }) {
    const [expandedId, setExpandedId] = useState(null);

    if (!contracts || contracts.length === 0) {
        return (
            <div className="empty-state">
                <div className="empty-icon">📋</div>
                <h3>No contracts yet</h3>
                <p>Upload your first contract to get an AI-powered risk analysis.</p>
            </div>
        );
    }

    const getRiskClass = (score) => {
        if (score > 70) return 'high';
        if (score > 40) return 'medium';
        return 'low';
    };

    const getRiskLabel = (score) => {
        if (score > 70) return 'High Risk';
        if (score > 40) return 'Moderate';
        return 'Low Risk';
    };

    const formatDate = (dateStr) => {
        return new Date(dateStr).toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    return (
        <div className="contract-list">
            {contracts.map((contract) => (
                <div
                    key={contract._id}
                    className={`contract-card ${expandedId === contract._id ? 'expanded' : ''}`}
                >
                    <div
                        className="contract-card-header"
                        onClick={() =>
                            setExpandedId(expandedId === contract._id ? null : contract._id)
                        }
                    >
                        <div className="contract-info">
                            <div className="contract-file-icon">
                                {contract.originalFileName?.endsWith('.pdf') ? '📕' : '📄'}
                            </div>
                            <div>
                                <h3 className="contract-name">{contract.originalFileName}</h3>
                                <span className="contract-date">{formatDate(contract.createdAt)}</span>
                            </div>
                        </div>
                        <div className="contract-status-area">
                            {contract.analysis && (
                                <div className={`risk-badge-sm ${getRiskClass(contract.analysis.riskScore)}`}>
                                    <span className="badge-score">{contract.analysis.riskScore}</span>
                                    <span className="badge-label">{getRiskLabel(contract.analysis.riskScore)}</span>
                                </div>
                            )}
                            <span className={`status-tag ${contract.status}`}>
                                {contract.status === 'analyzed' ? '✅ Analyzed' : '⏳ Pending'}
                            </span>
                            <span className="expand-arrow">{expandedId === contract._id ? '▲' : '▼'}</span>
                        </div>
                    </div>

                    {expandedId === contract._id && contract.analysis && (
                        <div className="contract-details">
                            <div className="detail-grid">
                                <div className="detail-card">
                                    <span className="detail-label">Risk Score</span>
                                    <span className={`detail-value risk-${getRiskClass(contract.analysis.riskScore)}`}>
                                        {contract.analysis.riskScore}/100
                                    </span>
                                </div>
                                <div className="detail-card">
                                    <span className="detail-label">Dispute Timeline</span>
                                    <span className="detail-value">{contract.analysis.disputeTimeline}</span>
                                </div>
                                <div className="detail-card full-width">
                                    <span className="detail-label">AI Summary</span>
                                    <p className="detail-text">{contract.analysis.summary}</p>
                                </div>
                            </div>

                            {contract.analysis.risks && contract.analysis.risks.length > 0 && (
                                <div className="flagged-items">
                                    <h4>Flagged Clauses</h4>
                                    {contract.analysis.risks.map((risk, i) => (
                                        <div key={i} className={`risk-item severity-${risk.severity}`}>
                                            <div className="risk-badge">{risk.severity.toUpperCase()}</div>
                                            <div>
                                                <strong>{risk.clause}</strong>
                                                <p>{risk.description}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
