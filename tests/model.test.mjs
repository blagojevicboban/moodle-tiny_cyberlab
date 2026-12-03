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
 * Tests of the dialog model. They need the filter_cyberlab sources (the repository next to this one, or FILTER_CYBERLAB)
 * and are skipped without them.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {HAS_FILTER} from './register.mjs';

const skip = HAS_FILTER ? false : 'filter_cyberlab sources not found';
const load = async() => ({
    ...(await import('../amd/src/model.js')),
    ...(await import('../amd/src/embed.js')),
    ...(await import('filter_cyberlab/presets')),
    ...(await import('filter_cyberlab/schema')),
});
const strings = new Proxy({}, {get: (t, key) => `[${String(key)}]`});

test('every preset belongs to exactly one dialog group', {skip}, async() => {
    const m = await load();
    const ctx = m.dialogContext(m.STARTER, strings);
    const ids = ctx.groups.flatMap((g) => g.presets.map((p) => p.id));
    assert.equal(ids.length, Object.keys(m.PRESETS).length);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(ctx.groups.length, 5);
});

test('dialog context selects the current preset, mode and seed', {skip}, async() => {
    const m = await load();
    const ctx = m.dialogContext({preset: 'jwt', mode: 'ctf', seed: 7, hints: ['a', 'b']}, strings);
    const selected = ctx.groups.flatMap((g) => g.presets).filter((p) => p.selected);
    assert.deepEqual(selected.map((p) => p.id), ['jwt']);
    assert.equal(ctx.modes.find((x) => x.selected).value, 'ctf');
    assert.equal(ctx.seedfixed, true);
    assert.equal(ctx.seedvalue, 7);
    assert.equal(ctx.hints, 'a\nb');
});

test('the starter is valid and builds back to itself', {skip}, async() => {
    const m = await load();
    assert.equal(m.validate(m.STARTER).ok, true);
    const r = m.buildConfig(m.STARTER, {mode: 'analyse', title: '', seed: 'dynamic', seedValue: '1', hints: ''});
    assert.equal(r.ok, true);
    assert.deepEqual(r.config, m.STARTER);
});

test('fromPreset takes module and mode of the preset and keeps title, seed and hints', {skip}, async() => {
    const m = await load();
    const cfg = m.fromPreset('sqli-login', {title: 'T', seed: 5, hints: ['x']});
    assert.equal(cfg.module, 'appsec_sqli');
    assert.equal(cfg.mode, 'attack_and_fix');
    assert.equal(cfg.title, 'T');
    assert.equal(cfg.seed, 5);
    assert.deepEqual(cfg.hints, ['x']);
    assert.equal(m.validate(cfg).ok, true);
    assert.equal(m.fromPreset('nope', {}), null);
});

test('buildConfig validates the seed, trims the hints and never stores an empty title', {skip}, async() => {
    const m = await load();
    const base = {preset: 'totp', module: 'phishing_lab'};
    const ok = m.buildConfig(base, {mode: 'calculate', title: '  ', seed: 'fixed', seedValue: '42', hints: ' one \r\n\n two '});
    assert.equal(ok.ok, true);
    assert.equal(ok.config.seed, 42);
    assert.equal('title' in ok.config, false);
    assert.deepEqual(ok.config.hints, ['one', 'two']);
    assert.equal(m.validate(ok.config).ok, true);
    for (const bad of ['-1', '1.5', 'abc', '99999999999']) {
        assert.equal(m.buildConfig(base, {mode: 'ctf', title: '', seed: 'fixed', seedValue: bad, hints: ''}).error, 'badseed');
    }
    assert.equal(m.buildConfig({}, {mode: 'ctf', seed: 'dynamic'}).error, 'nopreset');
});

test('a scenario without a preset keeps its module and params', {skip}, async() => {
    const m = await load();
    const r = m.buildConfig({module: 'crypto_classic', params: {tool: 'caesar'}}, {mode: 'bogus', title: 'X', seed: 'dynamic', hints: ''});
    assert.equal(r.ok, true);
    assert.equal(r.config.mode, 'analyse');
    assert.deepEqual(r.config.params, {tool: 'caesar'});
    assert.equal(m.validate(r.config).ok, true);
});
