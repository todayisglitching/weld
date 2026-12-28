// Pure SQL text so the release migration can also be exercised by the Node
// SQLite test. The limits are passed by the caller from the shared protocol.
export function inventoryTableStatements(capacity: number, itemKinds: number): readonly string[] {
  if (!Number.isInteger(capacity) || capacity < 1 || !Number.isInteger(itemKinds) || itemKinds < 1)
    throw Error("Inventory limits must be positive integers")
  return [
    "CREATE TABLE IF NOT EXISTS weld_inventory_meta (" +
      "owner TEXT PRIMARY KEY NOT NULL, version INTEGER NOT NULL " +
      "CHECK(version >= 0 AND version <= 4294967295))",
    "CREATE TABLE IF NOT EXISTS weld_inventory_items (" +
      "owner TEXT NOT NULL, slot INTEGER NOT NULL CHECK(slot >= 0 AND slot < " +
      capacity +
      "), " +
      "item INTEGER NOT NULL CHECK(item > 0 AND item <= " +
      itemKinds +
      "), " +
      "PRIMARY KEY (owner, slot))",
  ]
}

// Keep the original table definitions intact for servers already on version 1.
export const addWallet =
  "ALTER TABLE weld_inventory_meta ADD COLUMN wallet INTEGER NOT NULL " +
  "DEFAULT 500 CHECK(typeof(wallet) = 'integer' AND wallet BETWEEN 0 AND 65535)"
export const updateMeta =
  "UPDATE weld_inventory_meta SET version = ?, wallet = ? WHERE owner = ? AND version = ?"

export const addJob =
  "ALTER TABLE weld_inventory_meta ADD COLUMN job INTEGER NOT NULL " +
  "DEFAULT 0 CHECK(typeof(job) = 'integer' AND job BETWEEN 0 AND 7)"
export const updateEmployment =
  "UPDATE weld_inventory_meta SET version = ?, wallet = ?, job = ? WHERE owner = ? AND version = ?"

// SQLite cannot widen an existing CHECK in place. The migration runner wraps
// the copy and rename in one transaction. Occupied slots live in another table.
export const widenJobId = [
  "CREATE TABLE weld_inventory_meta_v4 (" +
    "owner TEXT PRIMARY KEY NOT NULL, version INTEGER NOT NULL CHECK(version BETWEEN 0 AND 4294967295), " +
    "wallet INTEGER NOT NULL DEFAULT 500 CHECK(typeof(wallet) = 'integer' AND wallet BETWEEN 0 AND 65535), " +
    "job INTEGER NOT NULL DEFAULT 0 CHECK(typeof(job) = 'integer' AND job BETWEEN 0 AND 255))",
  "INSERT INTO weld_inventory_meta_v4 (owner, version, wallet, job) SELECT owner, version, wallet, job FROM weld_inventory_meta",
  "DROP TABLE weld_inventory_meta",
  "ALTER TABLE weld_inventory_meta_v4 RENAME TO weld_inventory_meta",
]
