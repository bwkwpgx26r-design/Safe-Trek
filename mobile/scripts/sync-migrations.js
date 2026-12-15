// Schreibt jede src/data/migrations/*.sql als TS-Modul, damit Metro sie bündeln kann.
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'src', 'data', 'migrations');
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.sql'))) {
  const sql = fs.readFileSync(path.join(dir, f), 'utf8');
  if (sql.includes('`') || sql.includes('${')) throw new Error(`${f}: Backticks sind nicht erlaubt`);
  const header = `// Erzeugt aus ${f} (Test prüft Gleichheit). Nicht von Hand ändern, sondern die .sql-Datei bearbeiten und\n// \`node scripts/sync-migrations.js\` ausführen.\n`;
  fs.writeFileSync(path.join(dir, f.replace(/\.sql$/, '.ts')), header + 'export default `' + sql + '`;\n');
}
