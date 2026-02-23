const express = require("express");
const { twiml: { MessagingResponse } } = require("twilio");
const supabase = require("../lib/supabase");
const twilioClient = require("../lib/twilio");

const router = express.Router();

// ---------------------------------------------------------------------------
// POST /twilio/missed-call
// Twilio hits this when a call goes unanswered. We look up the business by
// the Twilio number that was called, then send the caller an SMS using the
// business's custom template.
// ---------------------------------------------------------------------------
router.post("/missed-call", async (req, res) => {
  try {
    const { CallStatus, Called, From } = req.body;

    // Only act on missed / no-answer / busy calls
    if (!["no-answer", "busy", "canceled"].includes(CallStatus)) {
      return res.status(200).send("<Response/>");
    }

    // Look up business by the Twilio number that was called
    const { data: business, error } = await supabase
      .from("businesses")
      .select("*")
      .eq("twilio_number", Called)
      .single();

    if (error || !business) {
      console.error("Business not found for number:", Called, error);
      return res.status(200).send("<Response/>");
    }

    // Build the SMS body from the business's template
    let smsBody = business.sms_template || `Hey! Sorry we missed your call. We'll get back to you shortly.`;

    // Inject booking URL if the business has one
    if (business.booking_url) {
      smsBody += `\n\nBook an appointment: ${business.booking_url}`;
    }

    // Send the SMS to the caller
    await twilioClient.messages.create({
      body: smsBody,
      from: Called, // send from the same Twilio number
      to: From,
    });

    console.log(`Sent missed-call SMS to ${From} for business ${business.id}`);
    return res.status(200).send("<Response/>");
  } catch (err) {
    console.error("missed-call error:", err);
    return res.status(500).send("Internal error");
  }
});

// ---------------------------------------------------------------------------
// POST /twilio/inbound-sms
// When a caller replies to the auto-SMS, forward their message to the
// business owner's WhatsApp number via Twilio's WhatsApp API.
// ---------------------------------------------------------------------------
router.post("/inbound-sms", async (req, res) => {
  try {
    const { From, To, Body } = req.body;

    // Look up business by the Twilio number that received the SMS
    const { data: business, error } = await supabase
      .from("businesses")
      .select("*")
      .eq("twilio_number", To)
      .single();

    if (error || !business) {
      console.error("Business not found for number:", To, error);
      return res.status(200).send("<Response/>");
    }

    // Forward to the business owner's WhatsApp
    await twilioClient.messages.create({
      body: `New reply from ${From}:\n\n${Body}`,
      from: `whatsapp:${process.env.TWILIO_WHATSAPP_FROM}`,
      to: `whatsapp:${business.owner_whatsapp}`,
    });

    console.log(`Forwarded SMS from ${From} to ${business.owner_whatsapp}`);

    // Optionally acknowledge to the caller
    const twimlResp = new MessagingResponse();
    twimlResp.message("Thanks for your message! The business owner has been notified.");
    return res.type("text/xml").send(twimlResp.toString());
  } catch (err) {
    console.error("inbound-sms error:", err);
    return res.status(500).send("Internal error");
  }
});

module.exports = router;
