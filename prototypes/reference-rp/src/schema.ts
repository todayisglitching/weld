// Separate tables from the standalone inventory sample; these names are stable.
export const createStatements = [
    "CREATE TABLE IF NOT EXISTS weld_rp_characters (owner TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, role INTEGER NOT NULL CHECK(typeof(role)='integer' AND role BETWEEN 0 AND 2), wallet INTEGER NOT NULL CHECK(typeof(wallet)='integer' AND wallet BETWEEN 0 AND 65535), revision INTEGER NOT NULL CHECK(typeof(revision)='integer' AND revision BETWEEN 0 AND 4294967295))",
    "CREATE TABLE IF NOT EXISTS weld_rp_items (owner TEXT NOT NULL, slot INTEGER NOT NULL CHECK(typeof(slot)='integer' AND slot BETWEEN 0 AND 99), item INTEGER NOT NULL CHECK(typeof(item)='integer' AND item BETWEEN 1 AND 3), PRIMARY KEY(owner,slot))",
] as const
export const updateCharacter = "UPDATE weld_rp_characters SET role=?, wallet=?, revision=? WHERE owner=? AND revision=?"
export const insertItem = "INSERT INTO weld_rp_items(owner,slot,item) VALUES(?,?,?)"
export const replaceItem = "INSERT OR REPLACE INTO weld_rp_items(owner,slot,item) VALUES(?,?,?)"
export const deleteItem = "DELETE FROM weld_rp_items WHERE owner=? AND slot=?"
