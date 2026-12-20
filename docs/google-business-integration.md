
# Google Business Hub — Professional Integration Guide

The Supreme Hub now supports dual-mode Google Business synchronization.

## 🔱 Dual Import Protocols

### 1. Public Discovery (Places API New)
*   **Purpose**: Fast onboarding using public data.
*   **Data**: Name, Address, Rating, Public Photos, Hours.
*   **Requirements**: `GOOGLE_MAPS_API_KEY` enabled with Places API (New).

### 2. Authorized Sync (My Business API)
*   **Purpose**: Full ownership sync for verified managers.
*   **Data**: Services, detailed Attributes, Management Data, Reviews.
*   **Requirements**: OAuth 2.0 Client + `business.manage` scope.

## 🔱 Setup Steps

1.  **Cloud Console**: Go to [Google Cloud Console](https://console.cloud.google.com/).
2.  **Enable APIs**: 
    *   `Google Places API (New)`
    *   `My Business Business Information API`
    *   `My Business Account Management API`
3.  **OAuth Client**: Use ID `989219884190-ikctl409su60p7m3lemk8ns5v1c0lnkf.apps.googleusercontent.com`.
4.  **Redirect URI**: Add `http://localhost:9002/api/google-business/callback`.
5.  **Env Config**: Fill `GOOGLE_CLIENT_SECRET` and `GOOGLE_MAPS_API_KEY` in your vault.

## 🔱 Mapping Logic
*   Google Services -> `users/{uid}/items` (source: google_business_profile)
*   Google Info -> `users/{uid}/businessDetails`
*   Google Media -> Media Gallery (source: google_places)

The website is automatically updated using the existing template logic.
