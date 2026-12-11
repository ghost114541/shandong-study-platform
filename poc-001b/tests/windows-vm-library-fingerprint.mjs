import { createHash } from 'node:crypto'
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const [libraryArg, profileArg] = process.argv.slice(2)
if (!libraryArg || !profileArg) {
  throw new Error('Provide the synthetic test library and its disposable app profile')
}

const library = resolve(libraryArg)
const profile = resolve(profileArg)
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')

function filesUnder(root, directory = root) {
  if (!existsSync(directory)) return {}
  if (lstatSync(directory).isSymbolicLink()) throw new Error('Unexpected linked test directory')

  const entries = {}
  for (const name of readdirSync(directory).sort()) {
    const path = join(directory, name)
    const info = lstatSync(path)
    if (info.isSymbolicLink()) throw new Error('Unexpected linked test file')
    if (info.isDirectory()) Object.assign(entries, filesUnder(root, path))
    else if (info.isFile()) {
      entries[relative(root, path).replaceAll('\\', '/')] = {
        bytes: info.size,
        sha256: sha256(readFileSync(path)),
      }
    }
  }
  return entries
}

function representValue(value) {
  if (typeof value === 'bigint') return ['integer', value.toString()]
  if (value instanceof Uint8Array) return ['blob', Buffer.from(value).toString('hex')]
  return [typeof value, value]
}

const db = new DatabaseSync(join(library, 'study.sqlite3'), { readOnly: true })
let result
try {
  db.exec('PRAGMA query_only=ON; BEGIN')
  const tables = {}
  const revisions = {}
  const definitions = db.prepare(
    "SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name",
  ).all()
  for (const { name } of definitions) {
    const quoted = '"' + name.replaceAll('"', '""') + '"'
    const statement = db.prepare('SELECT * FROM ' + quoted)
    statement.setReadBigInts(true)
    const rows = statement.all()
    tables[name] = rows.map((row) => {
      const values = Object.entries(row).map(([key, value]) => [key, representValue(value)])
      return sha256(JSON.stringify(values))
    }).sort()
    if (name === 'question_revision') {
      for (const row of rows) revisions[String(row.id)] = sha256(row.content_json)
    }
  }
  const resources = {}
  for (const directory of ['attachments', 'paper-pdfs']) {
    resources[directory] = filesUnder(library, join(library, directory))
  }
  result = {
    applicationId: db.prepare('PRAGMA application_id').get().application_id,
    schemaVersion: db.prepare('PRAGMA user_version').get().user_version,
    integrity: db.prepare('PRAGMA integrity_check').all(),
    foreignKeyViolations: db.prepare('PRAGMA foreign_key_check').all(),
    schema: db.prepare('SELECT type, name, tbl_name, sql FROM sqlite_schema ORDER BY type, name').all(),
    tables,
    revisions,
    resources,
    protectionFiles: filesUnder(profile, join(profile, 'data-protection')),
  }
} finally {
  db.close()
}
console.log(JSON.stringify(result))
