"""
Jnanik AI - Multi-channel Notification Engine
Uses ntfy.sh (free push notifications) + optional Gmail + Telegram
"""
import threading
import time
import httpx


def _send_ntfy(topic: str, title: str, message: str, priority: str = "high", tags: list = None):
    try:
        # Use ASCII-safe encoding to avoid codec errors
        safe_title   = title.encode("ascii", "replace").decode("ascii")
        safe_message = message.encode("ascii", "replace").decode("ascii")
        headers = {
            "Title":    safe_title,
            "Priority": priority,
            "Tags":     ",".join(tags or ["warning", "factory"]),
        }
        resp = httpx.post(
            f"https://ntfy.sh/{topic}",
            content=safe_message.encode("utf-8"),
            headers=headers,
            timeout=8,
        )
        if resp.status_code == 200:
            print(f"[NTFY] Sent: {safe_title}")
            return True
        print(f"[NTFY] Failed: {resp.status_code}")
        return False
    except Exception as e:
        print(f"[NTFY ERROR] {e}")
        return False


def _send_gmail(to: str, subject: str, body: str, gmail_user: str, app_pass: str):
    try:
        import smtplib
        from email.mime.text import MIMEText
        from email.mime.multipart import MIMEMultipart
        msg = MIMEMultipart()
        msg["From"]    = gmail_user
        msg["To"]      = to
        msg["Subject"] = subject
        msg.attach(MIMEText(body, "plain"))
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=8) as server:
            server.login(gmail_user, app_pass)
            server.sendmail(gmail_user, to, msg.as_string())
        print(f"[EMAIL] Sent to {to}")
        return True
    except Exception as e:
        print(f"[EMAIL ERROR] {e}")
        return False


def _send_telegram(bot_token: str, chat_id: str, message: str):
    try:
        url  = f"https://api.telegram.org/bot{bot_token}/sendMessage"
        resp = httpx.post(url, json={"chat_id": chat_id, "text": message}, timeout=5)
        if resp.status_code == 200:
            print(f"[TELEGRAM] Sent to {chat_id}")
            return True
        return False
    except Exception as e:
        print(f"[TELEGRAM ERROR] {e}")
        return False


def notify_alert(machine_id: str, machine_name: str, risk: float,
                 root_cause: str, action: str, technician: dict,
                 priority_level: str = "high") -> dict:
    """
    Fire all enabled notification channels in background threads.
    Returns dict of what was sent.
    """
    try:
        from notify_config import (
            NTFY_ENABLED, NTFY_TOPIC,
            GMAIL_ENABLED, GMAIL_USER, GMAIL_APP_PASS, MANAGER_EMAIL,
            TELEGRAM_ENABLED, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID,
        )
    except ImportError:
        return {"ntfy": False, "email": False, "telegram": False}

    results = {"ntfy": False, "email": False, "telegram": False}

    # ASCII-safe strings
    title = f"ALERT: {machine_name} - {risk:.0f}% Risk"
    short = (
        f"Machine: {machine_name}\n"
        f"Risk: {risk:.0f}%\n"
        f"Issue: {root_cause}\n"
        f"Action: {action}\n"
        f"Assigned: {technician['name']} ({technician['role']})\n"
        f"Phone: {technician['phone']}\n"
        f"Time: {time.strftime('%H:%M:%S')}\n"
        f"-- Jnanik AI Agent"
    )
    full_body = (
        f"JNANIK AI AGENT ALERT\n"
        f"{'='*40}\n"
        f"Machine:    {machine_name} ({machine_id})\n"
        f"Risk Level: {risk:.0f}%\n"
        f"Issue:      {root_cause}\n"
        f"Action:     {action}\n"
        f"Assigned:   {technician['name']} ({technician['role']})\n"
        f"Phone:      {technician['phone']}\n"
        f"Time:       {time.strftime('%Y-%m-%d %H:%M:%S')}\n"
        f"{'='*40}\n"
        f"-- Jnanik AI Agent (Auto-generated)"
    )

    ntfy_priority = "urgent" if risk > 82 else "high"
    ntfy_tags     = ["rotating_light", "factory"] if risk > 82 else ["warning", "factory"]

    def _run():
        if NTFY_ENABLED:
            results["ntfy"] = _send_ntfy(NTFY_TOPIC, title, short, ntfy_priority, ntfy_tags)

        if GMAIL_ENABLED and GMAIL_APP_PASS:
            results["email"] = _send_gmail(
                MANAGER_EMAIL,
                f"[{risk:.0f}% Risk] {machine_name} - Action Required",
                full_body, GMAIL_USER, GMAIL_APP_PASS
            )

        if TELEGRAM_ENABLED and TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID:
            tg_msg = (
                f"ALERT: {machine_name}\n"
                f"Risk: {risk:.0f}%\n"
                f"Issue: {root_cause}\n"
                f"Action: {action}\n"
                f"Assigned: {technician['name']} ({technician['phone']})"
            )
            results["telegram"] = _send_telegram(TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, tg_msg)

    threading.Thread(target=_run, daemon=True).start()
    return results
