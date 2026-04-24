const express = require("express");
const router = express.Router();
const { v4: uuidv4 } = require("uuid");
const store = require("../store");

// GET /members — list all members
router.get("/", (req, res) => {
  res.json(store.members);
});

// POST /members — add a new member
router.post("/", (req, res) => {
  const { name, phone } = req.body;

  if (!name || !phone) {
    return res.status(400).json({ error: "name and phone are required" });
  }

  // Normalise phone to E.164 if user typed a local format
  const normalisedPhone = phone.startsWith("+") ? phone : `+1${phone.replace(/\D/g, "")}`;

  const member = {
    id:       uuidv4(),
    name:     name.trim(),
    phone:    normalisedPhone,
    isOnline: true,
    isLeader: false,
  };

  store.members.push(member);
  res.status(201).json(member);
});

// PATCH /members/:id — update a member (name, phone, isOnline)
router.patch("/:id", (req, res) => {
  const idx = store.members.findIndex((m) => m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Member not found" });

  const allowed = ["name", "phone", "isOnline"];
  allowed.forEach((field) => {
    if (req.body[field] !== undefined) {
      store.members[idx][field] = req.body[field];
    }
  });

  res.json(store.members[idx]);
});

// DELETE /members/:id — remove a member
router.delete("/:id", (req, res) => {
  const before = store.members.length;
  store.members = store.members.filter((m) => m.id !== req.params.id);

  if (store.members.length === before) {
    return res.status(404).json({ error: "Member not found" });
  }
  res.json({ success: true });
});

module.exports = router;
