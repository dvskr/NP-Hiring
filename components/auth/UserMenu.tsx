"use client"

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { Settings, LogOut, ChevronDown, Shield, Briefcase } from 'lucide-react'
import { PersonAvatar } from '@/components/avatars/PersonAvatar'
import { onOwnProfileChange } from '@/components/avatars/profile-events'

interface UserMenuProps {
  user: {
    email: string
    role: string
    firstName?: string | null
    lastName?: string | null
    avatarUrl?: string | null
    avatarKey?: string | null
  }
  profileCompleteness?: number
  isMobile?: boolean
}

export default function UserMenu({ user, profileCompleteness = 100, isMobile = false }: UserMenuProps) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  // HeaderAuth already loads the profile (shared, deduplicated) and passes
  // avatarUrl in; UserMenu no longer issues its own profile request.
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatarUrl || null)
  const [avatarKey, setAvatarKey] = useState<string | null>(user.avatarKey || null)

  useEffect(() => {
    setAvatarUrl(user.avatarUrl || null)
    setAvatarKey(user.avatarKey || null)
  }, [user.avatarUrl, user.avatarKey])

  useEffect(() => {
    return onOwnProfileChange(async () => {
      try {
        const res = await fetch('/api/auth/profile')
        if (res.ok) {
          const p = await res.json()
          setAvatarUrl(p.avatarUrl || null)
          setAvatarKey(typeof p.avatarKey === 'string' ? p.avatarKey : null)
        }
      } catch {
        // silent refresh failure
      }
    })
  }, [])
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleSignOut = async () => {
    // The sign in library is loaded only when it is needed (a signed-out page never loads it).
    const { createClient } = await import('@/lib/supabase/client')
    const supabase = createClient()
    await supabase.auth.signOut()
    router.refresh()
    router.push('/')
  }

  const displayName = user.firstName
    ? `${user.firstName} ${user.lastName || ''}`.trim()
    : user.email

  const initials = user.firstName
    ? `${user.firstName[0]}${user.lastName?.[0] || ''}`
    : user.email[0].toUpperCase()

  // Berry Editorial (the owner's pick, 2026-12-07): the account menu is a
  // white paper card with a full hairline, plum text and a blush hover, the
  // same material as the header bar it opens from. Hover and focus live in
  // the stylesheet at the end, never in mouse handlers.
  const menuItemStyle: React.CSSProperties = {
    display: 'flex', alignItems: 'center', gap: '12px',
    padding: '10px 16px', fontSize: '14px', fontWeight: 600,
    color: '#3A1626', textDecoration: 'none',
    transition: 'background 0.15s', cursor: 'pointer',
    background: 'none', border: 'none', width: '100%', textAlign: 'left',
  }

  return (
    <div className={`relative ${isMobile ? 'flex justify-center w-full' : ''}`} ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex', alignItems: 'center', gap: '8px',
          minHeight: '46px', padding: '0 12px 0 7px', borderRadius: '999px',
          background: 'none', border: 'none', cursor: 'pointer',
          transition: 'background 0.15s',
          position: 'relative',
        }}
        className="um-trigger"
      >
        <PersonAvatar seed={user.email} avatarKey={avatarKey} avatarUrl={avatarUrl} size="nav" />
        <span className="hidden md:block" style={{
          fontSize: '15px', fontWeight: 600,
          color: '#3A1626',
          maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {displayName}
        </span>
        <ChevronDown style={{
          width: '16px', height: '16px',
          color: '#6B4655',
          transition: 'transform 0.2s',
          transform: isOpen ? 'rotate(180deg)' : 'rotate(0)',
        }} />
        {/* Orange dot for incomplete profile */}
        {user.role !== 'employer' && user.role !== 'admin' && profileCompleteness < 100 && (
          <div style={{
            position: 'absolute', top: '4px', right: '4px',
            width: '10px', height: '10px', borderRadius: '50%',
            background: '#F97316',
            border: '2px solid #FFFFFF',
          }} />
        )}
      </button>

      {isOpen && (
        <>
          {/* Backdrop overlay - mobile only */}
          {isMobile && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: 'rgba(58, 22, 38, 0.35)',
                zIndex: 999,
              }}
              onClick={() => setIsOpen(false)}
            />
          )}
          <div style={isMobile ? {
            position: 'fixed',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            // Cap at 280px on phones >= 320px wide; shrink with viewport on narrower devices.
            width: '280px',
            maxWidth: 'calc(100vw - 32px)',
            // The header bar's material: white paper, the full hairline and
            // a soft plum shadow.
            backgroundColor: '#FFFFFF',
            border: '1px solid #EADBD3',
            borderRadius: '24px',
            boxShadow: '0 18px 38px rgba(58,22,38,0.16)',
            overflow: 'hidden',
            zIndex: 1000,
          } : {
            position: 'absolute', right: 0, marginTop: '8px',
            width: '260px',
            // The header bar's material: white paper, the full hairline and
            // a soft plum shadow.
            backgroundColor: '#FFFFFF',
            border: '1px solid #EADBD3',
            borderRadius: '24px',
            boxShadow: '0 18px 38px rgba(58,22,38,0.14)',
            overflow: 'hidden',
            zIndex: 100,
          }}>
            {/* User info header */}
            <div style={{
              padding: '16px',
              borderBottom: '1px solid #EADBD3',
            }}>
              <p style={{ fontSize: '14px', fontWeight: 700, color: '#3A1626', margin: 0 }}>
                {displayName}
              </p>
              <p style={{ fontSize: '12px', color: '#6B4655', margin: '2px 0 0' }}>
                {user.email}
              </p>
              <span style={{
                display: 'inline-block', marginTop: '6px',
                padding: '2px 10px', borderRadius: '999px',
                fontSize: '11px', fontWeight: 700,
                background: '#FBE3EC', color: '#9C134F',
                textTransform: 'capitalize',
              }}>
                {user.role.replace('_', ' ')}
              </span>
            </div>

            {/* Profile completeness indicator */}
            {user.role !== 'employer' && user.role !== 'admin' && profileCompleteness < 100 && (
              <Link
                href="/settings"
                onClick={() => setIsOpen(false)}
                style={{
                  display: 'block', padding: '10px 16px',
                  borderBottom: '1px solid #EADBD3',
                  textDecoration: 'none',
                }}
              >
                <div style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  marginBottom: '6px',
                }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#4E3440' }}>
                    Profile
                  </span>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#3A1626' }}>
                    {profileCompleteness}% complete
                  </span>
                </div>
                <div style={{
                  width: '100%', height: '4px', borderRadius: '2px',
                  background: '#F3E9E4',
                  overflow: 'hidden',
                }}>
                  <div style={{
                    width: `${profileCompleteness}%`, height: '100%', borderRadius: '2px',
                    background: profileCompleteness <= 30 ? '#EF4444' : profileCompleteness <= 60 ? '#F59E0B' : '#22C55E',
                    transition: 'width 0.4s ease',
                  }} />
                </div>
              </Link>
            )}

            {/* Menu items */}
            <div style={{ padding: '4px 0' }}>
              {user.role === 'admin' && (
                <Link
                  href="/admin/jobs"
                  onClick={() => setIsOpen(false)}
                  className="um-menu-item"
                  style={menuItemStyle}
                >
                  <Shield style={{ width: '16px', height: '16px' }} />
                  Admin Panel
                </Link>
              )}

              {user.role === 'employer' && (
                <Link
                  href="/jobs"
                  onClick={() => setIsOpen(false)}
                  className="um-menu-item"
                  style={menuItemStyle}
                >
                  <Briefcase style={{ width: '16px', height: '16px' }} />
                  View job board
                </Link>
              )}

              <Link
                href={user.role === 'employer' ? '/employer/settings' : '/settings'}
                onClick={() => setIsOpen(false)}
                className="um-menu-item"
                style={menuItemStyle}
              >
                <Settings style={{ width: '16px', height: '16px' }} />
                {user.role === 'employer' ? 'Settings' : 'Complete Profile'}
              </Link>
            </div>

            {/* Sign out */}
            <div style={{ borderTop: '1px solid #EADBD3', padding: '4px 0' }}>
              <button
                onClick={handleSignOut}
                className="um-menu-item"
                style={{ ...menuItemStyle, color: '#B42318' }}
              >
                <LogOut style={{ width: '16px', height: '16px' }} />
                Sign out
              </button>
            </div>
          </div>
        </>
      )}

      <style>{`
        .um-trigger:hover { background: #FBE3EC !important; }
        .um-menu-item:hover { background: #FBE3EC !important; }
        .um-trigger:focus-visible,
        .um-menu-item:focus-visible {
          outline: 3px solid #B8185F;
          outline-offset: -3px;
          box-shadow: none;
        }
        .um-trigger:focus-visible { outline-offset: 2px; }
      `}</style>
    </div>
  )
}
