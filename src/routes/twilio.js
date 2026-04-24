const express = require("express");
const router  = express.Router();
const twilio  = require("twilio");
const { v4: uuidv4 } = require("uuid");
const store   = require("../store");
const { isQuietHours } = require("../helpers/quietHours");

const VoiceResponse = twilio.twiml.VoiceResponse;
const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

// ─────────────────────────────────────────────────────────────────
// POST /twilio/incoming
//
// Twilio calls this webhook the moment someone dials your number.
// We respond with TwiML that tells Twilio what to do next:
//   • If quiet hours → go straight to voicemail
//   • If simultaneous ring → dial all online members at once
//   • If ordered ring → dial members one at a time (via <Dial action>)
// ─────────────────────────────────────────────────────────────────
router.post("/incoming", (req, res) => {
  const twiml  = new VoiceResponse();
  const caller = req.body.From || "Unknown";

  // Log this call immediately as "in progress"
  const callRecord = {
    id:         uuidv4(),
    callSid:    req.body.CallSid,
    caller,
    startedAt:  new Date().toISOString(),
    answeredBy: null,
    duration:   0,
    wasVoicemail: false,
  };
  store.callHistory.push(callRecord);

  // ── Quiet hours → skip straight to voicemail ──────────────────
  if (isQuietHours()) {
    twiml.say({ voice: "alice" }, "The team is currently unavailable. Please leave a message.");
    twiml.record({
      action:           `${BASE_URL}/twilio/voicemail-complete`,
      maxLength:        120,
      playBeep:         true,
      recordingStatusCallback: `${BASE_URL}/twilio/recording-status`,
    });
    callRecord.wasVoicemail = true;
    res.type("text/xml").send(twiml.toString());
    return;
  }

  const onlineMembers = store.members.filter((m) => m.isOnline && m.phone);

  if (onlineMembers.length === 0) {
    // No one online — go straight to voicemail
    twiml.say({ voice: "alice" }, "No one is available right now. Please leave a message after the tone.");
    twiml.record({
      action:   `${BASE_URL}/twilio/voicemail-complete`,
      maxLength: 120,
      playBeep:  true,
    });
    callRecord.wasVoicemail = true;
    res.type("text/xml").send(twiml.toString());
    return;
  }

  const { ringMode } = store.settings;

  if (ringMode === "simultaneous") {
    // ── Ring everyone at once ────────────────────────────────────
    const dial = twiml.dial({
      timeout:    20,
      callerId:   process.env.TWILIO_PHONE_NUMBER,
      action:     `${BASE_URL}/twilio/dial-complete?callId=${callRecord.id}`,
    });

    onlineMembers.forEach((member) => {
      dial.number({
        statusCallbackEvent: "answered completed",
        statusCallback:      `${BASE_URL}/twilio/member-answered?memberId=${member.id}&callId=${callRecord.id}`,
      }, member.phone);
    });

  } else {
    // ── Ordered ring — first member in list ──────────────────────
    const first = onlineMembers[0];
    const remainingIds = onlineMembers.slice(1).map((m) => m.id).join(",");

    const dial = twiml.dial({
      timeout:  15,
      callerId: process.env.TWILIO_PHONE_NUMBER,
      action:   `${BASE_URL}/twilio/dial-complete?callId=${callRecord.id}&remaining=${remainingIds}`,
    });

    dial.number({
      statusCallbackEvent: "answered completed",
      statusCallback:      `${BASE_URL}/twilio/member-answered?memberId=${first.id}&callId=${callRecord.id}`,
    }, first.phone);
  }

  res.type("text/xml").send(twiml.toString());
});

// ─────────────────────────────────────────────────────────────────
// POST /twilio/dial-complete
//
// Twilio calls this after the <Dial> finishes (answered or no answer).
// DialCallStatus will be "completed" (answered) or "no-answer" / "busy".
// For ordered mode, if unanswered, we try the next member.
// If no one answers, we fall through to voicemail.
// ─────────────────────────────────────────────────────────────────
router.post("/dial-complete", (req, res) => {
  const twiml      = new VoiceResponse();
  const { callId, remaining } = req.query;
  const dialStatus = req.body.DialCallStatus;

  if (dialStatus === "completed") {
    // Someone answered — call is done, just hang up cleanly
    res.type("text/xml").send(twiml.toString());
    return;
  }

  // Not answered — check if we have more members to try (ordered mode)
  if (remaining) {
    const remainingIds = remaining.split(",").filter(Boolean);
    if (remainingIds.length > 0) {
      const nextId     = remainingIds[0];
      const nextMember = store.members.find((m) => m.id === nextId);
      const stillLeft  = remainingIds.slice(1).join(",");

      if (nextMember) {
        const dial = twiml.dial({
          timeout:  15,
          callerId: process.env.TWILIO_PHONE_NUMBER,
          action:   `${BASE_URL}/twilio/dial-complete?callId=${callId}&remaining=${stillLeft}`,
        });
        dial.number({
          statusCallbackEvent: "answered completed",
          statusCallback:      `${BASE_URL}/twilio/member-answered?memberId=${nextMember.id}&callId=${callId}`,
        }, nextMember.phone);

        res.type("text/xml").send(twiml.toString());
        return;
      }
    }
  }

  // No one answered — go to voicemail
  const callRecord = store.callHistory.find((c) => c.id === callId);
  if (callRecord) callRecord.wasVoicemail = true;

  twiml.say({ voice: "alice" },
    "Sorry, no one is available to take your call right now. " +
    "Please leave a message after the tone and we'll get back to you."
  );
  twiml.record({
    action:   `${BASE_URL}/twilio/voicemail-complete?callId=${callId}`,
    maxLength: 120,
    playBeep:  true,
  });

  res.type("text/xml").send(twiml.toString());
});

// ─────────────────────────────────────────────────────────────────
// POST /twilio/member-answered
//
// Status callback fired when a specific member answers or their
// leg completes. We use this to record who picked up.
// ─────────────────────────────────────────────────────────────────
router.post("/member-answered", (req, res) => {
  const { memberId, callId } = req.query;
  const callStatus = req.body.CallStatus;

  if (callStatus === "in-progress") {
    const member     = store.members.find((m) => m.id === memberId);
    const callRecord = store.callHistory.find((c) => c.id === callId);

    if (member && callRecord && !callRecord.answeredBy) {
      callRecord.answeredBy = member.name;
    }
  }

  res.sendStatus(200);
});

// ─────────────────────────────────────────────────────────────────
// POST /twilio/voicemail-complete
//
// Twilio calls this after a voicemail recording finishes.
// We save the recording URL and duration.
// ─────────────────────────────────────────────────────────────────
router.post("/voicemail-complete", (req, res) => {
  const twiml    = new VoiceResponse();
  const { callId } = req.query;

  const recordingUrl = req.body.RecordingUrl;
  const duration     = parseInt(req.body.RecordingDuration, 10) || 0;
  const caller       = req.body.From || req.body.Caller || "Unknown";

  if (recordingUrl && duration > 0) {
    const vm = {
      id:          uuidv4(),
      callId:      callId || null,
      callerNumber: caller,
      recordingUrl: `${recordingUrl}.mp3`,
      duration,
      recordedAt:  new Date().toISOString(),
      isRead:      false,
    };
    store.voicemails.push(vm);

    // Update matching call record
    const callRecord = store.callHistory.find((c) => c.id === callId);
    if (callRecord) {
      callRecord.wasVoicemail = true;
      callRecord.duration     = duration;
    }
  }

  twiml.say({ voice: "alice" }, "Thank you. Goodbye.");
  twiml.hangup();
  res.type("text/xml").send(twiml.toString());
});

// ─────────────────────────────────────────────────────────────────
// POST /twilio/recording-status
// Generic recording status callback (used by quiet hours flow)
// ─────────────────────────────────────────────────────────────────
router.post("/recording-status", (req, res) => {
  res.sendStatus(200);
});

module.exports = router;
