// src/components/Register.jsx
import React, { useState } from 'react';

export default function Register({ onRegister }) {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);
    const [loading, setLoading] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        setSuccess(null);
        try {
            const result = await onRegister(email, password, name);
            if (result.needsEmailConfirmation) {
                setSuccess('Account created! Please check your email and click the confirmation link to sign in.');
            } else {
                // Session returned — user is auto-logged in, App.jsx will redirect to Dashboard
                setSuccess('Account created! Signing you in...');
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={submit} className="auth-form">
            {success && <p className="success-msg">{success}</p>}
            <div className="form-group">
                <label htmlFor="reg-name">Full Name</label>
                <input
                    id="reg-name"
                    required
                    placeholder="Enter your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />
            </div>
            <div className="form-group">
                <label htmlFor="reg-email">Email Address</label>
                <input
                    id="reg-email"
                    required
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                />
            </div>
            <div className="form-group">
                <label htmlFor="reg-password">Password</label>
                <input
                    id="reg-password"
                    required
                    type="password"
                    placeholder="Create a strong password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? (
                    <span className="btn-loading"><span className="spinner"></span> Registering...</span>
                ) : (
                    'Create Account'
                )}
            </button>
            {error && <p className="error-msg">{error}</p>}
        </form>
    );
}
