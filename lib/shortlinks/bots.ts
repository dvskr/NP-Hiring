import { classifyUserAgent } from '@/lib/bot-detection'
import type { BotIdentification } from './types'

/**
 * Bot / link-preview detection for short-link redirect requests.
 *
 * Link previews (Facebook, LinkedIn, Slack and the rest fetch a shared URL to
 * build its card, often within milliseconds of the post) and search and AI
 * crawlers are logged with `is_bot=true` and a `bot_name` label, so a share
 * never registers as a phantom click and crawl pressure on /r/ stays visible
 * despite the noindex header on the redirect.
 *
 * The rules live in lib/bot-detection.ts, the one classifier every counter
 * reads. Returning a labelled match (not just a boolean) means the persisted
 * `bot_name` column is grep-able for "which networks dominate preview
 * traffic?" without re-parsing UA strings at query time.
 */

const NO_MATCH: BotIdentification = Object.freeze({ isBot: false, botName: null })

/**
 * Classify a UA string. An empty or missing UA is treated as a bot
 * (`unknown-or-missing`) because real browsers always send a non-empty UA,
 * and the conservative choice is to keep these out of real-click totals.
 */
export function identifyBot(userAgent: string | null | undefined): BotIdentification {
  const { isBot, botName } = classifyUserAgent(userAgent)
  return isBot ? Object.freeze({ isBot: true, botName }) : NO_MATCH
}
