/**
 * Temporary release mode: complaints without OTP. Only the exact value "false" turns it on,
 * so a missing or mistyped setting keeps the mobile verification requirement.
 */
export const guestComplaints = () => process.env.CITIZEN_OTP_REQUIRED?.trim() === "false";
