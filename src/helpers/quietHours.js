const store = require("../store");

/**
 * Returns true if the current time falls within quiet hours.
 * Handles overnight ranges (e.g. 22:00 → 07:00).
 */
function isQuietHours() {
  const { quietHoursEnabled, quietStart, quietEnd } = store.settings;
  if (!quietHoursEnabled) return false;

  const now = new Date();
  const current = now.getHours() * 60 + now.getMinutes();

  const [sh, sm] = quietStart.split(":").map(Number);
  const [eh, em] = quietEnd.split(":").map(Number);
  const start = sh * 60 + sm;
  const end   = eh * 60 + em;

  // Overnight range (e.g. 22:00 to 07:00)
  if (start > end) return current >= start || current < end;

  // Same-day range (e.g. 09:00 to 17:00)
  return current >= start && current < end;
}

module.exports = { isQuietHours };
