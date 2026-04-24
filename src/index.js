require("dotenv").config();
const express = require("express");
const cors = require("cors");

const app = express();

// ─── Middleware ───────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false })); // Required for Twilio webhooks

// ─── Routes ──────────────────────────────────────────────────────
app.use("/members",      require("./routes/members"));
app.use("/calls",        require("./routes/calls"));
app.use("/voicemails",   require("./routes/voicemails"));
app.use("/twilio",       require("./routes/twilio"));

// ─── Health check ────────────────────────────────────────────────
app.get("/", (req, res) => {
  res.json({
    status: "ok",
    service: "RingShare Backend",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  });
});

// ─── Start server ─────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ RingShare server running on port ${PORT}`);
  console.log(`📞 Twilio number: ${process.env.TWILIO_PHONE_NUMBER}`);
});
