import fs from 'fs';
import path from 'path';

const dataDir = path.join(__dirname, '../../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dataFile = path.join(dataDir, 'data.json');

interface DataStore {
  users: any[];
  projects: any[];
  project_milestones: any[];
  donations: any[];
  fund_allocation_plans: any[];
  beneficiaries: any[];
  disbursements: any[];
  disbursement_rules: any[];
  project_photos: any[];
  audits: any[];
  audit_checklist_items: any[];
  monthly_reports: any[];
  notifications: any[];
  fund_flow_records: any[];
  historical_project_data: any[];
  regional_needs: any[];
}

let data: DataStore = {
  users: [],
  projects: [],
  project_milestones: [],
  donations: [],
  fund_allocation_plans: [],
  beneficiaries: [],
  disbursements: [],
  disbursement_rules: [],
  project_photos: [],
  audits: [],
  audit_checklist_items: [],
  monthly_reports: [],
  notifications: [],
  fund_flow_records: [],
  historical_project_data: [],
  regional_needs: [],
};

function loadData() {
  try {
    if (fs.existsSync(dataFile)) {
      const raw = fs.readFileSync(dataFile, 'utf-8');
      data = JSON.parse(raw);
    }
  } catch (err) {
    console.error('加载数据失败:', err);
  }
}

function saveData() {
  try {
    fs.writeFileSync(dataFile, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('保存数据失败:', err);
  }
}

function now() {
  return new Date().toISOString();
}

export const db = {
  prepare: (sql: string) => {
    return {
      get: (...params: any[]) => {
        return queryOne(sql, params);
      },
      all: (...params: any[]) => {
        return queryAll(sql, params);
      },
      run: (...params: any[]) => {
        return execute(sql, params);
      },
    };
  },
};

function parseSql(sql: string): { table: string; type: string; fields?: string[]; where?: string; values?: any[] } {
  sql = sql.trim();
  const upper = sql.toUpperCase();

  if (upper.startsWith('SELECT')) {
    const fromMatch = sql.match(/FROM\s+(\w+)/i);
    const whereMatch = sql.match(/WHERE\s+(.+?)(?:ORDER|LIMIT|$)/i);
    return {
      type: 'select',
      table: fromMatch ? fromMatch[1] : '',
      where: whereMatch ? whereMatch[1].trim() : undefined,
    };
  }

  if (upper.startsWith('INSERT INTO')) {
    const match = sql.match(/INSERT\s+INTO\s+(\w+)\s*\(([^)]+)\)\s*VALUES/i);
    return {
      type: 'insert',
      table: match ? match[1] : '',
      fields: match ? match[2].split(',').map(s => s.trim()) : [],
    };
  }

  if (upper.startsWith('UPDATE')) {
    const match = sql.match(/UPDATE\s+(\w+)\s+SET/i);
    const whereMatch = sql.match(/WHERE\s+(.+?)$/i);
    return {
      type: 'update',
      table: match ? match[1] : '',
      where: whereMatch ? whereMatch[1].trim() : undefined,
    };
  }

  if (upper.startsWith('DELETE FROM')) {
    const match = sql.match(/DELETE\s+FROM\s+(\w+)/i);
    const whereMatch = sql.match(/WHERE\s+(.+?)$/i);
    return {
      type: 'delete',
      table: match ? match[1] : '',
      where: whereMatch ? whereMatch[1].trim() : undefined,
    };
  }

  return { type: 'unknown', table: '' };
}

function evalCondition(condition: string, row: any, params: any[]): boolean {
  let paramIdx = 0;
  let cond = condition.replace(/\?/g, () => {
    const val = params[paramIdx++];
    return typeof val === 'string' ? `'${val.replace(/'/g, "\\'")}'` : val;
  });

  cond = cond.replace(/\s*=\s*/g, ' === ');
  cond = cond.replace(/\s*AND\s*/gi, ' && ');
  cond = cond.replace(/\s*OR\s*/gi, ' || ');
  cond = cond.replace(/(\w+)/g, (match) => {
    if (['true', 'false', 'null', 'undefined', '&&', '||'].includes(match.toLowerCase())) return match;
    if (match.startsWith("'") || match.startsWith('"') || !isNaN(Number(match))) return match;
    return `row['${match}']`;
  });

  try {
    return eval(cond);
  } catch {
    return true;
  }
}

function queryOne(sql: string, params: any[]): any {
  const parsed = parseSql(sql);
  const table = parsed.table as keyof DataStore;
  const rows = data[table] || [];

  if (parsed.where) {
    const filtered = rows.filter(row => evalCondition(parsed.where!, row, params));
    return filtered[0] || undefined;
  }

  return rows[0] || undefined;
}

function queryAll(sql: string, params: any[]): any[] {
  const parsed = parseSql(sql);
  const table = parsed.table as keyof DataStore;
  let rows = [...(data[table] || [])];

  if (parsed.where) {
    rows = rows.filter(row => evalCondition(parsed.where!, row, params));
  }

  const orderMatch = sql.match(/ORDER\s+BY\s+(\w+)(?:\s+(ASC|DESC))?/i);
  if (orderMatch) {
    const orderField = orderMatch[1];
    const orderDir = orderMatch[2]?.toUpperCase() === 'DESC' ? -1 : 1;
    rows.sort((a, b) => {
      if (a[orderField] < b[orderField]) return -1 * orderDir;
      if (a[orderField] > b[orderField]) return 1 * orderDir;
      return 0;
    });
  }

  const limitMatch = sql.match(/LIMIT\s+(\d+)/i);
  if (limitMatch) {
    rows = rows.slice(0, parseInt(limitMatch[1]));
  }

  return rows;
}

function execute(sql: string, params: any[]): { lastID: number; changes: number } {
  const parsed = parseSql(sql);
  const table = parsed.table as keyof DataStore;

  if (parsed.type === 'insert') {
    const newRow: any = {
      created_at: now(),
      updated_at: now(),
    };

    const values = params;
    parsed.fields?.forEach((field, idx) => {
      if (idx < values.length) {
        newRow[field.trim()] = values[idx];
      }
    });

    (data[table] as any[]).push(newRow);
    saveData();
    return { lastID: (data[table] as any[]).length, changes: 1 };
  }

  if (parsed.type === 'update') {
    let changes = 0;
    const rows = data[table] as any[];

    const setMatch = sql.match(/SET\s+(.+?)\s+WHERE/i) || sql.match(/SET\s+(.+?)$/i);
    if (setMatch) {
      const setStr = setMatch[1];
      const assignments = setStr.split(',').map(s => s.trim());

      for (let i = 0; i < rows.length; i++) {
        if (!parsed.where || evalCondition(parsed.where, rows[i], params)) {
          let paramIdx = 0;
          assignments.forEach(assign => {
            const parts = assign.split(/=\s*COALESCE\(|=\s*/i);
            const field = parts[0].trim();
            let value: any;
            
            if (assign.toUpperCase().includes('COALESCE')) {
              const coalesceMatch = assign.match(/COALESCE\(\?,\s*(\w+)\)/i);
              value = params[paramIdx++] ?? rows[i][coalesceMatch?.[1] || field];
            } else {
              value = params[paramIdx++];
            }
            
            if (field !== 'COALESCE') {
              rows[i][field] = value;
            }
          });
          rows[i].updated_at = now();
          changes++;
        }
      }
    }

    saveData();
    return { lastID: 0, changes };
  }

  if (parsed.type === 'delete') {
    let changes = 0;
    const rows = data[table] as any[];
    data[table] = rows.filter(row => {
      if (parsed.where && !evalCondition(parsed.where, row, params)) {
        return true;
      }
      changes++;
      return false;
    }) as any;
    saveData();
    return { lastID: 0, changes };
  }

  return { lastID: 0, changes: 0 };
}

export function initDatabase() {
  loadData();
  console.log('数据库初始化完成');
  return db;
}

export { saveData, loadData, data };
export default db;
