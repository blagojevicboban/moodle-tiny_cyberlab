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
 * The CyberLab dialog in TinyMCE: choose a ready exercise, set its mode, title, seed and hints, see it live, insert or edit.
 *
 * @module     tiny_cyberlab/ui
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import ModalSaveCancel from 'core/modal_save_cancel';
import ModalEvents from 'core/modal_events';
import Templates from 'core/templates';
import Notification from 'core/notification';
import {getStrings} from 'core/str';
import {init as renderEmbeds} from 'filter_cyberlab/viewer';
import {component} from './common';
import {STARTER, MAX_CONFIG_BYTES, buildEmbedHtml, parseEmbedConfig} from './embed';
import {CATEGORIES, dialogContext, filterStringKeys, fromPreset, buildConfig} from './model';

const TINY_KEYS = ['dialogtitle', 'insert', 'update', 'placeholder', 'error_nopreset', 'error_badseed', 'error_toolarge',
    'previewfailed', ...Object.keys(CATEGORIES).map((c) => `cat_${c}`)];

/**
 * Load the strings of the dialog.
 *
 * @returns {Promise<Object>} strings by key
 */
const loadStrings = async() => {
    const requests = TINY_KEYS.map((key) => ({key, component, param: key === 'error_toolarge' ?
        Math.round(MAX_CONFIG_BYTES / 1024) : undefined}))
        .concat(filterStringKeys().map((key) => ({key, component: 'filter_cyberlab'})));
    const values = await getStrings(requests);
    const strings = {};
    requests.forEach((request, i) => {
        strings[request.key] = values[i];
    });
    return strings;
};

/**
 * Open the dialog.
 *
 * @param {Object} editor TinyMCE editor
 * @param {Element|null} [existingNode] the .cyberlab-embed element when editing
 * @returns {Promise<void>}
 */
export const openDialog = async(editor, existingNode = null) => {
    const existing = existingNode ? parseEmbedConfig(existingNode.getAttribute('data-config')) : null;
    let current = existing || STARTER;
    const strings = await loadStrings();
    const body = await Templates.render('tiny_cyberlab/dialog', dialogContext(current, strings));
    const modal = await ModalSaveCancel.create({title: strings.dialogtitle, body, large: true, removeOnClose: true});
    modal.getModal().addClass('tiny-cyberlab-modal');
    modal.setSaveButtonText(existing ? strings.update : strings.insert);
    const root = modal.getBody()[0];
    const error = root.querySelector('[data-region="error"]');
    const showError = (text) => {
        error.textContent = text;
        error.classList.remove('d-none');
    };
    const field = (name) => root.querySelector(`[data-setting="${name}"]`);

    /**
     * Read the settings of the dialog.
     *
     * @returns {{ok: true, config: Object}|{ok: false, error: string}}
     */
    const read = () => buildConfig(current, {
        mode: field('mode').value,
        title: field('title').value,
        seed: root.querySelector('[data-setting="seed"]:checked').value,
        seedValue: field('seedvalue').value,
        hints: field('hints').value,
    });
    /**
     * Show the exercise as students will see it.
     */
    const preview = async() => {
        const result = read();
        const host = root.querySelector('[data-region="preview"]');
        host.textContent = '';
        error.classList.add('d-none');
        if (!result.ok) {
            return;
        }
        const embed = buildEmbedHtml(result.config, '');
        host.innerHTML = embed.ok ? embed.html : '';
        renderEmbeds();
    };
    const safePreview = () => preview().catch(() => showError(strings.previewfailed));

    root.addEventListener('change', (e) => {
        if (e.target.matches('[data-setting="preset"]')) {
            const cfg = fromPreset(e.target.value, current);
            if (!cfg) {
                return;
            }
            current = cfg;
            field('mode').value = cfg.mode;
            safePreview();
        } else if (e.target.matches('[data-setting]')) {
            safePreview();
        }
    });
    modal.getRoot().on(ModalEvents.shown, safePreview);
    modal.getRoot().on(ModalEvents.save, (e) => {
        const result = read();
        if (!result.ok) {
            e.preventDefault();
            showError(strings[`error_${result.error}`]);
            return;
        }
        const embed = buildEmbedHtml(result.config, strings.placeholder);
        if (!embed.ok) {
            e.preventDefault();
            showError(strings.error_toolarge);
            return;
        }
        if (existingNode) {
            editor.dom.setOuterHTML(existingNode, embed.html);
        } else {
            editor.insertContent(`${embed.html}<p></p>`);
        }
        editor.nodeChanged();
    });
    modal.show();
};

/**
 * Open the dialog and report errors.
 *
 * @param {Object} editor
 * @param {Element|null} [existingNode]
 */
export const open = (editor, existingNode = null) => {
    openDialog(editor, existingNode).catch(Notification.exception);
};
