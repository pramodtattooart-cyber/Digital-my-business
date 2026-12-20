# Google Business Profile Integration — Setup Guide

Follow these exact steps to activate the Google Business Hub in your Supreme Hub production environment.

## 1. Google Cloud Project Hub
1.  Go to the [Google Cloud Console](https://console.cloud.google.com/).
2.  Ensure you are in the project associated with Project ID: `studio-6818823599-7cbda`.

## 2. Neural Node APIs (Enable These)
Search for and **Enable** the following APIs in the Library:
*   `My Business Business Information API` (For identity & data sync)
*   `My Business Account Management API` (For OAuth ownership)
*   `Google Places API (New)` (For business search functionality)
*   `Google Maps JavaScript API` (For map preview)

## 3. OAuth Credentials Node
Your Client ID is already registered:
`989219884190-ikctl409su60p7m3lemk8ns5v1c0lnkf.apps.googleusercontent.com`

**Actions Required:**
1.  Go to **APIs & Services > Credentials**.
2.  Locate this Client ID and click **Edit**.
3.  Add the following **Authorized Redirect URIs**:
    *   `http://localhost:9002/api/google-business/callback` (Local Development)
    *   `https://your-production-domain.com/api/google-business/callback` (Production)
4.  Copy the **Client Secret** and paste it into your `.env` file as `GOOGLE_CLIENT_SECRET`.

## 4. OAuth Consent Screen
1.  Go to **OAuth consent screen**.
2.  Add the following **Scopes**:
    *   `https://www.googleapis.com/auth/business.manage`
    *   `openid`
    *   `https://www.googleapis.com/auth/userinfo.profile`
    *   `https://www.googleapis.com/auth/userinfo.email`
3.  If in "Testing" mode, add your test email as a **Test User**.

## 5. Environment Grid (.env)
Update your vault with these keys:
```bash
GOOGLE_CLIENT_ID="989219884190-ikctl409su60p7m3lemk8ns5v1c0lnkf.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="your_secret_from_console"
GOOGLE_MAPS_API_KEY="your_maps_key_from_console"
GOOGLE_REDIRECT_URI="http://localhost:9002/api/google-business/callback"
```

## 6. Verification Protocol
Google Business APIs require "Organization Verification" for public production use. Initially, only authorized test users can connect. For general release, submit your app for verification in the Google Cloud Console.

[Official API Documentation Hub](https://developers.google.com/my-business)
