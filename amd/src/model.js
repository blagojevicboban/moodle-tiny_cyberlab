// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * Pure model of the CyberLab dialog: preset groups, the template context and the scenario to save.
 *
 * @module     tiny_cyberlab/model
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {PRESETS} from 'filter_cyberlab/presets';
import {MODES, MODULES} from 'filter_cyberlab/schema';

/** Preset groups of the dialog: the modules each group covers. */
export const CATEGORIES = {
    crypto: ['crypto_classic', 'crypto_modern'],
    password: ['password_lab'],
    appsec: ['appsec_sqli', 'appsec_xss', 'appsec_jwt', 'appsec_idor', 'appsec_cookies'],
    forensics: ['forensics_logs', 'forensics_headers'],
    social: ['phishing_lab'],
};

/**
 * Preset id with underscores, as the language strings use it.
 *
 * @param {string} id preset id
 * @returns {string}
 */
export const presetKey = (id) => id.replace(/-/g, '_');

/**
 * Keys of the filter_cyberlab strings the dialog needs.
 *
 * @returns {string[]}
 */
export const filterStringKeys = () => [
    ...MODES.map((m) => `mode_${m}`),
    ...Object.keys(PRESETS).map((id) => `preset_${presetKey(id)}_title`),
];

/**
 * Template context of the dialog.
 *
 * @param {Object} cfg current scenario
 * @param {Object} strings filter_cyberlab strings (mode_*, preset_*_title) and tiny_cyberlab strings (cat_*)
 * @returns {Object}
 */
export const dialogContext = (cfg, strings) => {
    const seedFixed = Number.isInteger(cfg.seed);
    const preset = cfg.preset && PRESETS[cfg.preset] ? PRESETS[cfg.preset] : null;
    const mode = cfg.mode || (preset ? preset.mode : 'analyse');
    return {
        groups: Object.keys(CATEGORIES).map((category) => ({
            label: strings[`cat_${category}`],
            presets: Object.keys(PRESETS).filter((id) => CATEGORIES[category].includes(PRESETS[id].module)).map((id) => ({
                id,
                name: strings[`preset_${presetKey(id)}_title`],
                selected: cfg.preset === id,
            })),
        })),
        modes: MODES.map((value) => ({value, label: strings[`mode_${value}`], selected: mode === value})),
        title: cfg.title || '',
        seedfixed: seedFixed,
        seeddynamic: !seedFixed,
        seedvalue: seedFixed ? cfg.seed : 1,
        hints: (cfg.hints || []).join('\n'),
    };
};

/**
 * The scenario of a chosen preset; the title, seed and hints the teacher already set are kept.
 *
 * @param {string} id preset id
 * @param {Object} current current scenario
 * @returns {Object|null} scenario, or null for an unknown preset
 */
export const fromPreset = (id, current) => {
    const preset = PRESETS[id];
    if (!preset) {
        return null;
    }
    const cfg = {schema: 'cyberlab-v1', module: preset.module, mode: preset.mode, preset: id, seed: current.seed || 'dynamic'};
    if (current.title) {
        cfg.title = current.title;
    }
    if (current.hints && current.hints.length) {
        cfg.hints = current.hints;
    }
    return cfg;
};

/**
 * The scenario to save.
 *
 * @param {Object} current current scenario (params of a preset that the dialog does not edit are kept)
 * @param {Object} values {mode, title, seed: 'dynamic'|'fixed', seedValue, hints: string} read from the dialog
 * @returns {{ok: true, config: Object}|{ok: false, error: string}}
 */
export const buildConfig = (current, values) => {
    const preset = current.preset ? PRESETS[current.preset] : null;
    if (!preset && !MODULES.includes(current.module)) {
        return {ok: false, error: 'nopreset'};
    }
    const cfg = {schema: 'cyberlab-v1', module: preset ? preset.module : current.module};
    if (preset) {
        cfg.preset = current.preset;
    }
    const defaultMode = preset ? preset.mode : 'analyse';
    cfg.mode = MODES.includes(values.mode) ? values.mode : defaultMode;
    const title = String(values.title || '').trim();
    if (title !== '') {
        cfg.title = title;
    }
    if (values.seed === 'fixed') {
        const n = Number(values.seedValue);
        if (!Number.isInteger(n) || n < 0 || n > 2147483647) {
            return {ok: false, error: 'badseed'};
        }
        cfg.seed = n;
    } else {
        cfg.seed = 'dynamic';
    }
    const hints = String(values.hints || '').split(/\r?\n/).map((h) => h.trim()).filter((h) => h !== '');
    if (hints.length) {
        cfg.hints = hints;
    }
    if (current.params && Object.keys(current.params).length) {
        cfg.params = current.params;
    }
    return {ok: true, config: cfg};
};
