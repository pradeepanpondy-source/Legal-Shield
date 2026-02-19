import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ─── Config ───
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
    console.error('❌  Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in server/.env');
    process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

// Path to the acts directory (e:\b2g\act)
const ACTS_DIR = path.resolve(__dirname, '..', 'act');

// ─── Helpers ───

/**
 * Recursively extract all text from a nested paragraphs/sections object.
 * The act JSON has deeply nested objects with "paragraphs", "contains", "text" etc.
 * We walk the entire tree and collect all string values.
 */
function extractText(obj, maxLen = 8000) {
    const parts = [];
    let totalLen = 0;

    function walk(node) {
        if (totalLen >= maxLen) return;

        if (typeof node === 'string') {
            parts.push(node);
            totalLen += node.length;
            return;
        }

        if (node && typeof node === 'object') {
            // Prioritise "text" key, then "heading"
            if (node.text) {
                parts.push(node.text);
                totalLen += node.text.length;
            }
            if (node.heading && !node.text) {
                parts.push(node.heading);
                totalLen += node.heading.length;
            }

            // Walk numbered keys, "paragraphs", "contains", "Sections", etc.
            for (const key of Object.keys(node)) {
                if (key === 'text' || key === 'heading') continue; // already handled
                walk(node[key]);
            }
        }
    }

    walk(obj);
    return parts.join('\n').slice(0, maxLen);
}

/**
 * Extract meaningful keywords from the act title & definition.
 */
function extractKeywords(title, definition) {
    const stopWords = new Set([
        'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'for', 'with', 'on',
        'by', 'is', 'it', 'at', 'as', 'be', 'was', 'are', 'from', 'that',
        'this', 'not', 'but', 'its', 'which', 'any', 'all', 'may', 'shall',
        'act', 'no', 'section', 'whereas', 'certain', 'other', 'such', 'into',
        'has', 'been', 'being', 'have', 'had', 'herein', 'therein', 'thereof',
        'parts', 'part', 'provide', 'provided', 'under', 'upon'
    ]);

    const combined = `${title} ${definition}`.toLowerCase();
    const words = combined.match(/[a-z]{3,}/g) || [];
    const seen = new Set();
    const keywords = [];

    for (const w of words) {
        if (!stopWords.has(w) && !seen.has(w)) {
            seen.add(w);
            keywords.push(w);
        }
    }
    return keywords.slice(0, 30); // keep top 30
}

// ─── Main ───
async function main() {
    console.log(`\n📂  Reading acts from: ${ACTS_DIR}\n`);

    if (!fs.existsSync(ACTS_DIR)) {
        console.error(`❌  Directory not found: ${ACTS_DIR}`);
        process.exit(1);
    }

    const files = fs.readdirSync(ACTS_DIR).filter(f => f.endsWith('.json'));
    console.log(`📄  Found ${files.length} JSON files\n`);

    let inserted = 0;
    let skipped = 0;
    let errors = 0;

    // Process in batches of 50
    const BATCH_SIZE = 50;

    for (let i = 0; i < files.length; i += BATCH_SIZE) {
        const batch = files.slice(i, i + BATCH_SIZE);
        const rows = [];

        for (const file of batch) {
            try {
                const raw = fs.readFileSync(path.join(ACTS_DIR, file), 'utf-8');
                const data = JSON.parse(raw);

                const title = data['Act Title'] || '';
                const actId = data['Act ID'] || '';
                const enactDate = data['Enactment Date'] || '';

                if (!title) {
                    skipped++;
                    continue;
                }

                // Build description from Act Definition
                const defObj = data['Act Definition'] || {};
                const description = Object.values(defObj).filter(v => typeof v === 'string').join(' ').slice(0, 2000);

                // Build content by extracting text from Chapters or Sections
                const chaptersObj = data['Chapters'] || {};
                const sectionsObj = data['Sections'] || {};
                const content = extractText({ ...chaptersObj, ...sectionsObj }, 12000);

                // Extract keywords
                const keywords = extractKeywords(title, description);

                rows.push({
                    title: title.trim(),
                    act_id: actId.trim(),
                    enactment_date: enactDate.trim(),
                    description: description.trim(),
                    content: content.trim().slice(0, 15000), // Supabase text column limit per row
                    keywords,
                    source_file: file,
                });
            } catch (err) {
                console.error(`  ⚠️  Error parsing ${file}: ${err.message}`);
                errors++;
            }
        }

        if (rows.length === 0) continue;

        // Upsert rows (using title as conflict key via insert)
        const { data: result, error } = await supabase
            .from('legal_documents')
            .upsert(rows, { onConflict: 'source_file', ignoreDuplicates: true });

        if (error) {
            console.error(`  ❌  Batch ${Math.floor(i / BATCH_SIZE) + 1} error: ${error.message}`);
            errors += rows.length;
        } else {
            inserted += rows.length;
            const pct = Math.round(((i + batch.length) / files.length) * 100);
            process.stdout.write(`\r  ✅  Uploaded ${inserted} acts (${pct}%)`);
        }
    }

    console.log(`\n\n─── Summary ───`);
    console.log(`  ✅  Inserted: ${inserted}`);
    console.log(`  ⏭️   Skipped:  ${skipped}`);
    console.log(`  ❌  Errors:   ${errors}`);
    console.log(`  📊  Total:    ${files.length}\n`);
}

main().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
