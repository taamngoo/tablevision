(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.M4Parser = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DEFAULT_TABLES = ['T1', 'T2', 'T3', 'T4'];
  var VALID_STATES = { EMPTY: 'EMPTY', FREE: 'EMPTY', OCCUPIED: 'OCCUPIED', NEEDS_CHECK: 'NEEDS_CHECK' };
  var ALIASES = {
    table_id: ['table_id', 'table', 'id'],
    state: ['predicted_state', 'status', 'state'],
    timestamp: ['timestamp', 'time', 'updated_at', 'ts'],
    estimated_people: ['estimated_people', 'people', 'person_count', 'guests'],
    scenario_id: ['scenario_id', 'scenario', 'clip_id'],
    video_name: ['video_name', 'source_video', 'video'],
    frame_id: ['frame_id', 'frame'],
    reason: ['reason', 'note'],
    state_changed: ['state_changed', 'changed'],
    strong_presence_ratio: ['strong_presence_ratio']
  };

  function findKey(keys, candidates) {
    var lower = {};
    for (var i = 0; i < keys.length; i++) lower[keys[i].trim().toLowerCase()] = keys[i];
    for (var j = 0; j < candidates.length; j++) {
      if (lower[candidates[j]] !== undefined) return lower[candidates[j]];
    }
    return null;
  }

  function parseCsvRows(text) {
    var s = String(text || '').replace(/^\uFEFF/, '');
    var rows = [];
    var row = [];
    var field = '';
    var inQuotes = false;

    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (inQuotes) {
        if (ch === '"') {
          if (s[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && s[i + 1] === '\n') i++;
        row.push(field);
        if (row.some(function (c) { return c.trim() !== ''; })) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      if (row.some(function (c) { return c.trim() !== ''; })) rows.push(row);
    }
    return rows;
  }

  function parseTimestamp(raw) {
    if (raw === null || raw === undefined || String(raw).trim() === '') return null;
    if (typeof raw === 'number' && isFinite(raw)) {
      return { value: raw, isSeconds: true, raw: String(raw) };
    }
    var str = String(raw).trim();
    if (/^-?\d+(\.\d+)?$/.test(str)) {
      var num = Number(str);
      if (isFinite(num)) return { value: num, isSeconds: true, raw: str };
    }
    var ms = Date.parse(str);
    if (!isNaN(ms)) return { value: ms / 1000, isSeconds: false, raw: str };
    return null;
  }

  function parsePeople(raw) {
    if (raw === null || raw === undefined || String(raw).trim() === '') return null;
    var n = Number(raw);
    return isFinite(n) && n >= 0 ? Math.round(n) : null;
  }

  function parseBool(raw) {
    if (typeof raw === 'boolean') return raw;
    if (typeof raw === 'string') return raw.trim().toLowerCase() === 'true';
    return false;
  }

  function normalizeState(raw) {
    var key = String(raw || '').trim().toUpperCase();
    return VALID_STATES[key] || null;
  }

  function extractJsonRecords(parsed) {
    var meta = {};
    var arr = null;
    if (Array.isArray(parsed)) {
      arr = parsed;
    } else if (parsed && typeof parsed === 'object') {
      meta.scenario_id = parsed.scenario_id || parsed.scenario || null;
      meta.video_name = parsed.video_name || parsed.source_video || parsed.video || null;
      meta.timestamp = parsed.timestamp !== undefined ? parsed.timestamp : (parsed.updated_at !== undefined ? parsed.updated_at : null);
      var listKeys = ['records', 'rows', 'history', 'data', 'tables', 'states'];
      for (var i = 0; i < listKeys.length; i++) {
        if (Array.isArray(parsed[listKeys[i]])) { arr = parsed[listKeys[i]]; break; }
      }
    }
    if (!arr) return { records: null, meta: meta };
    var out = [];
    for (var j = 0; j < arr.length; j++) {
      var item = arr[j];
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      var copy = Object.assign({}, item);
      if (meta.scenario_id && copy.scenario_id === undefined && copy.scenario === undefined) copy.scenario_id = meta.scenario_id;
      if (meta.video_name && copy.video_name === undefined && copy.source_video === undefined) copy.video_name = meta.video_name;
      if (meta.timestamp !== null && copy.timestamp === undefined && copy.time === undefined && copy.updated_at === undefined) copy.timestamp = meta.timestamp;
      out.push(copy);
    }
    return { records: out, meta: meta };
  }

  function failResult(message, extra) {
    return Object.assign({
      ok: false,
      error: message,
      warnings: [],
      format: null,
      totalRows: 0,
      skippedRows: 0,
      hasEstimatedPeople: false,
      missingRequired: [],
      scenarios: []
    }, extra || {});
  }

  function parseM4Content(text, filename) {
    var sourceName = filename || 'm4_output';
    var trimmed = String(text || '').replace(/^\uFEFF/, '').trim();
    if (!trimmed) return failResult('File rỗng (không có dữ liệu).', { sourceName: sourceName });

    var isJson = /\.json$/i.test(sourceName) || trimmed[0] === '{' || trimmed[0] === '[';
    var format = isJson ? 'json' : 'csv';
    var rawRecords = [];
    var headerKeys = [];

    if (isJson) {
      var parsed;
      try {
        parsed = JSON.parse(trimmed);
      } catch (e) {
        return failResult('File JSON sai cú pháp: ' + e.message, { format: 'json', sourceName: sourceName });
      }
      var extracted = extractJsonRecords(parsed);
      if (!extracted.records) {
        return failResult('Cấu trúc JSON không hợp lệ (cần mảng bản ghi hoặc object chứa records/rows/history/tables).', { format: 'json', sourceName: sourceName });
      }
      if (extracted.records.length === 0) {
        return failResult('File JSON rỗng (0 bản ghi).', { format: 'json', sourceName: sourceName });
      }
      rawRecords = extracted.records;
      var keySet = {};
      for (var k = 0; k < rawRecords.length; k++) {
        Object.keys(rawRecords[k]).forEach(function (key) { keySet[key] = true; });
      }
      headerKeys = Object.keys(keySet);
    } else {
      var matrix = parseCsvRows(trimmed);
      if (matrix.length === 0) return failResult('File CSV rỗng.', { format: 'csv', sourceName: sourceName });
      headerKeys = matrix[0].map(function (h) { return h.trim(); });
      if (matrix.length < 2) {
        return failResult('File CSV chỉ có dòng tiêu đề, chưa có dữ liệu.', { format: 'csv', sourceName: sourceName });
      }
      for (var r = 1; r < matrix.length; r++) {
        var obj = {};
        for (var c = 0; c < headerKeys.length; c++) {
          obj[headerKeys[c]] = matrix[r][c] !== undefined ? matrix[r][c].trim() : '';
        }
        rawRecords.push(obj);
      }
    }

    var map = {};
    Object.keys(ALIASES).forEach(function (field) {
      map[field] = findKey(headerKeys, ALIASES[field]);
    });

    var missingRequired = [];
    if (!map.table_id) missingRequired.push('table_id');
    if (!map.state) missingRequired.push('predicted_state / status');
    if (!map.timestamp) missingRequired.push('timestamp');
    if (missingRequired.length > 0) {
      return failResult(
        'File thiếu cột bắt buộc: ' + missingRequired.join(', ') + '.',
        { format: format, sourceName: sourceName, missingRequired: missingRequired }
      );
    }

    var hasEstimatedPeople = Boolean(map.estimated_people);
    var warnings = [];
    if (!hasEstimatedPeople) {
      warnings.push('Thiếu cột estimated_people trong file nguồn M4 — hiển thị "— (chưa có trong file M4)", không tự bịa số.');
    }

    var scenariosMap = {};
    var scenarioOrder = [];
    var validRows = 0;
    var skippedRows = 0;
    var unknownStateCount = 0;

    for (var i = 0; i < rawRecords.length; i++) {
      var rec = rawRecords[i];
      var tid = String(rec[map.table_id] || '').trim().toUpperCase();
      var tsInfo = parseTimestamp(rec[map.timestamp]);
      var st = normalizeState(rec[map.state]);
      if (!tid || !tsInfo) {
        skippedRows++;
        continue;
      }
      if (!st) {
        st = 'NEEDS_CHECK';
        unknownStateCount++;
      }
      var sid = map.scenario_id && rec[map.scenario_id] ? String(rec[map.scenario_id]).trim() : 'CLIP';
      var vname = map.video_name && rec[map.video_name] ? String(rec[map.video_name]).trim() : sourceName;
      var fidRaw = map.frame_id ? rec[map.frame_id] : null;
      var fid = fidRaw !== null && fidRaw !== undefined && String(fidRaw).trim() !== '' && isFinite(Number(fidRaw)) ? Number(fidRaw) : null;
      var people = hasEstimatedPeople ? parsePeople(rec[map.estimated_people]) : null;
      var ratioRaw = map.strong_presence_ratio ? rec[map.strong_presence_ratio] : null;
      var ratio = ratioRaw !== null && ratioRaw !== undefined && String(ratioRaw).trim() !== '' && isFinite(Number(ratioRaw)) ? Number(ratioRaw) : null;

      var norm = {
        rowIndex: i,
        scenario_id: sid,
        video_name: vname,
        frame_id: fid,
        timestamp: tsInfo.value,
        timestampIsSeconds: tsInfo.isSeconds,
        timestampRaw: tsInfo.raw,
        table_id: tid,
        state: st,
        reason: map.reason && rec[map.reason] ? String(rec[map.reason]).trim() : '',
        estimated_people: people,
        strong_presence_ratio: ratio,
        state_changed: map.state_changed ? parseBool(rec[map.state_changed]) : false
      };

      if (!scenariosMap[sid]) {
        scenariosMap[sid] = { id: sid, video_name: vname, rows: [] };
        scenarioOrder.push(sid);
      }
      scenariosMap[sid].rows.push(norm);
      validRows++;
    }

    if (validRows === 0) {
      return failResult('Không có dòng dữ liệu hợp lệ (thiếu table_id hoặc timestamp không hợp lệ).', {
        format: format,
        sourceName: sourceName,
        skippedRows: skippedRows,
        hasEstimatedPeople: hasEstimatedPeople
      });
    }

    if (skippedRows > 0) warnings.push('Đã bỏ qua ' + skippedRows + ' dòng lỗi định dạng.');
    if (unknownStateCount > 0) warnings.push('Có ' + unknownStateCount + ' dòng có trạng thái ngoài chuẩn M4, đã gán về NEEDS_CHECK.');

    var scenarios = scenarioOrder.map(function (sid) {
      return finalizeScenario(scenariosMap[sid]);
    });

    return {
      ok: true,
      error: null,
      warnings: warnings,
      format: format,
      sourceName: sourceName,
      totalRows: validRows,
      skippedRows: skippedRows,
      hasEstimatedPeople: hasEstimatedPeople,
      missingRequired: [],
      scenarios: scenarios
    };
  }

  function finalizeScenario(sc) {
    sc.rows.sort(function (a, b) {
      if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
      if (a.frame_id !== null && b.frame_id !== null && a.frame_id !== b.frame_id) return a.frame_id - b.frame_id;
      return a.rowIndex - b.rowIndex;
    });

    var seenTables = {};
    sc.rows.forEach(function (r) { seenTables[r.table_id] = true; });
    var tableIds = DEFAULT_TABLES.filter(function (t) { return seenTables[t]; });
    Object.keys(seenTables).sort().forEach(function (t) {
      if (tableIds.indexOf(t) === -1) tableIds.push(t);
    });
    if (tableIds.length === 0) tableIds = DEFAULT_TABLES.slice();

    var prev = {};
    var transitions = [];
    for (var i = 0; i < sc.rows.length; i++) {
      var r = sc.rows[i];
      if (prev[r.table_id] !== undefined && prev[r.table_id] !== r.state) {
        transitions.push({
          scenario_id: sc.id,
          video_name: r.video_name,
          frame_id: r.frame_id,
          timestamp: r.timestamp,
          timestampIsSeconds: r.timestampIsSeconds,
          timestampRaw: r.timestampRaw,
          table_id: r.table_id,
          from_state: prev[r.table_id],
          to_state: r.state,
          reason: r.reason,
          estimated_people: r.estimated_people
        });
      }
      prev[r.table_id] = r.state;
    }

    var current = {};
    var currentPeople = {};
    var timeline = [];
    var timestamps = [];
    var idx = 0;
    while (idx < sc.rows.length) {
      var ts = sc.rows[idx].timestamp;
      var tsRaw = sc.rows[idx].timestampRaw;
      var tsIsSec = sc.rows[idx].timestampIsSeconds;
      while (idx < sc.rows.length && sc.rows[idx].timestamp === ts) {
        var row = sc.rows[idx];
        current[row.table_id] = row.state;
        currentPeople[row.table_id] = row.estimated_people;
        idx++;
      }
      var counts = { EMPTY: 0, OCCUPIED: 0, NEEDS_CHECK: 0 };
      var peopleSum = 0;
      var anyPeople = false;
      for (var t = 0; t < tableIds.length; t++) {
        var tid = tableIds[t];
        if (current[tid]) counts[current[tid]] = (counts[current[tid]] || 0) + 1;
        if (currentPeople[tid] !== null && currentPeople[tid] !== undefined) {
          peopleSum += currentPeople[tid];
          anyPeople = true;
        }
      }
      timeline.push({
        timestamp: ts,
        timestampIsSeconds: tsIsSec,
        timestampRaw: tsRaw,
        EMPTY: counts.EMPTY,
        OCCUPIED: counts.OCCUPIED,
        NEEDS_CHECK: counts.NEEDS_CHECK,
        totalPeople: anyPeople ? peopleSum : null
      });
      timestamps.push(ts);
    }

    return {
      id: sc.id,
      video_name: sc.video_name,
      rowCount: sc.rows.length,
      tableIds: tableIds,
      minTimestamp: timestamps.length ? timestamps[0] : 0,
      maxTimestamp: timestamps.length ? timestamps[timestamps.length - 1] : 0,
      timestamps: timestamps,
      rows: sc.rows,
      transitions: transitions,
      timeline: timeline
    };
  }

  function getSnapshotAt(scenario, maxTimestamp) {
    var cutoff = (maxTimestamp === undefined || maxTimestamp === null) ? scenario.maxTimestamp : maxTimestamp;
    var latest = {};
    for (var i = 0; i < scenario.rows.length; i++) {
      var r = scenario.rows[i];
      if (r.timestamp > cutoff) break;
      latest[r.table_id] = r;
    }

    var counts = { total: scenario.tableIds.length, EMPTY: 0, OCCUPIED: 0, NEEDS_CHECK: 0, totalPeople: null };
    var peopleSum = 0;
    var hasPeopleVal = false;
    var lastUpdated = null;

    var tables = scenario.tableIds.map(function (tid) {
      var rec = latest[tid] || null;
      if (rec) {
        counts[rec.state] = (counts[rec.state] || 0) + 1;
        if (rec.estimated_people !== null && rec.estimated_people !== undefined) {
          peopleSum += rec.estimated_people;
          hasPeopleVal = true;
        }
        if (lastUpdated === null || rec.timestamp > lastUpdated.timestamp) {
          lastUpdated = { timestamp: rec.timestamp, timestampIsSeconds: rec.timestampIsSeconds, timestampRaw: rec.timestampRaw };
        }
        return {
          table_id: tid,
          state: rec.state,
          estimated_people: rec.estimated_people,
          timestamp: rec.timestamp,
          timestampIsSeconds: rec.timestampIsSeconds,
          timestampRaw: rec.timestampRaw,
          frame_id: rec.frame_id,
          reason: rec.reason,
          strong_presence_ratio: rec.strong_presence_ratio,
          missing: false
        };
      }
      return {
        table_id: tid,
        state: 'NEEDS_CHECK',
        estimated_people: null,
        timestamp: null,
        timestampIsSeconds: true,
        timestampRaw: null,
        frame_id: null,
        reason: 'no_data',
        strong_presence_ratio: null,
        missing: true
      };
    });

    if (hasPeopleVal) counts.totalPeople = peopleSum;

    var transitions = scenario.transitions.filter(function (tr) {
      return tr.timestamp <= cutoff;
    });

    return {
      cutoff: cutoff,
      lastUpdated: lastUpdated,
      counts: counts,
      tables: tables,
      transitions: transitions
    };
  }

  function formatTimestamp(ts, isSeconds, raw) {
    if (ts === null || ts === undefined) return '—';
    if (!isSeconds && raw) return raw;
    var rounded = Math.round(ts * 1000) / 1000;
    return (Number.isInteger(rounded) ? rounded.toFixed(1) : String(rounded)) + 's';
  }

  return {
    DEFAULT_TABLES: DEFAULT_TABLES,
    parseM4Content: parseM4Content,
    getSnapshotAt: getSnapshotAt,
    formatTimestamp: formatTimestamp
  };
});
