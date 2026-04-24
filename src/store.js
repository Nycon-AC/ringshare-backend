const { v4: uuidv4 } = require("uuid");

// ─────────────────────────────────────────────────────────────────
// In-memory store — data lives as long as the server is running.
// Good enough for a prototype. We can swap in a real database later.
// ─────────────────────────────────────────────────────────────────

const store = {

  // ── Members ────────────────────────────────────────────────────
  members: [
    { id: uuidv4(), name: "Gary",   phone: "+14045550101", isOnline: true,  isLeader: true  },
    { id: uuidv4(), name: "Andrew", phone: "+14045550102", isOnline: true,  isLeader: false },
    { id: uuidv4(), name: "Bill",   phone: "+14045550103", isOnline: false, isLeader: false },
    { id: uuidv4(), name: "Matt",   phone: "+14045550104", isOnline: true,  isLeader: false },
    { id: uuidv4(), name: "Steve",  phone: "+14045550105", isOnline: true,  isLeader: false },
  ],

  // ── Call history ───────────────────────────────────────────────
  callHistory: [],

  // ── Voicemails ─────────────────────────────────────────────────
  voicemails: [],

  // ── Settings ───────────────────────────────────────────────────
  settings: {
    ringMode: "simultaneous",   // "simultaneous" | "ordered"
    quietHoursEnabled: false,
    quietStart: "22:00",        // 24h format
    quietEnd:   "07:00",
    sharedNumber: process.env.TWILIO_PHONE_NUMBER || "+14045550192",
    groupId: "GRP-4829-XKZT",
  },
};

module.exports = store;
