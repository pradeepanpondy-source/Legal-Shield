// src/App.jsx
import React, { useState } from 'react';
import { useAuth } from './hooks/useAuth';
import Register from './components/Register';
import Login from './components/Login';
import Dashboard from './components/Dashboard';

function App() {
    const { user, session, loading, signUp, signIn, signOut } = useAuth();
    const [showRegister, setShowRegister] = useState(false);

    if (loading) {
        return (
            <div className="auth-page">
                <div className="loading-state">
                    <div className="loading-spinner-lg"></div>
                    <p>Loading...</p>
                </div>
            </div>
        );
    }

    if (!session) {
        return (
            <div className="auth-page">
                <div className="auth-bg-shapes">
                    <div className="shape shape-1"></div>
                    <div className="shape shape-2"></div>
                    <div className="shape shape-3"></div>
                </div>
                <div className="auth-container">
                    <div className="auth-brand">
                        <div className="brand-icon">⚖️</div>
                        <h1>Preventive Legal Support</h1>
                        <p className="brand-tagline">AI-powered contract analysis &amp; risk assessment for individuals and businesses in India</p>
                    </div>
                    <div className="auth-card">
                        <div className="auth-tabs">
                            <button
                                className={`auth-tab ${!showRegister ? 'active' : ''}`}
                                onClick={() => setShowRegister(false)}
                            >
                                Login
                            </button>
                            <button
                                className={`auth-tab ${showRegister ? 'active' : ''}`}
                                onClick={() => setShowRegister(true)}
                            >
                                Register
                            </button>
                        </div>
                        {showRegister ? (
                            <Register onRegister={signUp} />
                        ) : (
                            <Login onLogin={signIn} />
                        )}
                    </div>
                </div>
            </div>
        );
    }

    const displayUser = {
        name: user?.user_metadata?.name || user?.email?.split('@')[0] || 'User',
        email: user?.email || '',
    };

    return (
        <Dashboard
            token={session.access_token}
            user={displayUser}
            onLogout={signOut}
        />
    );
}

export default App;
