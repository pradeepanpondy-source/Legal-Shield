// src/hooks/useCommunityFairness.js
import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

export function useCommunityFairness() {
    const [index, setIndex] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        async function fetchIndex() {
            try {
                const { data: { session } } = await supabase.auth.getSession();
                if (!session) throw new Error('User not authenticated');

                const res = await fetch('/api/community-fairness-index', {
                    headers: {
                        Authorization: `Bearer ${session.access_token}`,
                    },
                });

                if (!res.ok) {
                    const errMsg = await res.text();
                    throw new Error(errMsg || 'Failed to fetch community index');
                }

                const data = await res.json();
                setIndex(data.communityFairnessIndex);
            } catch (err) {
                setError(err.message);
                // Fallback mock data for demo
                setIndex({
                    overallScore: 64,
                    totalContracts: 1248,
                    categories: [
                        { name: 'Rental Agreements', score: 52, count: 423, trend: 'up' },
                        { name: 'Freelance Contracts', score: 71, count: 312, trend: 'up' },
                        { name: 'Employment Contracts', score: 68, count: 287, trend: 'down' },
                        { name: 'Vendor Agreements', score: 59, count: 156, trend: 'stable' },
                        { name: 'NDA / Confidentiality', score: 75, count: 70, trend: 'up' },
                    ],
                    recentTrend: 'improving',
                });
            } finally {
                setLoading(false);
            }
        }

        fetchIndex();
    }, []);

    return { index, loading, error };
}
