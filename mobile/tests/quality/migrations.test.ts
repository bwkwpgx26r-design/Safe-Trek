import fs from 'fs';
import path from 'path';
import m001 from '../../src/data/migrations/001_init';

it('TS-Migration entspricht der SQL-Datei', () => {
  const sql = fs.readFileSync(path.join(__dirname, '../../src/data/migrations/001_init.sql'), 'utf8');
  expect(m001).toBe(sql);
});
