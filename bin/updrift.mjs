#!/usr/bin/env node
import { main } from "../src/cli.mjs";

main().then(
  (code) => { process.exitCode = code; },
  (err) => {
    console.error(`updrift: ${err.message}`);
    process.exitCode = 1;
  },
);
