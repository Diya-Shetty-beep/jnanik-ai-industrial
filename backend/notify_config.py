"""
Jnanik AI — Notification Configuration
=======================================
Uses FREE services — no paid API needed.

1. NTFY.SH (Push Notifications — completely free, no signup)
   - Install the ntfy app on your phone: https://ntfy.sh
   - Subscribe to your topic (e.g. "jnanik-factory-alerts")
   - Notifications arrive instantly on your phone

2. GMAIL (Email — free with App Password)
   - Go to myaccount.google.com → Security → App Passwords
   - Generate a 16-char password for "Mail"
   - Paste below

3. TELEGRAM BOT (Free, instant)
   - Create a bot via @BotFather on Telegram
   - Get your chat_id by messaging @userinfobot
   - Paste below
"""

# ── NTFY.SH (Recommended — zero setup, works immediately) ─────────────────────
NTFY_ENABLED = True
NTFY_TOPIC   = "jnanik-factory-alerts"   # Change to any unique name
NTFY_URL     = f"https://ntfy.sh/{NTFY_TOPIC}"

# ── Gmail SMTP ─────────────────────────────────────────────────────────────────
GMAIL_ENABLED  = False
GMAIL_USER     = "techtide321@gmail.com"
GMAIL_APP_PASS = ""          # Paste 16-char App Password here
MANAGER_EMAIL  = "techtide321@gmail.com"

# ── Telegram Bot (optional) ────────────────────────────────────────────────────
TELEGRAM_ENABLED  = False
TELEGRAM_BOT_TOKEN = ""      # From @BotFather
TELEGRAM_CHAT_ID   = ""      # From @userinfobot
