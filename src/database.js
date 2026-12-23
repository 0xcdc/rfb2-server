import credentials from '../credentials.js';
import mysql from 'mysql2';


function objectClause(filters) {
  if (!filters || typeof filters !== 'object' || Array.isArray(filters)) {
    return '';
  }
  return Object.keys(filters).map(col => `${col} = :${col}`);
}

export function whereClause(whereFilters) {
  if (!whereFilters) return '';

  const clauses = Array.isArray(whereFilters)
    ? whereFilters.flatMap(item => {
        if (typeof item === 'string') {
          const trimmed = item.trim();
          return trimmed ? [trimmed] : [];
        }
        return objectClause(item);
      })
    : objectClause(whereFilters);

  if (clauses.length === 0) return '';

  return `WHERE ${clauses.join('\n    AND ')}`;
}

class LoggingConnection {
  constructor(conn) {
    if (!conn) throw Error('connection needed');
    this.connection = conn;
  }

  all(sql, params) {
    return this.execute(sql, params)
      .then( ([rows]) => rows);
  }

  beginTransaction() {
    console.log('-------BEGIN TRAN--------');
    return this.connection.beginTransaction();
  }

  commit() {
    console.log('--------COMMIT-----------');
    return this.connection.commit();
  }

  destroy() {
    return this.connection.destroy();
  }

  formatSqlLiteral(value) {
    if (value === null || value === undefined) return 'NULL';
    if (typeof value === 'number') {
      return Number.isFinite(value) ? String(value) : 'NULL';
    }
    if (typeof value === 'boolean') return value ? '1' : '0';
    if (value instanceof Date) {
      const pad = n => String(n).padStart(2, '0');
      return `'${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())} ` +
        `${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}'`;
    }
    if (Array.isArray(value)) {
      return `(${value.map(v=> this.formatSqlLiteral(v)).join(', ')})`;
    }
    if (typeof value === 'object') {
      return this.formatSqlLiteral(JSON.stringify(value));
    }

    // Escape backslashes, single quotes, and control chars for MySQL string literals
    const escaped = String(value)
      .replace(/\\/g, '\\\\')
      .replace(/'/g, '\\\'')
      .replace(/\0/g, '\\0')
      .replace(/\n/g, '\\n')
      .replace(/\r/g, '\\r')
      .replaceAll(String.fromCharCode(0x1a), '\\Z');
    return `'${escaped}'`;
  }

  interpolateSql(sql, params = {}) {
    // Skip `:param` inside single/double quotes or backticks so literals/identifiers aren't mangled
    return sql.replace(
      /('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:``|[^`])*`)|:([A-Za-z_][A-Za-z0-9_]*)/g,
      (match, quoted, name) => {
        if (quoted) return quoted;
        if (!Object.prototype.hasOwnProperty.call(params, name)) return match;
        return this.formatSqlLiteral(params[name]);
      }
    );
  }

  execute(sql, params) {
    const p = params || {};
    const logInfo = { parameters: p };
    const start = Date.now();
    return this.connection.execute(sql, p)
      .then( value => value )
      .catch(err => {
        logInfo.error = err.message || err;
        throw err;
      })
      .finally( () => {
        const end = Date.now();
        const duration = end - start;
        logInfo.executionTimeMilliSecs = duration;
        let cleanSql = sql;
        try {
          cleanSql = this.interpolateSql(sql, p).replace(/^\s*\n+|\n+\s*$/g, '');
        } catch (fmtErr) {
          logInfo.interpolateError = fmtErr.message || String(fmtErr);
        }
        const logFn = logInfo.error ? console.error : console.log;

        const ANSI_SQL = '\x1b[96m'; // bright cyan
        const ANSI_RESET = '\x1b[0m';

        logFn(`
${JSON.stringify(logInfo)}
--- SQL ---
${ANSI_SQL}${cleanSql}${ANSI_RESET}
-----------`
        );
      });
  }

  release() {
    this.connection.release();
    this.connection = null;
  }


  pullNextKey(tableName) {
    return this.execute(
      `
      update \`keys\`
        set next_key = next_key + 1
        where tablename = '${tableName}'`)
      .then( () =>
        this.execute(
          `
          select next_key
            from \`keys\`
            where tablename = '${tableName}';`))
      .then( ([results]) => results[0].next_key);
  }

  rollback() {
    console.log('--------ROLLBACK-------');
    return this.connection.rollback();
  }

  update(tablename, keys, values) {
    const keyColumns = Object.keys(keys);
    if (keyColumns.length == 0) throw Error('keys missing to update');
    const valueColumns = Object.keys(values);
    if (valueColumns.length == 0) throw Error('values missing to update');

    const sql = `
UPDATE ${tablename}
  SET ${valueColumns.map( k => `${k}=:${k}`).join(',\n      ')}
  ${whereClause(keys)}`;
    return this.execute(sql, { ...keys, ...values });
  }

  upsert(tableName, values) {
    console.log('upsert');

    const keys = Object.keys(values);
    const sql = `
INSERT INTO ${tableName} (${keys.join(', ')})
  VALUES(${keys.map(k => `:${k}`).join(', ')})
ON DUPLICATE KEY UPDATE
${keys.map( k=> `  ${k} = :${k}`).join(',\n      ')}`;

    return this.execute(
      sql,
      values
    );
  }
}

class Database {
  constructor() {
    this.pool = mysql.createPool({
      namedPlaceholders: true,
      charset: 'utf8mb4',
      ...credentials.mysql,
    });
  }

  all(sql, params) {
    return this.withConnection( conn => conn.all(sql, params));
  }

  execute(sql, params) {
    return this.withConnection( conn => conn.execute(sql, params));
  }

  async transaction(fn) {
    const rawConn = await this.pool.promise().getConnection();
    const conn = new LoggingConnection(rawConn);
    let inTransaction = false;
    let destroyed = false;

    try {
      await conn.beginTransaction();
      inTransaction = true;

      const result = await fn(conn);
      await conn.commit();
      inTransaction = false;
      return result;
    } catch (err) {
      if (inTransaction) {
        try {
          await conn.rollback();
        } catch (rollbackErr) {
          console.error('Rollback failed; destroying connection:', rollbackErr);
          destroyed = true;
          conn.destroy();
        }
      }
      console.error(err);
      throw err;
    } finally {
      if (!destroyed) {
        conn.release();
      }
    }
  }

  pullNextKey(tableName) {
    return this.transaction( conn => conn.pullNextKey(tableName));
  }

  update(tableName, keys, values) {
    return this.withConnection( conn => conn.update(tableName, keys, values));
  }

  upsert(tableName, values) {
    return this.withConnection( conn => conn.upsert(tableName, values));
  }

  withConnection(fn) {
    return this.pool.promise().getConnection()
      .then( conn => {
        conn = new LoggingConnection(conn);
        return fn(conn)
          .catch( err => {
            console.error(err);
            throw err;
          })
          .finally(() => {
            conn.release();
          });
      })
      .catch( err => {
        console.error(err);
        throw err;
      });
  }
}

const database = new Database();

export default database;
