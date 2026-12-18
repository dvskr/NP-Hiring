"use client"

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import UserMenu from './UserMenu'
import type { User } from '@supabase/supabase-js'
import { hasLikelyAuthCookie } from '@/lib/auth-cookie'
import { setAuthRole } from '@/lib/auth-role-store'
import { calculateCompleteness, ProfileData } from '@/lib/profile-completeness'
import { onOwnProfileChange } from '@/components/avatars/profile-events'
import { loadHeaderProfile, clearHeaderProfile } from './header-profile-store'

interface UserProfile {
  email: string
  role: string
  firstName?: string | null
  lastName?: string | null
  avatarUrl?: string | null
  avatarKey?: string | null
}

interface HeaderAuthProps {
  onNavigate?: () => void;
  onRoleChange?: (role: string | null) => void;
}

/*
 * Signed-out Log in / Sign up pills in the Berry Editorial header (the
 * owner's pick, 2026-12-07; the approved artboard's first section): Log in is
 * a quiet cream pill (#FFF8F2) with the #EADBD3 hairline and plum #3A1626
 * text; Sign up is the berry pill (#B8185F, white Onest 700) with its keycap
 * lower edge (0 3px 0 #7E0F40). Both lift 2px on hover; Sign up turns
 * #9C134F and presses down on click, its edge shrinking to 1px.
 *
 * Every state lives in this stylesheet, never in inline styles or mouse
 * handlers. The old handlers wrote an inline box-shadow, which beats the
 * global :focus-visible ring (so keyboard focus showed nothing), and their
 * primary check compared the inline background colour to an rgb() string
 * written without spaces, a form browsers never produce, so one hover left
 * Sign up pale pink until reload. The focus ring is a 3px berry outline; the
 * focus rule restates each pill's own shadow, so the global ring's shadow
 * never replaces the keycap edge.
 *
 * React 19 hoists the <style> into <head> and keeps one copy however many
 * HeaderAuth instances render (the desktop bar, and the phone menu's account
 * row for a signed-in visitor). The string is static: a plain style element
 * with no interpolation, not styled-jsx.
 *
 * Who is signed in is also told to lib/auth-role-store.ts, for the phone menu
 * and the bottom bar. A browser with no session cookie never downloads the
 * sign in library (lib/supabase/client): it is imported only once a cookie
 * says a session may exist.
 */
const HEADER_AUTH_CSS = `
.header-auth-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 46px;
  box-sizing: border-box;
  border-radius: 999px;
  font-size: 15.5px;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease, color 0.16s ease, transform 0.16s ease;
}
.header-auth-login {
  padding: 0 21px;
  color: #3A1626;
  background-color: #FFF8F2;
  border: 1px solid #EADBD3;
  box-shadow: none;
}
.header-auth-login:hover {
  color: #B8185F;
  background-color: #FFFFFF;
  border-color: #E2CBC1;
  box-shadow: 0 3px 0 #E2CBC1, 0 14px 26px rgba(58,22,38,0.10);
}
.header-auth-signup {
  padding: 0 23px;
  color: #FFFFFF;
  background-color: #B8185F;
  border: 0;
  box-shadow: 0 3px 0 #7E0F40, 0 12px 24px rgba(184,24,95,0.16);
}
.header-auth-signup:hover {
  color: #FFFFFF;
  background-color: #9C134F;
}
.header-auth-pill:hover {
  transform: translateY(-2px);
}
.header-auth-login:active {
  transform: translateY(1px);
  box-shadow: none;
}
.header-auth-signup:active {
  transform: translateY(2px);
  box-shadow: 0 1px 0 #7E0F40;
}
.header-auth-pill:focus-visible {
  outline: 3px solid #B8185F;
  outline-offset: 3px;
}
.header-auth-login:focus-visible {
  box-shadow: none;
}
.header-auth-signup:focus-visible {
  box-shadow: 0 3px 0 #7E0F40, 0 12px 24px rgba(184,24,95,0.16);
}
@media (prefers-reduced-motion: reduce) {
  .header-auth-pill { transition: none; }
  .header-auth-pill:hover,
  .header-auth-login:active,
  .header-auth-signup:active { transform: none; }
}
`

export default function HeaderAuth({ onNavigate, onRoleChange }: HeaderAuthProps) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [profileCompleteness, setProfileCompleteness] = useState(100)
  const [loading, setLoading] = useState(true)

  // Whether this browser may hold a session (lib/auth-cookie.ts), read again
  // on every page, so a sign in shows on the next page without a reload. The
  // server reads no cookie and renders the skeleton below for everyone; the
  // browser starts from the cookie it holds. The re-read is deferred a tick
  // (the repo's set-state-in-effect pattern); an unchanged hint changes
  // nothing.
  const pathname = usePathname()
  const [sessionHint, setSessionHint] = useState<boolean>(() => hasLikelyAuthCookie())
  useEffect(() => {
    const reread = setTimeout(() => setSessionHint(hasLikelyAuthCookie()), 0)
    return () => clearTimeout(reread)
  }, [pathname])

  useEffect(() => {
    // No session cookie: signed out, said one tick after mount, and the sign
    // in library is never downloaded. Most visitors are signed out, so most
    // pages load without it.
    if (!sessionHint) {
      const signedOut = setTimeout(() => {
        setUser(null)
        setProfile(null)
        setLoading(false)
        onRoleChange?.(null)
        setAuthRole(null)
      }, 0)
      return () => clearTimeout(signedOut)
    }

    let active = true
    let unsubscribe: (() => void) | null = null
    // Who the profile below belongs to, for a refresh after an avatar change.
    let signedInUser: User | null = null

    // Every HeaderAuth instance (and UserMenu) shares one in-flight
    // /api/auth/profile request and its cached result via loadHeaderProfile.
    const applyProfile = async (authUser: User, force = false) => {
      const profileData = await loadHeaderProfile(authUser.id, { force })
      if (!active) return
      if (!profileData) {
        // No profile: this control offers Log in and Sign up (below), so the
        // phone menu and the bottom bar treat the visitor as signed out too.
        setAuthRole(null)
        return
      }
      setProfile({
        email: authUser.email ?? '',
        role: profileData.role,
        firstName: profileData.firstName,
        lastName: profileData.lastName,
        avatarUrl: profileData.avatarUrl,
        avatarKey: (profileData as { avatarKey?: string | null }).avatarKey ?? null,
      })
      onRoleChange?.(profileData.role)
      setAuthRole(profileData.role)
      if (profileData.role === 'job_seeker') {
        setProfileCompleteness(calculateCompleteness(profileData as unknown as ProfileData).percentage)
      }
    }

    // The avatar picker announces a saved choice (components/avatars/profile-events.ts).
    // The new avatar is read through the shared store, forced past its cache,
    // so this header, its menu and the next HeaderAuth to mount all show it;
    // UserMenu draws what it is handed and asks for nothing itself. A failed
    // refresh changes nothing: the header keeps the avatar it has, and the
    // signed-in role stays told.
    const stopProfileChanges = onOwnProfileChange(() => {
      const current = signedInUser
      if (!current) return
      void loadHeaderProfile(current.id, { force: true }).then((fresh) => {
        if (fresh) void applyProfile(current)
      })
    })

    void (async () => {
      try {
        // The sign in library, loaded only for a browser that may be signed in.
        const { createClient } = await import('@/lib/supabase/client')
        if (!active) return
        const supabase = createClient()

        const { data: { user } } = await supabase.auth.getUser()
        if (!active) return
        setUser(user)
        signedInUser = user
        if (user) {
          await applyProfile(user)
        } else {
          // A stale cookie: the session is gone.
          setProfile(null)
          onRoleChange?.(null)
          setAuthRole(null)
        }
        if (!active) return

        const { data: { subscription } } = supabase.auth.onAuthStateChange(
          (event, session) => {
            // INITIAL_SESSION and TOKEN_REFRESHED carry no profile change; the
            // getUser call above already loads the profile.
            if (event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') return

            const authUser = session?.user ?? null
            setUser(authUser)
            signedInUser = authUser

            if (authUser) {
              // SIGNED_IN for an already-loaded user resolves from the cache;
              // USER_UPDATED means name/avatar may have changed, so refetch.
              void applyProfile(authUser, event === 'USER_UPDATED')
            } else {
              clearHeaderProfile()
              setProfile(null)
              onRoleChange?.(null)
              setAuthRole(null)
            }
          }
        )
        unsubscribe = () => subscription.unsubscribe()
        if (!active) unsubscribe()
      } catch (err) {
        console.error('Failed to load the signed-in user:', err)
        // Unknown is shown as signed out, the way the Log in and Sign up below show it.
        if (active) setAuthRole(null)
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
      unsubscribe?.()
      stopProfileChanges()
    }
    // onRoleChange is a fresh arrow on every render of the header; the
    // session hint alone decides whether to look the visitor up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionHint])

  if (loading) {
    return (
      <div className="flex items-center gap-3">
        <div className="w-36 h-[46px] motion-safe:animate-pulse rounded-full" style={{
          backgroundColor: '#FBE3EC',
        }} />
      </div>
    )
  }

  if (user && profile) {
    if (profile.role === 'admin') {
      return (
        <div className="flex items-center gap-2">
          <UserMenu user={profile} isMobile={!!onNavigate} />
        </div>
      )
    }
    // Notification-bell button removed (was a duplicate entry point to
    // /messages — both seeker and employer roles already have Messages in
    // the main nav + the BottomNav on mobile). Cleaner header chrome,
    // fewer redundant CTAs, no half-implemented unread-count dot.
    if (profile.role === 'employer') {
      return (
        <div className="flex items-center gap-3">
          <UserMenu user={profile} isMobile={!!onNavigate} />
        </div>
      )
    }
    return (
      <div className="flex items-center gap-3">
        <UserMenu user={profile} profileCompleteness={profileCompleteness} isMobile={!!onNavigate} />
      </div>
    )
  }

  return (
    <div className="flex items-center gap-3">
      <style href="header-auth-pills" precedence="default">
        {HEADER_AUTH_CSS}
      </style>
      <Link href="/login" onClick={onNavigate} className="header-auth-pill header-auth-login">
        Log in
      </Link>
      <Link href="/signup" onClick={onNavigate} className="header-auth-pill header-auth-signup">
        Sign up
      </Link>
    </div>
  )
}
