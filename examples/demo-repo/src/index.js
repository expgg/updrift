import express from "express";
import React from "react";

const app = express();
app.get("/", (req, res) => res.json({ ok: true }));
app.listen(3000);
export default React;
