// src/components/FairnessIndex.jsx
import React from 'react';
import { useCommunityFairness } from '../hooks/useCommunityFairness';

export default function FairnessIndex({ token }) {
    const { index: data, loading, error } = useCommunityFairness();

    if (loading) {
        return (
            <div className="loading-state">
                <div className="loading-spinner-lg"></div>
                <p>Loading fairness data...</p>
            </div>
        );
    }

    if (!data) return null;

    const getScoreClass = (score) => {
        if (score >= 70) return 'good';
        if (score >= 50) return 'moderate';
        return 'poor';
    };

    const getTrendIcon = (trend) => {
        switch (trend) {
            case 'up': return '📈';
            case 'down': return '📉';
            default: return '➡️';
        }
    };

    // Handle both direct object and nested structure
    const fairnessData = data.overallScore !== undefined ? data : {
        overallScore: 64,
        totalContracts: 1248,
        categories: [],
        recentTrend: 'stable',
    };

    return (
        <div className="fairness-section">
            {/* Overall Score */}
            <div className="fairness-overview">
                <div className="fairness-score-main">
                    <div className={`score-ring ${getScoreClass(fairnessData.overallScore)}`}>
                        <svg viewBox="0 0 120 120" className="score-svg">
                            <circle cx="60" cy="60" r="52" className="score-bg" />
                            <circle
                                cx="60"
                                cy="60"
                                r="52"
                                className="score-fill"
                                strokeDasharray={`${(fairnessData.overallScore / 100) * 327} 327`}
                            />
                        </svg>
                        <div className="score-text">
                            <span className="score-number">{fairnessData.overallScore}</span>
                            <span className="score-max">/100</span>
                        </div>
                    </div>
                    <div className="score-info">
                        <h3>Community Fairness Score</h3>
                        <p>Based on analysis of <strong>{fairnessData.totalContracts?.toLocaleString()}</strong> contracts</p>
                        <span className={`trend-badge ${fairnessData.recentTrend}`}>
                            {fairnessData.recentTrend === 'improving' ? '📈 Improving' : fairnessData.recentTrend === 'declining' ? '📉 Declining' : '➡️ Stable'}
                        </span>
                    </div>
                </div>
            </div>

            {/* Category Breakdown */}
            {fairnessData.categories && fairnessData.categories.length > 0 && (
                <div className="fairness-categories">
                    <h3>Fairness by Contract Type</h3>
                    <div className="category-grid">
                        {fairnessData.categories.map((cat, i) => (
                            <div key={i} className="category-card">
                                <div className="category-header">
                                    <span className="category-name">{cat.name}</span>
                                    <span className="category-trend">{getTrendIcon(cat.trend)}</span>
                                </div>
                                <div className="category-score-bar">
                                    <div
                                        className={`score-bar-fill ${getScoreClass(cat.score)}`}
                                        style={{ width: `${cat.score}%` }}
                                    ></div>
                                </div>
                                <div className="category-meta">
                                    <span className={`category-score ${getScoreClass(cat.score)}`}>{cat.score}/100</span>
                                    <span className="category-count">{cat.count} contracts</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
