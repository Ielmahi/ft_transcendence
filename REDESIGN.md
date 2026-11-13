# M3allem UI/UX Redesign — Plan

Status: **in progress**.
- Step 1 (theme, dark/light mode) and step 2 (login + sign-up): done 2026-11-10, waiting for user review.
- Step 3 (remove all decorative photos, landing page): done 2026-11-10. Replaced with `ZelligePattern`, `BookingPreview`, `BookingRequestPreview`; header no longer transparent over the hero.
- Step 4 (per-booking chat redesign): done 2026-11-10. Grouped bubbles, date separators, booking summary, optimistic send + retry, auto-grow composer, quick replies, new-messages button, full-screen on mobile (`?chat=1`), presence dot via `getUser(provider.userId)`. No read receipts (`readAt` is not live).
- Next: the other pages.
Last updated: 2026-11-10

---

## 1. Decisions made

### Theme
- Use the user's theme (section 5 below): lime primary `#aff33e` with black text, slate neutrals, radius `1rem`.
- **Changed by the user:** keep the existing token names (`ink`, `brand-*`, `line`, `muted`, `surface`, `sand`, `ground`, `forest`, `clay-*`, `ok`, `warn`, `danger`, `star`) and map the theme values into them as CSS variables with `.dark` overrides (done in `tokens.css`).
- New tokens: `on-brand` (text on brand fills) and `focus` (focus ring). `ring-brand-500` was replaced by `ring-focus` across the app.
- `highlight` token for lime *text* on light backgrounds: `#5ea500` in light mode (3:1, user approved after trying `#65a30d` and `#aff33e`), `#aff33e` in dark mode. Used by the rotating city in the hero.
- Rules: no comments in `frontend/src`; logical RTL classes only; every text through `t()` in FR/AR/EN; no new dependency without asking; clean console; no git add/commit/push; no CLAUDE.md.
- Inline scripts are blocked by the nginx CSP, so the theme bootstrap is in `frontend/public/theme-init.js`.
- Fix the `@theme inline` block: non-color values must not use the `--color-` prefix.
  - radius → `--radius-*` (sm/md/lg/xl derived from `--radius`)
  - fonts → `--font-sans`, `--font-mono`, `--font-serif`
  - shadows → real `--shadow-*` built from the shadow-offset/blur/color/opacity values
  - letter-spacing → `--tracking-*`
- Accessibility fixes for the theme:
  - Lime is never used as text, link, thin icon or focus ring on light backgrounds (contrast ~1.3:1). Lime = fill with black text only.
  - Light mode links / active text use `#166534` (accent-foreground).
  - Light mode focus ring: darker lime or a ring with offset so it is visible.
  - Dark mode: add a lighter red for error *text* (`#991b1b` stays for destructive fills).

### Dark + light mode
- Both modes, using the `.dark` class.
- Default: follow the system (`prefers-color-scheme`).
- Toggle (sun/moon) in the header + in Settings; choice is remembered.
- Tailwind v4: `@custom-variant dark (&:where(.dark, .dark *));`

### Fonts
- Inter for UI text (replaces Geist).
- IBM Plex Sans Arabic stays for Arabic (`:lang(ar)`), since Inter has no Arabic glyphs.
- JetBrains Mono for numbers: prices, times, stats.
- Update the Google Fonts link in `frontend/index.html`.

### Images
- **Remove ALL photos** from the site (`frontend/public/images/*.webp`: hero, why, pro, faq).
- Visuals come from the product itself and from the theme:
  - **Hero**: no photo. Clean background, large headline, city search, plus a product mockup built from real components (cleaner card with avatar / rating / price, "Accepted ✓" booking badge, chat bubble), with lime accents. Must work in both modes.
  - **Why M3allem**: 3–4 feature cards with icons (verified reviews, clear prices, chat without sharing phone, live status).
  - **Become a cleaner**: no photo; use a UI mockup (e.g. an "earnings this month" / booking requests card).
  - **FAQ**: no image; title on one side, accordion on the other, full width.
- Keep: user avatars (profiles, cards, chat). Small empty-state illustrations/icons are OK.
- Dashboard: no decorative images; use stat cards and clean layout.

---

## 2. Pages: requirements

### Login & Sign up
Source: the 21st.dev `sign-in-page.tsx` prompt (copied word for word in section 6).
Layout to take from it: **split screen**, with a visual panel on one side and the form on the other (max-w-md),
"Welcome back" title + "Don't have an account? Sign up" link, labeled email + password fields
with a show/hide eye toggle, a black/primary full-width submit button, an "or" divider, and a social sign-in button.
Sign up uses the same layout and style.

Adaptations needed (the prompt doesn't fit the project as written):
- **No photo on the left panel.** That conflicts with "remove all photos". Proposal: a branded panel instead
  (slate/dark background, lime accents, logo, tagline, plus a small product mockup or a review card). _Waiting for the user to confirm._
- **Colors:** replace the hardcoded blue/gray/slate gradient with theme tokens; it has to work in dark mode.
- **Router:** the project uses `react-router` v8, so import `useNavigate` from `react-router`. Don't install `react-router-dom`.
- **Icons:** the prompt uses `lucide-react`; the project has its own `Icon.tsx`. _Open question: adopt lucide everywhere?_
- **Remove `'use client'`** (that's Next.js; this is Vite).
- **No shadcn setup:** no `components.json` and no `@/` alias. Either add the alias + shadcn init, or keep relative imports.
- **Keep the existing logic:** `useAuth`, validation, i18n `t()`, error mapping, toasts, `?next=` redirect, `usePageTitle`.
  Restyle `Login.tsx` / `Register.tsx` / `AuthLayout.tsx`; don't replace them with the demo's `console.log` submit.
- **Sign up keeps the role picker** (customer / provider) and the full-name field.
- **GitHub button: remove.** The backend only has Google sign-in, so Google becomes a single full-width button (reuse `GoogleButton.tsx`).
- **"Remember me" + "Forgot password?":** the backend has neither. _Open question: drop them, or build them?_
- **RTL:** replace `left-6`, `right-3`, `pr-12`, `mr-2`, `space-x-2` with logical props (`start-`, `end-`, `pe-`, `me-`, `gap-`); flip the back arrow in Arabic.
- **Responsive:** `h-screen w-screen` + two `flex-1` panels breaks on phones (and `w-screen` causes horizontal scroll).
  Hide the visual panel below `lg`, form full width, `min-h-dvh`.
- **Accessibility:** connect labels to inputs (`htmlFor`/`id`), `aria-label` on icon buttons (back, eye toggle),
  visible focus ring (see theme accessibility notes), use `autocomplete` attributes.

---

## 3. Open questions
- The theme has `sidebar-*` and `chart-*` tokens. Sidebar layout for the logged-in area? Charts on the dashboard?
- Libraries: shadcn/ui? Icon set (current: custom `Icon.tsx`)?
- Any reference sites or screenshots?

---

## 4. Constraints to keep
- FR / AR / EN with full RTL in Arabic: use logical properties (`ms-`/`me-`/`ps-`/`pe-`/`start`/`end`).
- Responsive from phone to desktop.
- `prefers-reduced-motion` support.
- Don't break existing logic (auth, booking, chat, notifications); this is a UI/UX change.

---

## 5. Theme source (as provided by the user)

```css
:root {
  --card: #ffffff;
  --ring: #aff33e;
  --input: #e2e8f0;
  --muted: #f1f5f9;
  --accent: #f0fdf4;
  --border: #e2e8f0;
  --radius: 1rem;
  --chart-1: #aff33e;
  --chart-2: #334155;
  --chart-3: #22c55e;
  --chart-4: #64748b;
  --chart-5: #94a3b8;
  --popover: #ffffff;
  --primary: #aff33e;
  --sidebar: #ffffff;
  --spacing: 0.25rem;
  --font-mono: JetBrains Mono, monospace;
  --font-sans: Inter, system-ui, sans-serif;
  --secondary: #334155;
  --background: #fbfcf8;
  --font-serif: Georgia, serif;
  --foreground: #0f172a;
  --destructive: #ef4444;
  --shadow-blur: 20px;
  --shadow-color: #000000;
  --sidebar-ring: #aff33e;
  --shadow-spread: 0px;
  --letter-spacing: -0.01em;
  --shadow-opacity: 0.05;
  --sidebar-accent: #f8fafc;
  --sidebar-border: #f1f5f9;
  --card-foreground: #0f172a;
  --shadow-offset-x: 0px;
  --shadow-offset-y: 8px;
  --sidebar-primary: #aff33e;
  --muted-foreground: #64748b;
  --accent-foreground: #166534;
  --popover-foreground: #0f172a;
  --primary-foreground: #000000;
  --sidebar-foreground: #0f172a;
  --secondary-foreground: #f8fafc;
  --destructive-foreground: #ffffff;
  --sidebar-accent-foreground: #0f172a;
  --sidebar-primary-foreground: #000000;
}

.dark {
  --card: #0f172a;
  --ring: #aff33e;
  --input: #1e293b;
  --muted: #1e293b;
  --accent: #14532d;
  --border: #1e293b;
  --radius: 1rem;
  --chart-1: #aff33e;
  --chart-2: #3b82f6;
  --chart-3: #22c55e;
  --chart-4: #a855f7;
  --chart-5: #f59e0b;
  --popover: #0f172a;
  --primary: #aff33e;
  --sidebar: #020617;
  --spacing: 0.25rem;
  --font-mono: JetBrains Mono, monospace;
  --font-sans: Inter, system-ui, sans-serif;
  --secondary: #1e293b;
  --background: #020617;
  --font-serif: Georgia, serif;
  --foreground: #f8fafc;
  --destructive: #991b1b;
  --shadow-blur: 25px;
  --shadow-color: #000000;
  --sidebar-ring: #aff33e;
  --shadow-spread: 0px;
  --letter-spacing: -0.01em;
  --shadow-opacity: 0.4;
  --sidebar-accent: #1e293b;
  --sidebar-border: #1e293b;
  --card-foreground: #f8fafc;
  --shadow-offset-x: 0px;
  --shadow-offset-y: 10px;
  --sidebar-primary: #aff33e;
  --muted-foreground: #94a3b8;
  --accent-foreground: #aff33e;
  --popover-foreground: #f8fafc;
  --primary-foreground: #000000;
  --sidebar-foreground: #f8fafc;
  --secondary-foreground: #f8fafc;
  --destructive-foreground: #ffffff;
  --sidebar-accent-foreground: #f8fafc;
  --sidebar-primary-foreground: #000000;
}
```

Note: the provided `@theme inline` block is intentionally not copied as-is (see section 1, "Fix the @theme inline block").

---

## 6. Login & Sign up source prompt (as provided by the user)

````text
You are given a task to integrate an existing React component in the codebase

The codebase should support:
- shadcn project structure  
- Tailwind CSS
- Typescript

If it doesn't, provide instructions on how to setup project via shadcn CLI, install Tailwind or Typescript.

Determine the default path for components and styles. 
If default path for components is not /components/ui, provide instructions on why it's important to create this folder
Copy-paste this component to /components/ui folder:
```tsx
sign-in-page.tsx
'use client'

import { useState } from 'react'
import { Eye, EyeOff, ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export function LoginPage() {
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: false
  })

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    console.log('Login submitted:', formData)
  }

  return (
    <div className="h-screen w-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-800 flex">
      {/* Left Panel - Image Section */}
      <div className="flex-1 relative overflow-hidden">
        {/* Back Button */}
        <div className="absolute top-6 left-6 z-10">
          <button
            onClick={() => navigate('/')}
            className="w-10 h-10 bg-black/20 backdrop-blur-sm rounded-full flex items-center justify-center hover:bg-black/30 transition-all"
          >
            <ArrowLeft className="w-5 h-5 text-white" />
          </button>
        </div>

        <div className="absolute inset-0">
          <img
            src="https://cdn.21st.dev/assets/mirror/0d/0d205a1a31d40e927885b0ec5f603407caa10585b5bc6e8b08240402c7417e86.png"
            alt="Brand Asset"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Right Panel - Form Section */}
      <div className="flex-1 flex items-center justify-center bg-white">
        <div className="w-full max-w-md p-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Welcome Back
            </h1>
            <p className="text-gray-600">
              Don&apos;t have an account?{' '}
              <button
                onClick={() => navigate('/signup')}
                className="text-blue-600 hover:text-blue-700 font-medium"
              >
                Sign up
              </button>
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email Address
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder="Email Address"
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                required
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  placeholder="Password"
                  className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 rounded-full"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5 text-gray-500" />
                  ) : (
                    <Eye className="w-5 h-5 text-gray-500" />
                  )}
                </button>
              </div>
            </div>

            {/* Remember Me + Forgot Password */}
            <div className="flex items-center justify-between">
              <label className="flex items-center space-x-2 text-sm text-gray-600">
                <input
                  type="checkbox"
                  name="rememberMe"
                  checked={formData.rememberMe}
                  onChange={handleInputChange}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded"
                />
                <span>Remember me</span>
              </label>
              <button
                type="button"
                className="text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                Forgot password?
              </button>
            </div>

            {/* Submit */}
            <button
              type="submit"
              className="w-full bg-black text-white py-3 px-4 rounded-xl font-medium hover:bg-gray-800 transition-colors"
            >
              Sign In
            </button>

            {/* Divider */}
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-300"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-gray-500">or</span>
              </div>
            </div>

            {/* Social Buttons */}
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                className="flex items-center justify-center px-4 py-3 border border-gray-300 rounded-xl hover:bg-gray-50"
              >
                {/* Google SVG */}
                <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                <span className="text-sm font-medium text-gray-700">
                  Continue with Google
                </span>
              </button>

              <button
                type="button"
                className="flex items-center justify-center px-4 py-3 border border-gray-300 rounded-xl hover:bg-gray-50"
              >
                {/* GitHub SVG */}
                <svg className="w-5 h-5 mr-2" fill="#24292f" viewBox="0 0 24 24">
                  <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                </svg>
                <span className="text-sm font-medium text-gray-700">
                  Continue with GitHub
                </span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}


demo.tsx
import React from "react";
import { BrowserRouter } from "react-router-dom";
import { LoginPage } from "@/components/ui/sign-in-page";

export default function Demo() {
  return (
    <BrowserRouter>
      <LoginPage />
    </BrowserRouter>
  );
}

```

Install NPM dependencies:
```bash
lucide-react, react-router-dom
```

Implementation Guidelines
 1. Analyze the component structure and identify all required dependencies
 2. Review the component's argumens and state
 3. Identify any required context providers or hooks and install them
 4. Questions to Ask
 - What data/props will be passed to this component?
 - Are there any specific state management requirements?
 - Are there any required assets (images, icons, etc.)?
 - What is the expected responsive behavior?
 - What is the best place to use this component in the app?

Steps to integrate
 0. Copy paste all the code above in the correct directories
 1. Install external dependencies
 2. Fill image assets with Unsplash stock images you know exist
 3. Use lucide-react icons for svgs or logos if component requires them
````
