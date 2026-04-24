const express = require("express");
const router = express.Router();
const store = require("../store");

// GET /calls — return full call history, newest first
router.get("/", (req, res) => {
  const sorted = [...store.callHistory].sort(
    (a, b) => new Date(b.startedAt) - new Date(a.startedAt)
  );
  res.json(sorted);
});

// GET /calls/stats — quick summary numbers for the home screen
router.get("/stats", (req, res) => {
  const total    = store.callHistory.length;
  const missed   = store.callHistory.filter((c) => !c.answeredBy).length;
  const answered = total - missed;

  res.json({ total, missed, answered });
});

module.exports = router;
