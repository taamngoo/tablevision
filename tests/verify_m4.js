'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const M4Parser = require('../m4_parser.js');

const CSV_PATH = path.join(__dirname, '..', 'data', 'state_history.csv');

function independentCsvParse(rawText) {
  const clean = rawText.replace(/^\uFEFF/, '').trim();
  const lines = clean.split(/\r?\n/);
  const headers = lines[0].split(',').map((h) => h.trim());
  const byScenario = new Map();
  let totalChanged = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',');
    const row = {};
    headers.forEach((h, idx) => { row[h] = (cols[idx] || '').trim(); });
    const sid = row.scenario_id;
    if (!byScenario.has(sid)) {
      byScenario.set(sid, {
        id: sid,
        video_name: row.video_name,
        rows: 0,
        maxTs: -Infinity,
        changes: 0,
        latestByTable: {}
      });
    }
    const sc = byScenario.get(sid);
    const ts = Number(row.timestamp);
    sc.rows += 1;
    if (ts > sc.maxTs) sc.maxTs = ts;
    if (row.state_changed === 'True') {
      sc.changes += 1;
      totalChanged += 1;
    }
    sc.latestByTable[row.table_id] = { state: row.predicted_state, timestamp: ts };
  }

  return { totalRows: lines.length - 1, totalChanged, byScenario };
}

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('PASS:', name);
}

// 1. Cross-check real M4 state_history.csv
const rawCsv = fs.readFileSync(CSV_PATH, 'utf8');
const ref = independentCsvParse(rawCsv);
const parsed = M4Parser.parseM4Content(rawCsv, 'data/state_history.csv');

test('M4 state_history.csv parses cleanly with exact row count (1648)', () => {
  assert.strictEqual(parsed.ok, true);
  assert.strictEqual(parsed.totalRows, ref.totalRows);
  assert.strictEqual(parsed.totalRows, 1648);
  assert.strictEqual(parsed.skippedRows, 0);
  assert.strictEqual(parsed.scenarios.length, 9);
  assert.strictEqual(parsed.hasEstimatedPeople, false);
});

test('Offline file:// bundle matches data/state_history.csv byte-for-byte', () => {
  const vm = require('vm');
  const offlinePath = path.join(__dirname, '..', 'data', 'state_history_offline.js');
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(offlinePath, 'utf8'), ctx);
  assert.ok(ctx.window.__M4_OFFLINE_CSV__);
  assert.strictEqual(ctx.window.__M4_OFFLINE_CSV__.sourceName, 'data/state_history.csv');
  assert.strictEqual(ctx.window.__M4_OFFLINE_CSV__.content, rawCsv);
});

let totalTransitionsParsed = 0;
console.log('\n--- DOI CHIEU TUNG CLIP S01-S09 (M5 Parser vs raw state_history.csv) ---');
console.log('Clip | Rows | Transitions | EMPTY | OCCUPIED | NEEDS_CHECK | MaxTimestamp | T1..T4 latest timestamp');

for (const sc of parsed.scenarios) {
  const refSc = ref.byScenario.get(sc.id);
  const snap = M4Parser.getSnapshotAt(sc, sc.maxTimestamp);
  totalTransitionsParsed += sc.transitions.length;

  test(`Clip ${sc.id} matches source CSV rows, states, timestamps, and transitions`, () => {
    assert.ok(refSc, `Missing reference scenario ${sc.id}`);
    assert.strictEqual(sc.rowCount, refSc.rows);
    assert.strictEqual(sc.maxTimestamp, refSc.maxTs);
    assert.strictEqual(sc.transitions.length, refSc.changes);

    const refCounts = { EMPTY: 0, OCCUPIED: 0, NEEDS_CHECK: 0 };
    for (const tid of ['T1', 'T2', 'T3', 'T4']) {
      refCounts[refSc.latestByTable[tid].state] += 1;
      const t = snap.tables.find((x) => x.table_id === tid);
      assert.ok(t, `Missing table ${tid} in ${sc.id}`);
      assert.strictEqual(t.state, refSc.latestByTable[tid].state);
      assert.strictEqual(t.timestamp, refSc.latestByTable[tid].timestamp);
      assert.strictEqual(t.estimated_people, null);
    }
    assert.strictEqual(snap.counts.total, 4);
    assert.strictEqual(snap.counts.EMPTY, refCounts.EMPTY);
    assert.strictEqual(snap.counts.OCCUPIED, refCounts.OCCUPIED);
    assert.strictEqual(snap.counts.NEEDS_CHECK, refCounts.NEEDS_CHECK);
    assert.strictEqual(snap.counts.totalPeople, null);

    // Timeline last entry must also match final counts
    const lastTl = sc.timeline[sc.timeline.length - 1];
    assert.strictEqual(lastTl.timestamp, sc.maxTimestamp);
    assert.strictEqual(lastTl.EMPTY, refCounts.EMPTY);
    assert.strictEqual(lastTl.OCCUPIED, refCounts.OCCUPIED);
    assert.strictEqual(lastTl.NEEDS_CHECK, refCounts.NEEDS_CHECK);
  });

  const tsDetail = snap.tables.map((t) => `${t.table_id}:${t.state}@${t.timestamp}s`).join(', ');
  console.log(
    `${sc.id}  | ${String(sc.rowCount).padStart(4)} | ${String(sc.transitions.length).padStart(11)} | ` +
    `${String(snap.counts.EMPTY).padStart(5)} | ${String(snap.counts.OCCUPIED).padStart(8)} | ` +
    `${String(snap.counts.NEEDS_CHECK).padStart(11)} | ${String(sc.maxTimestamp + 's').padStart(12)} | ${tsDetail}`
  );
}

test('Total state transitions across S01-S09 equals 59 (exact match with M4)', () => {
  assert.strictEqual(totalTransitionsParsed, ref.totalChanged);
  assert.strictEqual(totalTransitionsParsed, 59);
});

// 2. Support for estimated_people when present in CSV and JSON
test('CSV with estimated_people column parses exact counts and totals', () => {
  const csvWithPeople = [
    'scenario_id,timestamp,table_id,predicted_state,estimated_people,reason',
    'S02,3.0,T1,OCCUPIED,2,confirmed_occupied',
    'S02,3.0,T2,EMPTY,0,stable',
    'S02,3.0,T3,OCCUPIED,3,confirmed_occupied',
    'S02,3.0,T4,NEEDS_CHECK,1,oscillating'
  ].join('\n');
  const res = M4Parser.parseM4Content(csvWithPeople, 'm4_with_people.csv');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.hasEstimatedPeople, true);
  const snap = M4Parser.getSnapshotAt(res.scenarios[0]);
  assert.strictEqual(snap.counts.totalPeople, 6);
  assert.strictEqual(snap.tables.find((t) => t.table_id === 'T1').estimated_people, 2);
  assert.strictEqual(snap.tables.find((t) => t.table_id === 'T3').estimated_people, 3);
  assert.strictEqual(snap.counts.OCCUPIED, 2);
  assert.strictEqual(snap.counts.EMPTY, 1);
  assert.strictEqual(snap.counts.NEEDS_CHECK, 1);
});

test('JSON wrapped object format with status/estimated_people/timestamp works', () => {
  const jsonText = JSON.stringify({
    scenario_id: 'S03',
    video_name: 'S03-test.mp4',
    timestamp: 12.5,
    tables: [
      { table_id: 'T1', status: 'OCCUPIED', estimated_people: 2 },
      { table_id: 'T2', status: 'FREE', estimated_people: 0 },
      { table_id: 'T3', status: 'NEEDS_CHECK', estimated_people: 1 },
      { table_id: 'T4', status: 'EMPTY', estimated_people: 0 }
    ]
  });
  const res = M4Parser.parseM4Content(jsonText, 'snapshot.json');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.hasEstimatedPeople, true);
  const snap = M4Parser.getSnapshotAt(res.scenarios[0]);
  assert.strictEqual(snap.counts.EMPTY, 2);
  assert.strictEqual(snap.counts.OCCUPIED, 1);
  assert.strictEqual(snap.counts.NEEDS_CHECK, 1);
  assert.strictEqual(snap.counts.totalPeople, 3);
});

// 3. Error / edge-case resilience (no crash)
test('Empty file returns ok=false without throwing', () => {
  const r1 = M4Parser.parseM4Content('', 'empty.csv');
  const r2 = M4Parser.parseM4Content('   \r\n  ', 'blank.json');
  assert.strictEqual(r1.ok, false);
  assert.strictEqual(r2.ok, false);
});

test('Header-only CSV returns ok=false without throwing', () => {
  const r = M4Parser.parseM4Content('scenario_id,timestamp,table_id,predicted_state\n', 'header_only.csv');
  assert.strictEqual(r.ok, false);
});

test('Missing required columns returns ok=false and lists missing columns', () => {
  const r = M4Parser.parseM4Content('table_id,reason\nT1,stable\n', 'missing_cols.csv');
  assert.strictEqual(r.ok, false);
  assert.ok(r.missingRequired.includes('predicted_state / status'));
  assert.ok(r.missingRequired.includes('timestamp'));
});

test('Malformed JSON and empty JSON array return ok=false cleanly', () => {
  assert.strictEqual(M4Parser.parseM4Content('{bad json', 'broken.json').ok, false);
  assert.strictEqual(M4Parser.parseM4Content('[]', 'empty.json').ok, false);
  assert.strictEqual(M4Parser.parseM4Content('{"hello":1}', 'wrong.json').ok, false);
});

test('Partial invalid rows and unknown state are handled safely with warnings', () => {
  const messyCsv = [
    'timestamp,table_id,predicted_state',
    '1.0,T1,OCCUPIED',
    'not_a_time,T2,EMPTY',
    '2.0,T3,WEIRD_STATE'
  ].join('\n');
  const r = M4Parser.parseM4Content(messyCsv, 'messy.csv');
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.totalRows, 2);
  assert.strictEqual(r.skippedRows, 1);
  const snap = M4Parser.getSnapshotAt(r.scenarios[0]);
  assert.strictEqual(snap.tables.find((t) => t.table_id === 'T3').state, 'NEEDS_CHECK');
  assert.ok(r.warnings.length >= 2);
});

console.log(`\nALL ${passed} TESTS PASSED.`);
