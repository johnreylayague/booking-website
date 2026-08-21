import type { ComponentType } from 'react';
import {
  LayoutDashboard,
  Calendar,
  CalendarCheck,
  History,
  ListOrdered,
  Settings,
  Shield,
  FileText,
  User,
  Users,
  BookOpen,
  Tag,
  Home,
  LogIn,
  Briefcase,
  CreditCard,
  KeyRound,
  MapPin,
  PlusCircle,
  Clock,
  // Add more lucide icons here as the page table grows.
  // Each key in PAGE_ICONS must match a value the `page.icon` column
  // can hold — see docs/superpowers/plans/page-icon-key-db-column-plan.md
  // and the "Page icons" section of README.md.
} from 'lucide-react';

/**
 * Icon key → lucide-react component. The key is a kebab-case string stored
 * in the `page.icon` column; the value is the React component the
 * admin sidebar imports client-side.
 *
 * This file is the only place where the DB-side string key meets the
 * client-side React component. Adding a new icon = one entry here, no
 * schema change required.
 *
 * `lib/queries/pages.ts` returns the icon key in `PageNavDTO.icon` and
 * `PageDTO.icon`. `app/(protected)/admin/_components/admin-sidebar.tsx`
 * resolves it via `getPageIcon()` and renders the resulting component.
 */
export const PAGE_ICONS = {
  dashboard: LayoutDashboard,
  calendar: Calendar,
  'calendar-check': CalendarCheck,
  history: History,
  'list-ordered': ListOrdered,
  settings: Settings,
  shield: Shield,
  'file-text': FileText,
  user: User,
  users: Users,
  'book-open': BookOpen,
  tag: Tag,
  home: Home,
  'log-in': LogIn,
  briefcase: Briefcase,
  'credit-card': CreditCard,
  'key-round': KeyRound,
  'map-pin': MapPin,
  'plus-circle': PlusCircle,
  clock: Clock,
} as const satisfies Record<string, ComponentType<{ className?: string }>>;

export type PageIconKey = keyof typeof PAGE_ICONS;

const DEFAULT_ICON = LayoutDashboard;

/**
 * Resolve a page's icon key to a lucide-react component.
 *
 * - `null` or unknown key → `LayoutDashboard` (safe fallback).
 * - Known key → the matching component from `PAGE_ICONS`.
 *
 * Pure function; safe to call in any React render.
 */
export function getPageIcon(key: string | null | undefined): ComponentType<{ className?: string }> {
  if (key && key in PAGE_ICONS) {
    return PAGE_ICONS[key as PageIconKey];
  }
  return DEFAULT_ICON;
}