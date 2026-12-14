export function createModelAuditStore(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS model_audits (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL, agent TEXT NOT NULL, session_id TEXT,
    prompt TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL, body TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS model_audits_owner_agent ON model_audits (owner, agent, created_at DESC)`);
  const insert = db.prepare('INSERT INTO model_audits VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const find = db.prepare('SELECT body FROM model_audits WHERE owner = ? AND id = ?');
  const recent = db.prepare(`SELECT id, session_id AS sessionId, prompt, status, created_at AS at
    FROM model_audits WHERE owner = ? AND agent = ? ORDER BY created_at DESC, rowid DESC LIMIT 30`);
  return {
    save(owner, run) {
      insert.run(run.id, owner, run.agent, run.sessionId, run.prompt, run.result.status, run.at, JSON.stringify(run));
    },
    find(owner, id) {
      const row = find.get(owner, id);
      return row ? JSON.parse(row.body) : null;
    },
    recent: (owner, agent) => recent.all(owner, agent),
  };
}
