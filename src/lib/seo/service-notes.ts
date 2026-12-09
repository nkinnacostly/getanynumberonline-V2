/**
 * How specific services behave at the SMS step, for the services people
 * search for most (Search Console: WhatsApp, Telegram, Google, OpenAI,
 * Tinder, Discord). This is the part of a service page no template can
 * write, and the part a reader would otherwise have to find elsewhere.
 *
 * Only behaviour that is stable and publicly documented or shown in the
 * services' own messages goes here. Nothing about code lengths or limits
 * we haven't seen; a wrong tip costs a customer a number. A service with no
 * entry simply shows no notes section.
 */
export const SERVICE_NOTES: Partial<Record<string, string[]>> = {
  whatsapp: [
    "WhatsApp sends a six digit code and may offer to call you instead. Pick the SMS option: these numbers receive texts, not calls.",
    "Each time you ask WhatsApp to resend, it makes you wait longer before the next try. Ask once, then watch your dashboard.",
    "WhatsApp asks for a new code when you reinstall or switch phones. A single-use number can't receive that later code, so for an account you plan to keep, rent the number long term.",
  ],
  telegram: [
    "Telegram login codes are five digits.",
    "When a number already has a Telegram account logged in somewhere, Telegram sends the code inside that app instead of by SMS, and no text arrives. Cancel for a refund and take another number.",
    "Telegram asks for a code again each time you log in on a new device. For an account you plan to keep, set a two-step verification password in Telegram and rent the number long term.",
  ],
  google: [
    "Google's text reads \"G-123456 is your Google verification code\". The code is the six digits after \"G-\".",
    "If Google says \"This phone number cannot be used for verification\", it has refused that number, not you. Cancel it for a refund and try a number from another country.",
    "Google limits how many accounts one number can verify, so a number that worked once can be refused later.",
  ],
  openai: [
    "OpenAI caps how many accounts one number can verify. If it says the number is already linked to the maximum number of accounts, cancel it for a refund and take another.",
    "OpenAI only accepts numbers from countries where its service is available. If the phone step rejects a country, choose another from the table above.",
  ],
  tinder: [
    "Tinder signs you in with an SMS code rather than a password, and sends a new one on every new device or after you log out.",
    "A single-use number can't receive those later codes, so for a profile you plan to keep, rent the number long term.",
  ],
  discord: [
    "Discord allows a phone number on one account at a time. A number already on another Discord account is refused, so cancel it for a refund and take another.",
  ],
};
