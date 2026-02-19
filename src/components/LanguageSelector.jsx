// src/components/LanguageSelector.jsx
import React from 'react';

const LANGUAGES = [
    { code: 'en', label: 'English', flag: '🇬🇧' },
    { code: 'hi', label: 'Hindi', flag: '🇮🇳' },
    { code: 'ta', label: 'Tamil', flag: '🇮🇳' },
    { code: 'te', label: 'Telugu', flag: '🇮🇳' },
    { code: 'ml', label: 'Malayalam', flag: '🇮🇳' },
    { code: 'bn', label: 'Bengali', flag: '🇮🇳' },
    { code: 'kn', label: 'Kannada', flag: '🇮🇳' },
    { code: 'mr', label: 'Marathi', flag: '🇮🇳' },
    { code: 'gu', label: 'Gujarati', flag: '🇮🇳' },
    { code: 'pa', label: 'Punjabi', flag: '🇮🇳' },
    { code: 'ur', label: 'Urdu', flag: '🇮🇳' },
];

export default function LanguageSelector({ selectedLang, onChange }) {
    return (
        <div className="language-selector">
            <label className="lang-label">🌐 Language</label>
            <select
                className="lang-select"
                value={selectedLang}
                onChange={(e) => onChange(e.target.value)}
            >
                {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                        {lang.flag} {lang.label}
                    </option>
                ))}
            </select>
        </div>
    );
}

export { LANGUAGES };
