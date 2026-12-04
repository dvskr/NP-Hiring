/**
 * The /for-programs "email us" link prefills a message from a program director.
 * The company speaks and is addressed: the message greets the site's team by
 * the brand name, never a person, because a named contact on a public page
 * reads as one person running the business.
 */
import { describe, expect, it } from 'vitest'
import { readCode } from '../helpers/source'

const prefilledBody = (): string => {
  const page = readCode('app/for-programs/page.tsx')
  return /CONTACT_BODY = encodeURIComponent\(\s*`([^`]*)`/.exec(page)?.[1] ?? ''
}

describe('the /for-programs contact email', () => {
  it('opens by greeting the team by the brand name', () => {
    expect(prefilledBody().startsWith('Hello ${brand.name} team,')).toBe(true)
  })

  it('greets no person by name before the program director signs off', () => {
    const greeting = prefilledBody().split('\\n')[0]
    expect(greeting).toMatch(/^Hello \$\{brand\.name\} team,$/)
  })
})
