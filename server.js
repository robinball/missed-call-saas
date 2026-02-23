require("dotenv").config();
const express = require("express");
const twilioRoutes = require("./routes/twilio");
const businessRoutes = require("./routes/businesses");

const app = express();

// Twilio sends webhooks as URL-encoded form data
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// Health check
app.get("/", (_req, res) => res.json({ status: "ok" }));
app.get("/health", (_req, res) => res.json({
  status: "ok",
  uptime: process.uptime(),
  timestamp: new Date().toISOString(),
}));

// Routes
app.use("/twilio", twilioRoutes);
app.use("/businesses", businessRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
