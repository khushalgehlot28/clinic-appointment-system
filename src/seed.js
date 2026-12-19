"use strict";
// Re-seeds data/db.json from data/sample.json (demo accounts, scrypt-hashed).
const fs = require("node:fs");
const { seedData, DEFAULT_DB } = require("./store");
fs.writeFileSync(DEFAULT_DB, JSON.stringify(seedData(), null, 2));
console.log(`Seeded ${DEFAULT_DB} with fictional demo accounts (see README).`);
