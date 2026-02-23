# CallmissSMS

Missed-call SMS auto-responder SaaS API. When a business misses a phone call, the caller automatically receives an SMS with a custom message and optional booking link. If the caller replies, the message is forwarded to the business owner's WhatsApp.

## Quick Start

```bash
npm install
cp .env.example .env
# Fill in your credentials (see below)
npm run dev
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `PORT` | Server port (default `3000`) |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_KEY` | Supabase service role key (not the anon key) |
| `TWILIO_ACCOUNT_SID` | Twilio Account SID |
| `TWILIO_AUTH_TOKEN` | Twilio Auth Token |
| `TWILIO_WHATSAPP_FROM` | Your Twilio-approved WhatsApp sender number |

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Returns uptime and timestamp |
| `POST` | `/twilio/missed-call` | Webhook for unanswered calls |
| `POST` | `/twilio/inbound-sms` | Webhook for incoming SMS replies |
| `POST` | `/businesses/provision` | Buy and assign a Twilio number to a business |

## Supabase Setup

Create a `businesses` table with these columns:

| Column | Type | Description |
|--------|------|-------------|
| `id` | `uuid` (PK) | Business ID |
| `twilio_number` | `text` | Provisioned Twilio number, e.g. `+15551234567` |
| `sms_template` | `text` | Custom missed-call SMS body |
| `booking_url` | `text` (nullable) | Optional booking link appended to the SMS |
| `owner_whatsapp` | `text` | Owner's WhatsApp number, e.g. `+447123456789` |

## Setting Up Twilio Webhooks

The webhooks are configured automatically when you provision a number via `POST /businesses/provision`. If you need to set them up manually (or for numbers you already own), follow these steps:

### 1. Expose your local server

Twilio needs a public URL to reach your API. During development, use [ngrok](https://ngrok.com):

```bash
ngrok http 3000
```

This gives you a public URL like `https://abc123.ngrok-free.app`. For production, use your deployed server's URL.

### 2. Configure the Voice webhook (missed calls)

1. Go to the [Twilio Console](https://console.twilio.com) > **Phone Numbers** > **Manage** > **Active Numbers**
2. Click the phone number you want to configure
3. Under **Voice & Fax** > **A CALL COMES IN**, set:
   - **Webhook**: `https://your-domain.com/twilio/missed-call`
   - **HTTP Method**: `POST`
4. Under **Call status changes** (at the bottom of the Voice section), set:
   - **Status callback URL**: `https://your-domain.com/twilio/missed-call`
   - **HTTP Method**: `POST`
   - Check the **completed** status event (this ensures the webhook fires when a call ends unanswered)

> **Important:** The missed-call webhook only acts on calls with status `no-answer`, `busy`, or `canceled`. Answered calls are ignored.

### 3. Configure the Messaging webhook (inbound SMS)

On the same phone number configuration page:

1. Under **Messaging** > **A MESSAGE COMES IN**, set:
   - **Webhook**: `https://your-domain.com/twilio/inbound-sms`
   - **HTTP Method**: `POST`

### 4. Verify it works

Test the full flow:

1. Call the Twilio number and let it ring without answering
2. You should receive an SMS with the business's template message
3. Reply to that SMS
4. The business owner should receive the reply on WhatsApp

### Webhook URL summary

| Twilio Setting | URL |
|----------------|-----|
| Voice webhook | `https://your-domain.com/twilio/missed-call` |
| Voice status callback | `https://your-domain.com/twilio/missed-call` |
| Messaging webhook | `https://your-domain.com/twilio/inbound-sms` |

## WhatsApp Setup

To forward SMS replies to WhatsApp, you need a Twilio-approved WhatsApp sender:

1. Go to [Twilio Console](https://console.twilio.com) > **Messaging** > **Try it out** > **Send a WhatsApp message**
2. For development, join the Twilio Sandbox by sending the provided code from the business owner's WhatsApp
3. For production, register your own WhatsApp Business number through Twilio
4. Set `TWILIO_WHATSAPP_FROM` in your `.env` to the approved sender number
