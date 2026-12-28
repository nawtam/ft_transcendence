// Le SQL rejoué au démarrage et celui d'une base neuve doivent rester identiques.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { SCHEMA } = require('../src/db/schema');

const FILE = path.join(__dirname, '../../../database/init/05-social-sauvegardes.sql');

test('database/init/05 et src/db/schema.js contiennent le même SQL', { skip: !fs.existsSync(FILE) }, () => {
  assert.ok(fs.readFileSync(FILE, 'utf8').replace(/\r/g, '').includes(SCHEMA.trim()));
});
