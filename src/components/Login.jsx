// src/components/Login.jsx
import React, { useState } from 'react';

export default function Login({ onLogin }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            await onLogin(email, password);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={submit} className="auth-form">
            <div className="form-group">
                <label htmlFor="login-email">Email Address</label>
                <input
                    id="login-email"
                    required
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                />
            </div>
            <div className="form-group">
                <label htmlFor="login-password">Password</label>
                <input
                    id="login-password"
                    required
                    type="password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? (
                    <span className="btn-loading"><span className="spinner"></span> Signing in...</span>
                ) : (
                    'Sign In'
                )}
            </button>
            {error && <p className="error-msg">{error}</p>}
        </form>
    );
}
