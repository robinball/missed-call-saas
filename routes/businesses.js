const express = require("express");
const supabase = require("../lib/supabase");
const twilioClient = require("../lib/twilio");

const router = express.Router();

// ---------------------------------------------------------------------------
// POST /businesses/provision
// Called after Stripe payment is confirmed. Buys a new Twilio phone number
// (local US number by default) and saves it against the business in Supabase.
//
// Expected JSON body:
//   { business_id: string, area_code?: string }
// ---------------------------------------------------------------------------
router.post("/provision", async (req, res) => {
  try {
    const { business_id, area_code } = req.body;

    if (!business_id) {
      return res.status(400).json({ error: "business_id is required" });
    }

    // Search for an available local number (optionally in a specific area code)
    const searchParams = { limit: 1 };
    if (area_code) searchParams.areaCode = area_code;

    const available = await twilioClient
      .availablePhoneNumbers("US")
      .local.list(searchParams);

    if (!available.length) {
      return res.status(404).json({ error: "No available numbers found" });
    }

    // Purchase the number
    const purchased = await twilioClient.incomingPhoneNumbers.create({
      phoneNumber: available[0].phoneNumber,
      // Point the voice and SMS webhooks to this server
      voiceUrl: `${req.protocol}://${req.get("host")}/twilio/missed-call`,
      smsUrl: `${req.protocol}://${req.get("host")}/twilio/inbound-sms`,
    });

    // Save the number to Supabase against the business
    const { error } = await supabase
      .from("businesses")
      .update({ twilio_number: purchased.phoneNumber })
      .eq("id", business_id);

    if (error) {
      console.error("Supabase update error:", error);
      return res.status(500).json({ error: "Failed to save number to database" });
    }

    console.log(`Provisioned ${purchased.phoneNumber} for business ${business_id}`);
    return res.json({
      success: true,
      phone_number: purchased.phoneNumber,
    });
  } catch (err) {
    console.error("provision error:", err);
    return res.status(500).json({ error: "Failed to provision number" });
  }
});

module.exports = router;
