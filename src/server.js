"use strict";
const { Store } = require("./store");
const { createApp } = require("./app");
const port = Number(process.env.PORT) || 3000;
createApp(new Store()).listen(port, () =>
  console.log(`Clinic Appointment System running at http://localhost:${port}`));
