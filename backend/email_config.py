"""
Email configuration for Jnanik AI Agent.
Uses Gmail SMTP with App Password.

To enable real email:
1. Go to Google Account → Security → 2-Step Verification → App Passwords
2. Generate an App Password for "Mail"
3. Set GMAIL_USER and GMAIL_APP_PASSWORD below
"""

GMAIL_USER     = "techtide321@gmail.com"   # sender Gmail
GMAIL_APP_PASS = ""                         # paste your 16-char App Password here
MANAGER_EMAIL  = "techtide321@gmail.com"   # recipient

# Set to True once you've added the App Password above
EMAIL_ENABLED  = False
SMS_ENABLED    = False   # Set True if you integrate Twilio/Fast2SMS
