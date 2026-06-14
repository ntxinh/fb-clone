# Facebook Clone (SvelteKit + PocketBase) — Design

**Date:** 2026-06-14
**Status:** Approved design, pending implementation plan
**Purpose:** Learning project — full-stack social app to learn SvelteKit, PocketBase, data modeling, auth, realtime, and file storage.

## Overview

A Facebook-style social application built on PocketBase (backend) and SvelteKit + Tailwind CSS (frontend). The goal is learning, so the design favors clear, idiomatic patterns over production hardening. This document describes the **complete** target system (all features). The implementation **plan** sequences the build into ordered phases — the whole app cannot be built simultaneously, so the spec is comprehensive while the build is ordered.

Feature set: authentication, user profiles, posts + feed, likes, comments, friends, 1:1 realtime chat, notifications, and groups.

## Stack

- **Backend:** PocketBase (single Go binary). Provides collections, auth, file storage, realtime, and server-side API access rules — no custom API layer required. Run locally with `./pocketbase serve`.
- **Frontend:** SvelteKit (Vite), Tailwind CSS.
- **SDK:** PocketBase JavaScript SDK (`pocketbase`), used directly from the client.
- **Auth:** PocketBase `authStore` (token persisted client-side). Route guards in SvelteKit `+layout.ts` / hooks.
- **Realtime:** PocketBase SDK `.subscribe()` for feed, comments, likes, chat, and notifications.
- **Schema-as-code:** Collections and access rules defined via PocketBase **migrations** (JS files in `pb_migrations/`) so the schema is reproducible and version-controlled.

### Repository Layout

```
/pocketbase/
  pocketbase            # PB binary (gitignored)
  pb_migrations/        # schema + access rules as code
  pb_hooks/             # (later) server-side JS hooks
/src/
  lib/
    pocketbase.js       # SDK client singleton
    components/         # reusable UI components
    stores/            # auth store, etc.
  routes/              # SvelteKit pages
/scripts/
  seed.js              # seed users/posts for dev + E2E
/tests/                # vitest + playwright
/docs/superpowers/specs/
```

**Why this shape:** PocketBase removes backend boilerplate, so learning focus stays on data modeling, auth flow, realtime, file handling, and SvelteKit. One binary, one frontend, no separate API server to write.

## Data Model (PocketBase Collections)

### `users` (auth collection)
- `username` (text, unique)
- `name` (text)
- `avatar` (file, single, optional)
- `cover` (file, single, optional)
- `bio` (text, optional)
- `email` (auth field, built-in)

### `posts`
- `author` (relation → users, required)
- `content` (text)
- `image` (file, single, optional)
- `group` (relation → groups, optional — null means a normal profile/feed post)
- created / updated (auto)

### `comments`
- `post` (relation → posts, required)
- `author` (relation → users, required)
- `content` (text, required)

### `likes`
- `post` (relation → posts, required)
- `user` (relation → users, required)
- Unique index on `(post, user)` — one like per user per post.

### `friendships`
- `requester` (relation → users, required)
- `recipient` (relation → users, required)
- `status` (select: `pending` | `accepted`)
- Unique index on `(requester, recipient)`. A friendship is one `accepted` row; queries check both directions.

### `conversations`
- `participants` (relation → users, multi, exactly 2 for 1:1 chat)

### `messages`
- `conversation` (relation → conversations, required)
- `sender` (relation → users, required)
- `content` (text, required)
- `read` (bool, default false)

### `notifications`
- `user` (relation → users, required — the recipient)
- `actor` (relation → users, required — who triggered it)
- `type` (select: `like` | `comment` | `friend_request` | `friend_accept` | `message`)
- `post` (relation → posts, optional)
- `read` (bool, default false)

### `groups`
- `name` (text, required)
- `description` (text, optional)
- `cover` (file, single, optional)
- `owner` (relation → users, required)

### `group_members`
- `group` (relation → groups, required)
- `user` (relation → users, required)
- `role` (select: `admin` | `member`)
- Unique index on `(group, user)`.

### Modeling Notes
- Group posts reuse the `posts` collection via the optional `group` relation, unifying feed-rendering logic.
- Notifications are created client-side after the triggering action (MVP). PocketBase v0.22+ supports server-side JS hooks (`pb_hooks/`) which are the more robust path for notification creation; this is documented as a later hardening step.

## Routes & UI Structure

### Public Routes
- `/login` — login form
- `/signup` — registration form

### Guarded Routes (redirect to `/login` if unauthenticated)
- `/` — home feed (posts from self + friends + joined groups, newest first, realtime new-post insert)
- `/profile/[username]` — profile page (cover, avatar, bio, friend button, their posts)
- `/profile/[username]/edit` — edit own profile (guard: owner only)
- `/friends` — friend list + pending requests (accept/reject)
- `/messages` — conversation list
- `/messages/[conversationId]` — chat thread (realtime)
- `/notifications` — notification list (mark read)
- `/groups` — group list + create
- `/groups/[id]` — group page (members + group feed)
- `/post/[id]` — single post + comments (deep link)

### Layout
- Root `+layout.svelte`: top navigation bar (logo, search, home, friends, messages, notifications badge, profile menu). Hidden on auth pages.
- `+layout.ts`: load `authStore`, enforce guard.

### Key Components (`/src/lib/components/`)
- `PostCard` — author, content, image, like button + count, comment count, link to post
- `PostComposer` — create post (text + image upload)
- `CommentList` / `CommentForm`
- `Avatar`, `UserCard`, `FriendButton` (add / pending / accepted states)
- `NavBar`, `NotificationBadge`
- `MessageBubble`, `ChatInput`, `ConversationListItem`

### Data Flow
Each route loads data via the PocketBase SDK in `+page.svelte` (or `+page.ts` load functions). Use `expand` for relations (e.g. `posts` expand `author`; like/comment counts). Realtime subscriptions established in `onMount`, torn down on destroy.

## Realtime

Using PocketBase SDK `.subscribe()`:
- **Feed:** subscribe to `posts`, prepend new posts from friends.
- **Post page:** subscribe to `comments` and `likes` filtered to the post.
- **Chat:** subscribe to `messages` filtered to the conversation for a live thread.
- **Notifications:** subscribe to `notifications` filtered to the current user for a live badge count.

Always unsubscribe on component destroy to avoid memory leaks (documented gotcha).

## File Storage

- PocketBase file fields handle avatar, cover, post image, and group cover.
- Upload via `FormData` in SDK `create` / `update`.
- Display via `pb.files.getURL(record, filename)`.
- Client-side validation: enforce `image/*` type and a size cap (e.g. 5 MB) before upload.

## Auth & Access Rules

Access rules are enforced **server-side** by PocketBase. The client is never trusted.

- `users`: list/view public; update/delete only where `@request.auth.id = id`.
- `posts`: list/view = authenticated; create = authenticated and author = self; update/delete = author only.
- `comments`: create = authenticated; update/delete = author only.
- `likes`: create = authenticated and user = self; delete = owner.
- `friendships`: create = requester is self; update (accept) = recipient only; view = participant only.
- `conversations` / `messages`: view/create only if `@request.auth.id` is a participant.
- `notifications`: view/update only where `user = @request.auth.id`.
- `groups`: view = authenticated; create = authenticated (owner = self); update/delete = owner.
- `group_members`: create = self-join or group admin; delete = self or admin.

**Security note:** Even though notifications are created client-side in the MVP, server-side access rules constrain what each user can write. Server-side JS hooks (`pb_hooks/`) are the more robust mechanism for generating notifications and authorizing cross-user effects; this is a documented later hardening step.

## Error Handling

- Central try/catch wrapper around SDK calls produces toast or inline errors.
- Auth errors redirect to `/login`.
- File upload errors surface inline next to the input.
- Realtime reconnection is handled by the SDK; UI shows a subtle reconnecting state where relevant.

## Testing

Learning-appropriate coverage, not exhaustive:
- **Unit (Vitest):** pure logic — friend-status resolver, notification formatter, feed-filter helpers, file validators.
- **Component (`@testing-library/svelte`):** `PostCard`, `FriendButton` states, `PostComposer`.
- **E2E (Playwright):** signup → login; create post → appears in feed; friend request → accept; send message. Run against a local PocketBase test instance seeded with sample data.
- **Test data:** a seed script creates a PocketBase admin plus sample users/posts for E2E.

The aim is covering the vertical slices that teach the most, not 100% coverage.

## Build Order (drives implementation plan phases)

1. PocketBase setup + migrations (all collections + access rules) + seed script.
2. SvelteKit scaffold + Tailwind + PB client singleton + auth store.
3. Auth: signup / login / logout / route guards.
4. Profiles: view / edit / avatar / cover upload.
5. Posts + feed + likes + comments + realtime.
6. Friends: request / accept / reject / friend-filtered feed.
7. Chat: conversations + messages + realtime.
8. Notifications: create + list + realtime badge.
9. Groups: create / join / group feed.
10. Search + polish + tests passing.

## Out of Scope (future, separate specs)

- Server-side JS hooks for robust notification generation.
- Stories, reactions beyond a single like, comment likes, nested replies.
- Group roles/permissions beyond admin/member.
- Push notifications, email, OAuth providers.
- Production deployment, scaling, CDN for media.

## Note on Existing Repo

`DESIGN.md` at repo root is an unrelated Binance design system left over from another context. It is not part of this project and should be removed or ignored during implementation.
