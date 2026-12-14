# Credential Rotation Checklist

**Status:** `MANUAL ACTION REQUIRED`  
**Reason:** `backend.zip` (containing `backend/.env` and `backend/firebase-service-account.json`) was historically tracked in Git at commit `eeeb10d`. Removing it from the current index does not invalidate credentials in Git history.

Never commit actual secrets. Rotate each credential below in its provider console and update your deployment environment variables.

| Credential | Provider / Service | Rotation Instructions |
| :--- | :--- | :--- |
| `SECRET_KEY` | Django | Generate a new 50+ char random key (`python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"`) and update `.env` / hosting env. |
| `MONGODB_URI` | MongoDB Atlas | In MongoDB Atlas -> Database Access, edit the database user password (or create a new user and delete the old one), then update `MONGODB_URI`. |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | Google Firebase | In Firebase Console -> Project Settings -> Service Accounts, delete the compromised private key ID and generate a new private key JSON. |
| `OPENROUTER_API_KEY` | OpenRouter | In OpenRouter -> Keys, revoke the exposed key and create a new API key. |
| `GEMINI_API_KEY` | Google AI Studio | In Google AI Studio / Google Cloud Console -> Credentials, delete/revoke the exposed API key and create a new restricted key. |
| `GROQ_API_KEY` | Groq Cloud | In Groq Console -> API Keys, revoke the exposed key and generate a new one. |
| `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Cloudinary | In Cloudinary Console -> Settings -> Security / Access Keys, regenerate the API secret or create a new API key pair and disable the old one. |
| `EMAIL_USER` / `EMAIL_PASS` | SMTP / Gmail | Revoke the exposed App Password in Google Account -> Security -> App Passwords and generate a new one. |
| `SCHOLARSHIP_API_KEY` / `PARSE_BOT_API_KEY` | External Scraper APIs | Rotate/regenerate API keys in the respective provider dashboards. |
| `STRIPE_PUBLISHABLE_KEY` / `STRIPE_SECRET_KEY` | Stripe | In Stripe Dashboard -> Developers -> API Keys, roll the secret key (and webhook signing secret if applicable). |
