// server/server.js
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { createClient } from '@supabase/supabase-js';
import OpenAI from 'openai';
import dotenv from 'dotenv';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ── Load local acts data ──
let LOCAL_ACTS = [];
try {
    const raw = readFileSync(join(__dirname, 'data', 'indian_acts.json'), 'utf-8');
    LOCAL_ACTS = JSON.parse(raw).map((act, i) => ({ ...act, id: `local-${i + 1}` }));
    console.log(`Loaded ${LOCAL_ACTS.length} acts from local JSON`);
} catch (err) {
    console.error('Failed to load acts JSON:', err.message);
}

const app = express();
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json({ limit: '10mb' }));

// ── Supabase (service role for DB access) ──
let supabase = null;
try {
    if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
        supabase = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_SERVICE_ROLE_KEY
        );
        console.log('Supabase client initialized');
    } else {
        console.warn('⚠️  SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set — auth and DB features disabled');
    }
} catch (err) {
    console.error('Supabase init failed:', err.message);
}

// ── OpenAI ──
let openai = null;
try {
    if (process.env.OPENAI_API_KEY) {
        openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
        console.log('OpenAI client initialized');
    } else {
        console.warn('⚠️  OPENAI_API_KEY not set — AI analysis and translation disabled');
    }
} catch (err) {
    console.error('OpenAI init failed:', err.message);
}

// ── Multer: in-memory file upload ──
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

// ── Supported languages for translation ──
const SUPPORTED_LANGUAGES = {
    en: 'English',
    ta: 'Tamil',
    hi: 'Hindi',
    te: 'Telugu',
    ml: 'Malayalam',
    bn: 'Bengali',
    kn: 'Kannada',
    mr: 'Marathi',
    gu: 'Gujarati',
    pa: 'Punjabi',
    ur: 'Urdu',
};

// ═══════════════════════════════════════════════════════════════
// AUTH MIDDLEWARE
// ═══════════════════════════════════════════════════════════════
async function authenticate(req, res, next) {
    if (!supabase) {
        return res.status(503).json({ error: 'Authentication service unavailable. Please configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.' });
    }
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Missing Bearer token' });
    }
    const token = auth.substring(7);
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (error || !user) {
        return res.status(401).json({ error: 'Invalid token' });
    }
    req.user = user;
    next();
}

// Optional auth: tries to authenticate but proceeds even if it fails
async function optionalAuth(req, res, next) {
    if (!supabase) return next();
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) return next();
    try {
        const token = auth.substring(7);
        const { data: { user } } = await supabase.auth.getUser(token);
        if (user) req.user = user;
    } catch (e) { /* proceed anyway */ }
    next();
}

// ═══════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════

// ── Extract keywords from text ──
function extractKeywords(text) {
    const legalTerms = [
        'rent', 'rental', 'tenant', 'landlord', 'lease', 'eviction', 'deposit', 'security',
        'employment', 'employer', 'employee', 'wages', 'salary', 'termination', 'notice',
        'contract', 'agreement', 'breach', 'liability', 'indemnity', 'arbitration',
        'consumer', 'goods', 'services', 'deficiency', 'complaint', 'compensation',
        'property', 'transfer', 'sale', 'purchase', 'registration', 'stamp',
        'company', 'director', 'shareholder', 'incorporation', 'dissolution',
        'trademark', 'copyright', 'patent', 'intellectual property', 'infringement',
        'data', 'privacy', 'personal', 'information', 'consent', 'processing',
        'gig', 'freelance', 'independent contractor', 'platform', 'worker',
        'non-compete', 'non-disclosure', 'confidentiality', 'nda',
        'insurance', 'claim', 'premium', 'coverage', 'policy',
        'tax', 'income', 'gst', 'tds', 'deduction',
        'partnership', 'firm', 'partner',
        'cheque', 'dishonour', 'negotiable', 'instrument',
        'labour', 'labor', 'factory', 'industrial', 'dispute', 'strike',
        'marriage', 'divorce', 'maintenance', 'custody', 'domestic violence',
        'succession', 'will', 'inheritance', 'heir', 'probate',
        'provident fund', 'gratuity', 'bonus', 'overtime', 'retrenchment',
        'unfair', 'clause', 'penalty', 'forfeiture', 'obligation',
    ];

    const lower = text.toLowerCase();
    const found = legalTerms.filter(term => lower.includes(term));

    const stopWords = new Set([
        'that', 'this', 'with', 'from', 'have', 'will', 'been', 'were', 'they',
        'their', 'them', 'than', 'then', 'what', 'when', 'where', 'which', 'while',
        'would', 'could', 'should', 'shall', 'must', 'also', 'such', 'other',
        'each', 'every', 'both', 'some', 'many', 'more', 'most', 'very', 'just',
        'about', 'above', 'after', 'before', 'between', 'under', 'over', 'into',
    ]);

    const words = lower.match(/\b[a-z]{4,}\b/g) || [];
    const significant = words.filter(w => !stopWords.has(w));
    const unique = [...new Set([...found, ...significant])];

    return unique.slice(0, 50);
}

// ── Validate upload: detect fake/irrelevant/gibberish content ──
function validateUpload(text, legalArea) {
    if (!text || text.trim().length < 50) {
        return { valid: false, reason: 'Document is too short. Please provide at least a few sentences for analysis.' };
    }

    const alphaChars = (text.match(/[a-zA-Z]/g) || []).length;
    const totalChars = text.replace(/\s/g, '').length;
    if (totalChars > 0 && alphaChars / totalChars < 0.5) {
        return { valid: false, reason: 'The uploaded content appears to contain random characters or corrupted data. Please upload a valid legal document.' };
    }

    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 10);
    if (sentences.length < 2) {
        return { valid: false, reason: 'The document does not appear to contain enough structured text. Please provide a complete contract or legal document.' };
    }

    const tenantTerms = ['rent', 'rental', 'tenant', 'landlord', 'lease', 'deposit', 'security deposit',
        'eviction', 'property', 'premises', 'maintenance', 'agreement', 'contract', 'occupancy',
        'notice period', 'monthly', 'advance', 'repair', 'electricity', 'water', 'flat', 'house',
        'apartment', 'room', 'accommodation', 'dwelling', 'licensee', 'licensor'];

    const employmentTerms = ['employment', 'employer', 'employee', 'salary', 'wages', 'termination',
        'notice', 'resignation', 'probation', 'compensation', 'benefits', 'leave', 'overtime',
        'bonus', 'gratuity', 'provident fund', 'non-compete', 'confidentiality', 'nda',
        'working hours', 'designation', 'appointment', 'joining', 'relieving', 'offer letter',
        'contract', 'agreement', 'company', 'organization', 'firm', 'job', 'position', 'role'];

    const generalLegalTerms = ['contract', 'agreement', 'clause', 'terms', 'conditions', 'party',
        'parties', 'obligation', 'liability', 'indemnity', 'breach', 'dispute', 'arbitration',
        'jurisdiction', 'governing law', 'force majeure', 'penalty', 'damages', 'warranty',
        'representation', 'covenant', 'schedule', 'annexure', 'witness', 'execute', 'signed'];

    const lower = text.toLowerCase();
    let relevantTerms;
    if (legalArea === 'tenant') {
        relevantTerms = [...tenantTerms, ...generalLegalTerms];
    } else if (legalArea === 'employment') {
        relevantTerms = [...employmentTerms, ...generalLegalTerms];
    } else {
        relevantTerms = [...tenantTerms, ...employmentTerms, ...generalLegalTerms];
    }

    const matchedTerms = relevantTerms.filter(t => lower.includes(t));
    if (matchedTerms.length < 2) {
        const areaName = legalArea === 'tenant' ? 'rental/tenant' : legalArea === 'employment' ? 'employment' : 'legal';
        return {
            valid: false,
            reason: `The uploaded content does not appear to be a ${areaName} document. We found very few relevant legal terms. Please upload a valid ${areaName} contract or agreement.`,
        };
    }

    const wordCounts = {};
    const words = lower.match(/\b[a-z]{3,}\b/g) || [];
    for (const w of words) {
        wordCounts[w] = (wordCounts[w] || 0) + 1;
    }
    const totalWords = words.length;
    for (const [word, count] of Object.entries(wordCounts)) {
        if (totalWords > 20 && count / totalWords > 0.3) {
            return { valid: false, reason: `The document appears to contain repetitive or nonsensical content (word "${word}" appears excessively). Please upload a genuine legal document.` };
        }
    }

    return { valid: true, reason: '' };
}

// ── Translate text via OpenAI ──
async function translateText(text, targetLangCode) {
    if (!targetLangCode || targetLangCode === 'en') return text;
    if (!openai) return text; // OpenAI not configured

    const langName = SUPPORTED_LANGUAGES[targetLangCode];
    if (!langName) return text;

    try {
        const completion = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [
                {
                    role: 'system',
                    content: `You are a professional translator. Translate the following text into ${langName}. Preserve all formatting, markdown, headings, bullet points, and structure. Only translate, do not add or remove any information.`,
                },
                { role: 'user', content: text },
            ],
            max_tokens: 2000,
            temperature: 0.2,
        });
        return completion.choices[0].message.content.trim();
    } catch (err) {
        console.error('Translation error:', err.message);
        return text; // fallback to original
    }
}

// ═══════════════════════════════════════════════════════════════
// API ENDPOINTS
// ═══════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════
// GET /api/search-acts?q=...&limit=...
// Search acts/policies by keyword
// ══════════════════════════════════════════════════════════════
app.get('/api/search-acts', optionalAuth, async (req, res) => {
    try {
        const query = (req.query.q || '').trim();
        const limit = Math.min(parseInt(req.query.limit) || 20, 50);

        if (!query || query.length < 2) {
            // Return all acts when no query
            const results = LOCAL_ACTS.slice(0, limit).map(act => ({
                ...act,
                content: (act.content || '').substring(0, 500),
            }));
            return res.json({ results, query: '', total: results.length });
        }

        // Split query into search words
        const queryWords = query.toLowerCase().split(/\s+/).filter(w => w.length >= 2);

        // Score each act against ALL fields with weights
        const scored = LOCAL_ACTS.map(act => {
            const title = (act.title || '').toLowerCase();
            const description = (act.description || '').toLowerCase();
            const content = (act.content || '').toLowerCase();
            const keywords = (act.keywords || []).map(k => k.toLowerCase());

            let score = 0;
            for (const word of queryWords) {
                if (title.includes(word)) score += 10;        // Title match = strongest signal
                if (keywords.some(k => k.includes(word))) score += 6;  // Keyword match
                if (description.includes(word)) score += 4;   // Description match
                if (content.includes(word)) score += 2;       // Content match
            }

            return {
                ...act,
                content: (act.content || '').substring(0, 500),
                relevanceScore: score,
            };
        });

        // Filter out zero-score results and sort by relevance
        const results = scored
            .filter(a => a.relevanceScore > 0)
            .sort((a, b) => b.relevanceScore - a.relevanceScore)
            .slice(0, limit);

        res.json({ results, query, total: results.length });
    } catch (e) {
        console.error('Error in /search-acts:', e);
        res.status(500).json({ error: 'Failed to search acts' });
    }
});

// ══════════════════════════════════════════════════════════════
// POST /api/upload-document
// User uploads a document → find matching legal acts → AI explains
// ══════════════════════════════════════════════════════════════
app.post('/api/upload-document', authenticate, upload.single('file'), async (req, res) => {
    try {
        let userText = '';
        const targetLang = req.body.targetLanguage || req.query.targetLanguage || 'en';

        if (req.file) {
            userText = req.file.buffer.toString('utf8');
        } else if (req.body.text) {
            userText = req.body.text;
        } else {
            return res.status(400).json({ error: 'No file or text provided' });
        }

        if (userText.length < 20) {
            return res.status(400).json({ error: 'Document text is too short for analysis' });
        }

        const keywords = extractKeywords(userText);

        const topKw = keywords.slice(0, 10);
        let matchedDocs = [];
        const orFilter = topKw.map(kw => `title.ilike.%${kw}%,description.ilike.%${kw}%`).join(',');

        const { data: quickHits, error: dbError } = await supabase
            .from('legal_documents')
            .select('id, title, act_id, description, content, keywords')
            .or(orFilter)
            .limit(50);

        if (dbError) {
            console.error('DB error:', dbError);
            return res.status(500).json({ error: 'Database error during search' });
        }

        if (!quickHits || quickHits.length === 0) {
            const { data: allDocs, error: allErr } = await supabase
                .from('legal_documents')
                .select('id, title, act_id, description, content, keywords');

            if (allErr || !allDocs || allDocs.length === 0) {
                return res.json({
                    explanation: 'No legal acts or policies have been loaded into the database yet.',
                    matchedDocuments: [],
                });
            }
            matchedDocs = allDocs;
        } else {
            matchedDocs = quickHits;
        }

        const scoredDocs = matchedDocs.map(doc => {
            const docText = `${doc.title} ${doc.description || ''} ${(doc.keywords || []).join(' ')}`.toLowerCase();
            const score = keywords.reduce((acc, kw) => acc + (docText.includes(kw) ? 1 : 0), 0);
            return { ...doc, score };
        }).filter(d => d.score > 0);

        scoredDocs.sort((a, b) => b.score - a.score);
        const topDocs = scoredDocs.slice(0, 5);

        if (topDocs.length === 0) {
            return res.json({
                explanation: 'No relevant legal acts or policies were found matching your document.',
                matchedDocuments: [],
            });
        }

        const prompt = `You are a legal assistant AI specializing in Indian law. A user uploaded this document:

---
${userText.substring(0, 3000)}
---

The following relevant Indian legal acts and policies were found in our database:

${topDocs.map((d, i) => `${i + 1}. **${d.title}**
${d.description || ''}
Key provisions: ${(d.content || '').substring(0, 500)}...`).join('\n\n')}

Instructions:
1. For each matched act/policy, explain in 2-3 sentences how it specifically applies to the user's document.
2. Highlight any rights the user has under these laws.
3. Flag any potential legal risks or violations in the document.
4. Use clear, simple language suitable for someone without a legal background.
5. End with a brief "What You Should Do" recommendation.`;

        const completion = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [{ role: 'user', content: prompt }],
            max_tokens: 1000,
            temperature: 0.3,
        });

        let explanation = completion.choices[0].message.content.trim();

        // Translate if needed
        explanation = await translateText(explanation, targetLang);

        res.json({
            explanation,
            matchedDocuments: topDocs.map(d => ({
                id: d.id,
                title: d.title,
                act_id: d.act_id || '',
                description: d.description,
                score: d.score,
            })),
            keywordsFound: keywords.slice(0, 20),
            language: targetLang,
        });
    } catch (e) {
        console.error('Error in /upload-document:', e);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ══════════════════════════════════════════════════════════════
// POST /api/analyze-contract
// Contract upload → Validate → Clause extraction + Risk scoring
// ══════════════════════════════════════════════════════════════
app.post('/api/analyze-contract', authenticate, upload.single('file'), async (req, res) => {
    try {
        let userText = '';
        const legalArea = req.body.legalArea || 'general';
        const targetLang = req.body.targetLanguage || 'en';

        if (req.file) {
            userText = req.file.buffer.toString('utf8');
        } else if (req.body.text) {
            userText = req.body.text;
        } else {
            return res.status(400).json({ error: 'No file or text provided' });
        }

        // Step 1: Validate upload
        const validation = validateUpload(userText, legalArea);
        if (!validation.valid) {
            return res.status(422).json({
                error: 'validation_failed',
                message: validation.reason,
                validationFailed: true,
            });
        }

        // Step 2: AI-powered clause extraction + risk analysis
        const areaContext = legalArea === 'tenant'
            ? 'This is a TENANT/RENTAL agreement. Focus on rental law, tenant rights, landlord obligations, Model Tenancy Act 2021, Rent Control Act, Transfer of Property Act.'
            : legalArea === 'employment'
                ? 'This is an EMPLOYMENT contract. Focus on labour law, employee rights, employer obligations, Industrial Disputes Act, Payment of Wages Act, Shops & Establishments Act.'
                : 'Analyze under general Indian contract law.';

        const prompt = `You are an expert Indian legal AI. Analyze this ${legalArea} contract and extract clauses with risk assessment.

${areaContext}

CONTRACT TEXT:
---
${userText.substring(0, 4000)}
---

Respond ONLY with valid JSON in this exact format (no markdown, no code fences):
{
  "clauses": [
    {
      "clause": "Name or summary of the clause",
      "riskLevel": "Low" or "Medium" or "High",
      "explanation": "Why this clause is risky or safe, referencing relevant Indian law",
      "suggestions": "What the user should do or negotiate"
    }
  ],
  "overallRiskScore": <number from 0-100>,
  "summary": "A 2-3 sentence plain-language summary of the overall contract fairness",
  "whatYouShouldDo": "3-4 actionable steps the user should take"
}

Rules:
- Extract 4-8 clauses maximum
- Be specific about which Indian laws apply
- Use simple, non-legal language in explanations
- overallRiskScore: 0-30 = Low risk (fair), 31-60 = Medium risk (some concerns), 61-100 = High risk (unfavorable)`;

        const completion = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [
                { role: 'system', content: 'You are a legal risk detection assistant. You MUST respond only with valid JSON. No markdown formatting, no code fences.' },
                { role: 'user', content: prompt },
            ],
            max_tokens: 1500,
            temperature: 0.2,
        });

        let rawResponse = completion.choices[0].message.content.trim();
        rawResponse = rawResponse.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();

        let analysis;
        try {
            analysis = JSON.parse(rawResponse);
        } catch (parseErr) {
            console.error('JSON parse error:', parseErr, 'Raw:', rawResponse.substring(0, 200));
            return res.status(500).json({ error: 'AI returned invalid format. Please try again.' });
        }

        if (!analysis.clauses || !Array.isArray(analysis.clauses)) {
            analysis.clauses = [];
        }
        if (typeof analysis.overallRiskScore !== 'number') {
            analysis.overallRiskScore = 50;
        }

        // Translate text fields if needed
        if (targetLang !== 'en') {
            analysis.summary = await translateText(analysis.summary, targetLang);
            analysis.whatYouShouldDo = await translateText(analysis.whatYouShouldDo, targetLang);
            for (const clause of analysis.clauses) {
                clause.explanation = await translateText(clause.explanation, targetLang);
                clause.suggestions = await translateText(clause.suggestions, targetLang);
            }
        }

        res.json({
            legalArea,
            analysis,
            keywordsFound: extractKeywords(userText).slice(0, 15),
            language: targetLang,
        });
    } catch (e) {
        console.error('Error in /analyze-contract:', e);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ══════════════════════════════════════════════════════════════
// POST /api/classify-dispute
// Dispute text → AI classification + escalation options
// ══════════════════════════════════════════════════════════════
app.post('/api/classify-dispute', authenticate, async (req, res) => {
    try {
        const { text, legalArea, targetLanguage } = req.body;
        const targetLang = targetLanguage || 'en';

        if (!text || text.trim().length < 20) {
            return res.status(400).json({ error: 'Please describe your dispute in at least a few sentences.' });
        }

        const areaContext = legalArea === 'tenant'
            ? 'This is a TENANT/RENTAL dispute. Consider Model Tenancy Act 2021, Rent Control Act, Transfer of Property Act, relevant consumer protection laws.'
            : legalArea === 'employment'
                ? 'This is an EMPLOYMENT dispute. Consider Industrial Disputes Act, Payment of Wages Act, Payment of Bonus Act, EPF Act, Shops & Establishments Act.'
                : 'Analyze under general Indian contract and civil law.';

        const prompt = `You are an expert Indian legal AI specializing in dispute resolution. Classify this dispute and provide escalation options.

${areaContext}

DISPUTE DESCRIPTION:
---
${text.substring(0, 3000)}
---

Respond ONLY with valid JSON in this exact format (no markdown, no code fences):
{
  "issueType": "A short label like 'Wrongful Termination' or 'Deposit Not Returned'",
  "summary": "A 2-3 sentence plain-language summary of the dispute",
  "escalationOptions": [
    {
      "option": "Direct Negotiation",
      "timeline": "e.g., 1-2 weeks",
      "estimatedCost": "e.g., Free / ₹0",
      "effort": "Low" or "Medium" or "High",
      "description": "How this approach works and when it's appropriate",
      "successRate": "e.g., Moderate"
    },
    {
      "option": "Legal Notice",
      "timeline": "e.g., 2-4 weeks",
      "estimatedCost": "e.g., ₹2,000-₹5,000",
      "effort": "Medium",
      "description": "Sending a formal legal notice through an advocate",
      "successRate": "e.g., High"
    },
    {
      "option": "Formal Complaint / Authority",
      "timeline": "e.g., 1-3 months",
      "estimatedCost": "e.g., ₹500-₹2,000",
      "effort": "Medium",
      "description": "Filing a complaint with relevant authority",
      "successRate": "e.g., High"
    },
    {
      "option": "No Action / Accept",
      "timeline": "Immediate",
      "estimatedCost": "₹0",
      "effort": "None",
      "description": "When the issue may not be worth pursuing",
      "successRate": "N/A"
    }
  ],
  "recommendedAction": "Which option is best for this specific case and why",
  "relevantActs": ["List of Indian acts/laws that apply"]
}

Rules:
- Always provide exactly 4 escalation options
- Be realistic about costs in Indian Rupees
- Explain in simple, non-legal language
- Be specific about which authority to approach`;

        const completion = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [
                { role: 'system', content: 'You are a legal dispute classification assistant. You MUST respond only with valid JSON. No markdown formatting, no code fences.' },
                { role: 'user', content: prompt },
            ],
            max_tokens: 1200,
            temperature: 0.3,
        });

        let rawResponse = completion.choices[0].message.content.trim();
        rawResponse = rawResponse.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();

        let classification;
        try {
            classification = JSON.parse(rawResponse);
        } catch (parseErr) {
            console.error('JSON parse error:', parseErr, 'Raw:', rawResponse.substring(0, 200));
            return res.status(500).json({ error: 'AI returned invalid format. Please try again.' });
        }

        if (!classification.escalationOptions || !Array.isArray(classification.escalationOptions)) {
            classification.escalationOptions = [];
        }

        // Translate text fields if needed
        if (targetLang !== 'en') {
            classification.summary = await translateText(classification.summary, targetLang);
            classification.recommendedAction = await translateText(classification.recommendedAction, targetLang);
            for (const opt of classification.escalationOptions) {
                opt.description = await translateText(opt.description, targetLang);
            }
        }

        res.json({
            legalArea,
            classification,
            language: targetLang,
        });
    } catch (e) {
        console.error('Error in /classify-dispute:', e);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── POST /api/translate ──
// Translate any text to a target language
app.post('/api/translate', authenticate, async (req, res) => {
    try {
        const { text, targetLanguage } = req.body;
        if (!text || !targetLanguage) {
            return res.status(400).json({ error: 'text and targetLanguage are required' });
        }
        const translated = await translateText(text, targetLanguage);
        res.json({ translated, language: targetLanguage });
    } catch (e) {
        console.error('Error in /translate:', e);
        res.status(500).json({ error: 'Translation failed' });
    }
});

// ── GET /api/legal-documents ──
app.get('/api/legal-documents', authenticate, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('legal_documents')
            .select('id, title, description, keywords')
            .order('title');

        if (error) throw error;
        res.json(data || []);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Failed to fetch legal documents' });
    }
});

// ── GET /api/community-fairness-index ──
// Returns live data from database (contract analyses)
app.get('/api/community-fairness-index', authenticate, async (req, res) => {
    try {
        // Query actual contract analysis data from the database
        const { data: analyses, error } = await supabase
            .from('contract_analyses')
            .select('legal_area, risk_score, created_at');

        if (error || !analyses || analyses.length === 0) {
            // Return empty state when no data instead of fake numbers
            return res.json({
                communityFairnessIndex: {
                    overallScore: null,
                    totalContracts: 0,
                    categories: [],
                    recentTrend: 'no_data',
                    message: 'No contracts have been analyzed yet. Start analyzing contracts to see community fairness data.',
                },
            });
        }

        // Compute real stats from actual data
        const totalContracts = analyses.length;
        const overallScore = Math.round(analyses.reduce((sum, a) => sum + (100 - a.risk_score), 0) / totalContracts);

        const categoryMap = {};
        for (const a of analyses) {
            const area = a.legal_area || 'General';
            if (!categoryMap[area]) categoryMap[area] = { scores: [], count: 0 };
            categoryMap[area].scores.push(100 - a.risk_score);
            categoryMap[area].count++;
        }

        const categories = Object.entries(categoryMap).map(([name, data]) => ({
            name,
            score: Math.round(data.scores.reduce((s, v) => s + v, 0) / data.scores.length),
            count: data.count,
            trend: 'stable',
        }));

        res.json({
            communityFairnessIndex: { overallScore, totalContracts, categories, recentTrend: 'stable' },
        });
    } catch (e) {
        res.status(500).json({ error: 'Failed to get fairness index' });
    }
});

// ── Start server ──
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
    console.log(`✅ Legal Support Backend running on http://localhost:${PORT}`);
});
