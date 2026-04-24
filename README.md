# RingShare Backend

Node.js + Express backend for RingShare — shared phone line routing via Twilio.

## Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Create your .env file from the template
cp .env.example .env

# 3. Fill in your real values in .env:
#    TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER

# 4. Start the dev server
npm run dev
```

## Deploy to Railway

1. Push this folder to a GitHub repository
2. Go to railway.app → New Project → Deploy from GitHub repo
3. Select your repo
4. Go to your project → Variables tab and add:
   - TWILIO_ACCOUNT_SID
   - TWILIO_AUTH_TOKEN
   - TWILIO_PHONE_NUMBER  (e.g. +14045550192)
   - BASE_URL  (your Railway URL, e.g. https://ringshare-xxx.up.railway.app)
5. Railway auto-deploys on every push

## Connect Twilio to Your Server

After deploying, go to your Twilio Console:

1. Phone Numbers → Manage → Active Numbers → click your number
2. Under "Voice & Fax", set:
   - A CALL COMES IN: Webhook → https://your-railway-url.up.railway.app/twilio/incoming
   - HTTP Method: POST
3. Save

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | / | Health check |
| GET | /members | List all members |
| POST | /members | Add a member { name, phone } |
| PATCH | /members/:id | Update a member |
| DELETE | /members/:id | Remove a member |
| GET | /calls | Call history |
| GET | /calls/stats | Missed / answered counts |
| GET | /voicemails | List voicemails |
| PATCH | /voicemails/:id/read | Mark voicemail as read |
| DELETE | /voicemails/:id | Delete voicemail |
| POST | /twilio/incoming | Twilio webhook — incoming call |
| POST | /twilio/dial-complete | Twilio webhook — dial finished |
| POST | /twilio/member-answered | Twilio webhook — member status |
| POST | /twilio/voicemail-complete | Twilio webhook — recording done |

## Architecture

```
Caller dials Twilio number
        ↓
Twilio POST → /twilio/incoming
        ↓
Server reads members + settings from store
        ↓
Responds with TwiML (simultaneous or ordered dial)
        ↓
Twilio dials all members / next member
        ↓
First to answer → connected
No answer → voicemail recorded
        ↓
/twilio/voicemail-complete saves recording URL
```
