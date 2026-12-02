// SQLite is retained only as the immutable migration source. Production routes use database/mongo.js.
const Database = require('better-sqlite3');
function openSqliteSource(filename) {
  if (!filename) throw new Error('Pass an explicit SQLite source file path.');
  return new Database(filename, { readonly: true, fileMustExist: true });
}
module.exports = { openSqliteSource };
