const express = require("express");
const router = express.Router();
const store = require("../store");

// GET /voicemails — list all voicemails, newest first
router.get("/", (req, res) => {
  const sorted = [...store.voicemails].sort(
    (a, b) => new Date(b.recordedAt) - new Date(a.recordedAt)
  );
  res.json(sorted);
});

// PATCH /voicemails/:id/read — mark a voicemail as listened to
router.patch("/:id/read", (req, res) => {
  const vm = store.voicemails.find((v) => v.id === req.params.id);
  if (!vm) return res.status(404).json({ error: "Voicemail not found" });

  vm.isRead = true;
  res.json(vm);
});

// DELETE /voicemails/:id — delete a voicemail
router.delete("/:id", (req, res) => {
  const before = store.voicemails.length;
  store.voicemails = store.voicemails.filter((v) => v.id !== req.params.id);

  if (store.voicemails.length === before) {
    return res.status(404).json({ error: "Voicemail not found" });
  }
  res.json({ success: true });
});

module.exports = router;
