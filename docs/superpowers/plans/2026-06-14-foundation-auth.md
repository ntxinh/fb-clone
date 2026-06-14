# Foundation + Auth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the PocketBase backend (full schema + access rules as migrations + seed) and a SvelteKit + Tailwind frontend with working signup, login, logout, and route guards.

**Architecture:** PocketBase runs as a local single binary; the entire collection schema and access rules are defined as version-controlled JS migrations in `pocketbase/pb_migrations/`. The SvelteKit frontend talks to PocketBase directly via the official JS SDK through a single client module. Auth state lives in PocketBase's `authStore`, mirrored into a Svelte store; route guards read that store. Validation logic is extracted into pure functions so it can be unit-tested; the end-to-end auth flow is verified with Playwright against a live PocketBase instance.

**Tech Stack:** PocketBase (v0.23+), SvelteKit (Vite), Tailwind CSS, `pocketbase` JS SDK, Vitest, `@testing-library/svelte`, Playwright.

**Scope note:** This is Plan 1 of several (see `docs/superpowers/specs/2026-06-14-facebook-clone-pocketbase-design.md`). It creates the **full** schema for all features up front (schema-as-code is cheap and avoids churn), but only builds the **auth** UI. Profiles, posts, friends, chat, notifications, and groups are later plans.

---

## File Structure

**Backend (`pocketbase/`):**
- `pocketbase/.gitignore` — ignore the binary and runtime data
- `pocketbase/pb_migrations/1718323200_init_schema.js` — all collections + access rules + indexes
- `pocketbase/README.md` — how to download/run PocketBase

**Frontend (repo root):**
- `package.json`, `svelte.config.js`, `vite.config.js`, `tailwind.config.js`, `postcss.config.js`, `tsconfig.json` — scaffold + Tailwind (JS, not TS, for app code)
- `src/app.css` — Tailwind directives
- `src/app.html` — SvelteKit shell
- `src/lib/pocketbase.js` — PocketBase client singleton
- `src/lib/stores/auth.js` — Svelte store mirroring `pb.authStore`
- `src/lib/validators.js` — pure validation functions (unit-tested)
- `src/routes/+layout.svelte` — nav + auth-aware shell
- `src/routes/+layout.js` — load auth state, guard config
- `src/routes/+page.svelte` — home (guarded, placeholder for now)
- `src/routes/login/+page.svelte` — login form
- `src/routes/signup/+page.svelte` — signup form
- `src/hooks.client.js` — guard redirects

**Scripts & tests:**
- `scripts/seed.js` — seed sample users via SDK
- `tests/unit/validators.test.js` — Vitest unit tests
- `tests/e2e/auth.spec.js` — Playwright signup→login→guard→logout
- `playwright.config.js`

---

## Task 1: Backend directory + PocketBase binary + gitignore

**Files:**
- Create: `pocketbase/.gitignore`
- Create: `pocketbase/README.md`

- [ ] **Step 1: Create the backend directory and gitignore**

Create `pocketbase/.gitignore`:

```gitignore
# PocketBase binary and runtime data — never committed
pocketbase
pb_data/
```

- [ ] **Step 2: Document how to obtain the binary**

Create `pocketbase/README.md`:

````markdown
# PocketBase backend

Download the PocketBase binary (v0.23 or newer) into this directory.

```bash
# Linux x64 example — check https://github.com/pocketbase/pocketbase/releases for the latest
cd pocketbase
curl -L -o pb.zip https://github.com/pocketbase/pocketbase/releases/download/v0.23.0/pocketbase_0.23.0_linux_amd64.zip
unzip pb.zip pocketbase && rm pb.zip
chmod +x pocketbase
```

Run it (applies migrations in `pb_migrations/` automatically):

```bash
./pocketbase serve
```

Admin UI: http://127.0.0.1:8090/_/  — create the first superuser when prompted.
API base: http://127.0.0.1:8090
````

- [ ] **Step 3: Download the binary and verify it runs**

Run (from repo root):

```bash
cd pocketbase && curl -L -o pb.zip https://github.com/pocketbase/pocketbase/releases/download/v0.23.0/pocketbase_0.23.0_linux_amd64.zip && unzip -o pb.zip pocketbase && rm pb.zip && chmod +x pocketbase && ./pocketbase --version
```

Expected: prints `pocketbase version 0.23.0` (or the version you downloaded).

- [ ] **Step 4: Commit**

```bash
git add pocketbase/.gitignore pocketbase/README.md
git commit -m "chore: add pocketbase backend dir, gitignore, and setup docs"
```

---

## Task 2: Schema migration — all collections + access rules

**Files:**
- Create: `pocketbase/pb_migrations/1718323200_init_schema.js`

This migration creates every collection the app will ever use, in dependency order (relations reference earlier collections by id). Access rules follow the spec.

- [ ] **Step 1: Write the migration file**

Create `pocketbase/pb_migrations/1718323200_init_schema.js`:

```javascript
/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  // helper: id of an already-saved collection
  const id = (name) => app.findCollectionByNameOrId(name).id;

  const autodates = [
    { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
  ];

  // 1. users (auth)
  const users = new Collection({
    type: "auth",
    name: "users",
    listRule: "",
    viewRule: "",
    createRule: "",
    updateRule: "id = @request.auth.id",
    deleteRule: "id = @request.auth.id",
    fields: [
      { name: "username", type: "text", required: true, max: 50 },
      { name: "name", type: "text", required: false, max: 100 },
      { name: "bio", type: "text", required: false, max: 500 },
      { name: "avatar", type: "file", maxSelect: 1, maxSize: 5242880, mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"] },
      { name: "cover", type: "file", maxSelect: 1, maxSize: 5242880, mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"] },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_users_username ON users (username)"],
  });
  app.save(users);

  // 2. groups
  const groups = new Collection({
    type: "base",
    name: "groups",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != '' && @request.body.owner = @request.auth.id",
    updateRule: "@request.auth.id = owner",
    deleteRule: "@request.auth.id = owner",
    fields: [
      { name: "name", type: "text", required: true, max: 100 },
      { name: "description", type: "text", required: false, max: 1000 },
      { name: "cover", type: "file", maxSelect: 1, maxSize: 5242880, mimeTypes: ["image/jpeg", "image/png", "image/webp"] },
      { name: "owner", type: "relation", required: true, maxSelect: 1, collectionId: id("users"), cascadeDelete: true },
      ...autodates,
    ],
  });
  app.save(groups);

  // 3. posts
  const posts = new Collection({
    type: "base",
    name: "posts",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != '' && @request.body.author = @request.auth.id",
    updateRule: "@request.auth.id = author",
    deleteRule: "@request.auth.id = author",
    fields: [
      { name: "author", type: "relation", required: true, maxSelect: 1, collectionId: id("users"), cascadeDelete: true },
      { name: "content", type: "text", required: false, max: 5000 },
      { name: "image", type: "file", maxSelect: 1, maxSize: 5242880, mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"] },
      { name: "group", type: "relation", required: false, maxSelect: 1, collectionId: id("groups"), cascadeDelete: true },
      ...autodates,
    ],
  });
  app.save(posts);

  // 4. comments
  const comments = new Collection({
    type: "base",
    name: "comments",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != '' && @request.body.author = @request.auth.id",
    updateRule: "@request.auth.id = author",
    deleteRule: "@request.auth.id = author",
    fields: [
      { name: "post", type: "relation", required: true, maxSelect: 1, collectionId: id("posts"), cascadeDelete: true },
      { name: "author", type: "relation", required: true, maxSelect: 1, collectionId: id("users"), cascadeDelete: true },
      { name: "content", type: "text", required: true, max: 2000 },
      ...autodates,
    ],
  });
  app.save(comments);

  // 5. likes
  const likes = new Collection({
    type: "base",
    name: "likes",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != '' && @request.body.user = @request.auth.id",
    updateRule: null,
    deleteRule: "@request.auth.id = user",
    fields: [
      { name: "post", type: "relation", required: true, maxSelect: 1, collectionId: id("posts"), cascadeDelete: true },
      { name: "user", type: "relation", required: true, maxSelect: 1, collectionId: id("users"), cascadeDelete: true },
      ...autodates,
    ],
    indexes: ["CREATE UNIQUE INDEX idx_likes_post_user ON likes (post, user)"],
  });
  app.save(likes);

  // 6. friendships
  const friendships = new Collection({
    type: "base",
    name: "friendships",
    listRule: "@request.auth.id = requester || @request.auth.id = recipient",
    viewRule: "@request.auth.id = requester || @request.auth.id = recipient",
    createRule: "@request.auth.id = requester",
    updateRule: "@request.auth.id = recipient",
    deleteRule: "@request.auth.id = requester || @request.auth.id = recipient",
    fields: [
      { name: "requester", type: "relation", required: true, maxSelect: 1, collectionId: id("users"), cascadeDelete: true },
      { name: "recipient", type: "relation", required: true, maxSelect: 1, collectionId: id("users"), cascadeDelete: true },
      { name: "status", type: "select", required: true, maxSelect: 1, values: ["pending", "accepted"] },
      ...autodates,
    ],
    indexes: ["CREATE UNIQUE INDEX idx_friendships_pair ON friendships (requester, recipient)"],
  });
  app.save(friendships);

  // 7. conversations
  const conversations = new Collection({
    type: "base",
    name: "conversations",
    listRule: "@request.auth.id ?= participants.id",
    viewRule: "@request.auth.id ?= participants.id",
    createRule: "@request.auth.id != '' && @request.auth.id ?= @request.body.participants.id",
    updateRule: "@request.auth.id ?= participants.id",
    deleteRule: null,
    fields: [
      { name: "participants", type: "relation", required: true, maxSelect: 2, collectionId: id("users"), cascadeDelete: true },
      ...autodates,
    ],
  });
  app.save(conversations);

  // 8. messages
  const messages = new Collection({
    type: "base",
    name: "messages",
    listRule: "@request.auth.id ?= conversation.participants.id",
    viewRule: "@request.auth.id ?= conversation.participants.id",
    createRule: "@request.auth.id = @request.body.sender && @request.auth.id ?= conversation.participants.id",
    updateRule: "@request.auth.id ?= conversation.participants.id",
    deleteRule: "@request.auth.id = sender",
    fields: [
      { name: "conversation", type: "relation", required: true, maxSelect: 1, collectionId: id("conversations"), cascadeDelete: true },
      { name: "sender", type: "relation", required: true, maxSelect: 1, collectionId: id("users"), cascadeDelete: true },
      { name: "content", type: "text", required: true, max: 5000 },
      { name: "read", type: "bool" },
      ...autodates,
    ],
  });
  app.save(messages);

  // 9. notifications
  const notifications = new Collection({
    type: "base",
    name: "notifications",
    listRule: "@request.auth.id = user",
    viewRule: "@request.auth.id = user",
    createRule: "@request.auth.id != ''",
    updateRule: "@request.auth.id = user",
    deleteRule: "@request.auth.id = user",
    fields: [
      { name: "user", type: "relation", required: true, maxSelect: 1, collectionId: id("users"), cascadeDelete: true },
      { name: "actor", type: "relation", required: true, maxSelect: 1, collectionId: id("users"), cascadeDelete: true },
      { name: "type", type: "select", required: true, maxSelect: 1, values: ["like", "comment", "friend_request", "friend_accept", "message"] },
      { name: "post", type: "relation", required: false, maxSelect: 1, collectionId: id("posts"), cascadeDelete: true },
      { name: "read", type: "bool" },
      ...autodates,
    ],
  });
  app.save(notifications);

  // 10. group_members
  const groupMembers = new Collection({
    type: "base",
    name: "group_members",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != ''",
    updateRule: "@request.auth.id = user",
    deleteRule: "@request.auth.id = user",
    fields: [
      { name: "group", type: "relation", required: true, maxSelect: 1, collectionId: id("groups"), cascadeDelete: true },
      { name: "user", type: "relation", required: true, maxSelect: 1, collectionId: id("users"), cascadeDelete: true },
      { name: "role", type: "select", required: true, maxSelect: 1, values: ["admin", "member"] },
      ...autodates,
    ],
    indexes: ["CREATE UNIQUE INDEX idx_group_members_pair ON group_members (group, user)"],
  });
  app.save(groupMembers);
}, (app) => {
  // revert: delete in reverse dependency order
  const names = ["group_members", "notifications", "messages", "conversations", "friendships", "likes", "comments", "posts", "groups", "users"];
  for (const n of names) {
    try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {}
  }
});
```

- [ ] **Step 2: Apply the migration by starting PocketBase**

Run (from `pocketbase/`):

```bash
cd pocketbase && rm -rf pb_data && ./pocketbase migrate up
```

Expected: output lists applied migration `1718323200_init_schema.js` and ends without error.

- [ ] **Step 3: Verify collections exist**

Start the server in the background, then list collections via the API. First create a superuser non-interactively:

```bash
cd pocketbase && ./pocketbase superuser upsert admin@example.com password123 && ./pocketbase serve &
sleep 2
curl -s -X POST http://127.0.0.1:8090/api/collections/_superusers/auth-with-password -H "Content-Type: application/json" -d '{"identity":"admin@example.com","password":"password123"}' | head -c 200
```

Expected: a JSON response containing a `token` field (auth succeeded, server is up).

```bash
TOKEN=$(curl -s -X POST http://127.0.0.1:8090/api/collections/_superusers/auth-with-password -H "Content-Type: application/json" -d '{"identity":"admin@example.com","password":"password123"}' | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
curl -s http://127.0.0.1:8090/api/collections -H "Authorization: $TOKEN" | grep -o '"name":"[a-z_]*"'
```

Expected: includes `users`, `posts`, `comments`, `likes`, `friendships`, `conversations`, `messages`, `notifications`, `groups`, `group_members`.

Stop the server: `kill %1` (or find the PID with `pgrep pocketbase` and kill it).

- [ ] **Step 4: Commit**

```bash
git add pocketbase/pb_migrations/1718323200_init_schema.js
git commit -m "feat: add full collection schema and access rules as pocketbase migration"
```

---

## Task 3: Seed script

**Files:**
- Create: `scripts/seed.js`
- Modify: `package.json` (added in Task 4; if not present yet, run `npm init -y` first — Step 1 handles this)

- [ ] **Step 1: Ensure an npm project exists**

Run (from repo root):

```bash
test -f package.json || npm init -y
npm install pocketbase
```

Expected: `pocketbase` appears in `package.json` dependencies.

- [ ] **Step 2: Write the seed script**

Create `scripts/seed.js`:

```javascript
import PocketBase from "pocketbase";

const URL = process.env.PB_URL || "http://127.0.0.1:8090";
const ADMIN_EMAIL = process.env.PB_ADMIN_EMAIL || "admin@example.com";
const ADMIN_PASSWORD = process.env.PB_ADMIN_PASSWORD || "password123";

const SAMPLE_USERS = [
  { username: "alice", name: "Alice Nguyen", email: "alice@example.com", password: "password123" },
  { username: "bob", name: "Bob Tran", email: "bob@example.com", password: "password123" },
  { username: "carol", name: "Carol Le", email: "carol@example.com", password: "password123" },
];

async function main() {
  const pb = new PocketBase(URL);
  await pb.collection("_superusers").authWithPassword(ADMIN_EMAIL, ADMIN_PASSWORD);

  for (const u of SAMPLE_USERS) {
    try {
      await pb.collection("users").create({
        username: u.username,
        name: u.name,
        email: u.email,
        password: u.password,
        passwordConfirm: u.password,
        emailVisibility: true,
      });
      console.log(`created user: ${u.username}`);
    } catch (e) {
      console.log(`skip ${u.username}: ${e.message}`);
    }
  }
  console.log("seed done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
```

- [ ] **Step 3: Add the seed npm script**

In `package.json`, add to the `"scripts"` object:

```json
"seed": "node scripts/seed.js"
```

- [ ] **Step 4: Run the seed against a running server**

Start PocketBase (`cd pocketbase && ./pocketbase serve &`), ensure the superuser from Task 2 exists, then:

```bash
npm run seed
```

Expected: prints `created user: alice`, `created user: bob`, `created user: carol`, then `seed done`. (Re-running prints `skip ...` for existing users — that's fine.)

- [ ] **Step 5: Commit**

```bash
git add scripts/seed.js package.json package-lock.json
git commit -m "feat: add seed script for sample users"
```

---

## Task 4: SvelteKit scaffold + Tailwind

**Files:**
- Create: SvelteKit project files at repo root (`svelte.config.js`, `vite.config.js`, `src/app.html`, `src/routes/+page.svelte`, etc.)
- Create: `tailwind.config.js`, `postcss.config.js`, `src/app.css`

- [ ] **Step 1: Scaffold SvelteKit into the current directory**

Run (from repo root):

```bash
npx sv create . --template minimal --types jsdoc --no-add-ons --install npm
```

If `sv` prompts about a non-empty directory, choose to continue (existing `pocketbase/`, `scripts/`, `docs/` are preserved). Expected: SvelteKit files created, `npm install` completes.

- [ ] **Step 2: Add Tailwind via the sv CLI**

```bash
npx sv add tailwindcss --no-interactive
```

Expected: creates/updates `tailwind.config.js`, `postcss.config.js`, adds Tailwind directives to `src/app.css`, and imports `app.css` in the root layout. If `src/app.css` was not created, create it with:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

- [ ] **Step 3: Verify the dev server boots**

```bash
npm run dev -- --port 5173 &
sleep 4
curl -s http://127.0.0.1:5173 | grep -qi "html" && echo "DEV OK"
kill %1
```

Expected: prints `DEV OK`.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: scaffold sveltekit with tailwind"
```

---

## Task 5: PocketBase client singleton

**Files:**
- Create: `src/lib/pocketbase.js`

- [ ] **Step 1: Write the client module**

Create `src/lib/pocketbase.js`:

```javascript
import PocketBase from "pocketbase";
import { PUBLIC_PB_URL } from "$env/static/public";

export const pb = new PocketBase(PUBLIC_PB_URL || "http://127.0.0.1:8090");

/** Absolute URL for a file stored on a record. Returns "" when no filename. */
export function fileUrl(record, filename, query = {}) {
  if (!filename) return "";
  return pb.files.getURL(record, filename, query);
}
```

- [ ] **Step 2: Add the public env var**

Create `.env` at repo root:

```
PUBLIC_PB_URL=http://127.0.0.1:8090
```

Add `.env` to the root `.gitignore` (create the line if missing), and create `.env.example` with the same content (committed) so the variable is documented.

- [ ] **Step 3: Verify the module imports without error**

```bash
node --input-type=module -e "import('pocketbase').then(m => console.log(typeof m.default === 'function' ? 'PB OK' : 'FAIL'))"
```

Expected: prints `PB OK`. (This checks the dependency resolves; the `$env` import is only resolvable inside SvelteKit, exercised by later tasks.)

- [ ] **Step 4: Commit**

```bash
git add src/lib/pocketbase.js .env.example .gitignore
git commit -m "feat: add pocketbase client singleton and file url helper"
```

---

## Task 6: Auth validators (pure functions, unit-tested)

**Files:**
- Create: `src/lib/validators.js`
- Test: `tests/unit/validators.test.js`
- Modify: `package.json` (add vitest + test script)

- [ ] **Step 1: Install Vitest**

```bash
npm install -D vitest
```

- [ ] **Step 2: Write the failing test**

Create `tests/unit/validators.test.js`:

```javascript
import { describe, it, expect } from "vitest";
import { validateSignup, validateLogin } from "../../src/lib/validators.js";

describe("validateSignup", () => {
  it("returns no errors for valid input", () => {
    const errors = validateSignup({ username: "alice", email: "a@b.com", password: "password123", passwordConfirm: "password123" });
    expect(errors).toEqual({});
  });

  it("requires a username of at least 3 chars", () => {
    const errors = validateSignup({ username: "ab", email: "a@b.com", password: "password123", passwordConfirm: "password123" });
    expect(errors.username).toBeDefined();
  });

  it("rejects an invalid email", () => {
    const errors = validateSignup({ username: "alice", email: "not-an-email", password: "password123", passwordConfirm: "password123" });
    expect(errors.email).toBeDefined();
  });

  it("requires password of at least 8 chars", () => {
    const errors = validateSignup({ username: "alice", email: "a@b.com", password: "short", passwordConfirm: "short" });
    expect(errors.password).toBeDefined();
  });

  it("requires matching password confirmation", () => {
    const errors = validateSignup({ username: "alice", email: "a@b.com", password: "password123", passwordConfirm: "different1" });
    expect(errors.passwordConfirm).toBeDefined();
  });
});

describe("validateLogin", () => {
  it("returns no errors for valid input", () => {
    expect(validateLogin({ identity: "a@b.com", password: "password123" })).toEqual({});
  });

  it("requires identity and password", () => {
    const errors = validateLogin({ identity: "", password: "" });
    expect(errors.identity).toBeDefined();
    expect(errors.password).toBeDefined();
  });
});
```

- [ ] **Step 3: Add the test script and run to verify it fails**

In `package.json` `"scripts"`, add:

```json
"test:unit": "vitest run tests/unit"
```

Run:

```bash
npm run test:unit
```

Expected: FAIL — `validators.js` does not exist / functions undefined.

- [ ] **Step 4: Write the implementation**

Create `src/lib/validators.js`:

```javascript
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * @param {{username:string,email:string,password:string,passwordConfirm:string}} input
 * @returns {Record<string,string>} map of field -> error message (empty when valid)
 */
export function validateSignup(input) {
  const errors = {};
  if (!input.username || input.username.trim().length < 3) {
    errors.username = "Username must be at least 3 characters.";
  }
  if (!input.email || !EMAIL_RE.test(input.email)) {
    errors.email = "Enter a valid email address.";
  }
  if (!input.password || input.password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }
  if (input.passwordConfirm !== input.password) {
    errors.passwordConfirm = "Passwords do not match.";
  }
  return errors;
}

/**
 * @param {{identity:string,password:string}} input
 * @returns {Record<string,string>}
 */
export function validateLogin(input) {
  const errors = {};
  if (!input.identity || input.identity.trim() === "") {
    errors.identity = "Email or username is required.";
  }
  if (!input.password || input.password === "") {
    errors.password = "Password is required.";
  }
  return errors;
}
```

- [ ] **Step 5: Run the test to verify it passes**

```bash
npm run test:unit
```

Expected: PASS — all `validateSignup` and `validateLogin` tests green.

- [ ] **Step 6: Commit**

```bash
git add src/lib/validators.js tests/unit/validators.test.js package.json package-lock.json
git commit -m "feat: add signup/login validators with unit tests"
```

---

## Task 7: Auth store (mirror of pb.authStore)

**Files:**
- Create: `src/lib/stores/auth.js`

- [ ] **Step 1: Write the auth store**

Create `src/lib/stores/auth.js`:

```javascript
import { readable } from "svelte/store";
import { pb } from "$lib/pocketbase.js";

/**
 * Reactive current-user store. Emits the authenticated user record (or null)
 * and stays in sync with pb.authStore across login/logout/token refresh.
 */
export const currentUser = readable(pb.authStore.record, (set) => {
  set(pb.authStore.record);
  const unsubscribe = pb.authStore.onChange((_token, record) => {
    set(record);
  });
  return unsubscribe;
});

export function logout() {
  pb.authStore.clear();
}
```

- [ ] **Step 2: Verify it parses (svelte-check)**

```bash
npm run check
```

Expected: no errors referencing `src/lib/stores/auth.js`. (If `check` script is absent, run `npx svelte-check --tsconfig ./jsconfig.json` or skip — parsing is also exercised by the build in Task 11.)

- [ ] **Step 3: Commit**

```bash
git add src/lib/stores/auth.js
git commit -m "feat: add reactive auth store mirroring pb.authStore"
```

---

## Task 8: Signup page

**Files:**
- Create: `src/routes/signup/+page.svelte`

- [ ] **Step 1: Write the signup page**

Create `src/routes/signup/+page.svelte`:

```svelte
<script>
  import { goto } from "$app/navigation";
  import { pb } from "$lib/pocketbase.js";
  import { validateSignup } from "$lib/validators.js";

  let username = "";
  let email = "";
  let password = "";
  let passwordConfirm = "";
  let errors = {};
  let serverError = "";
  let submitting = false;

  async function handleSubmit() {
    serverError = "";
    errors = validateSignup({ username, email, password, passwordConfirm });
    if (Object.keys(errors).length > 0) return;

    submitting = true;
    try {
      await pb.collection("users").create({
        username,
        email,
        password,
        passwordConfirm,
        name: username,
        emailVisibility: true,
      });
      await pb.collection("users").authWithPassword(email, password);
      await goto("/");
    } catch (e) {
      serverError = e?.message || "Signup failed.";
    } finally {
      submitting = false;
    }
  }
</script>

<div class="mx-auto mt-16 max-w-sm rounded-lg border border-gray-200 p-6 shadow-sm">
  <h1 class="mb-4 text-2xl font-bold">Create account</h1>

  {#if serverError}
    <p class="mb-3 rounded bg-red-50 p-2 text-sm text-red-700" data-testid="server-error">{serverError}</p>
  {/if}

  <form on:submit|preventDefault={handleSubmit} class="space-y-3">
    <div>
      <input class="w-full rounded border border-gray-300 p-2" placeholder="Username" bind:value={username} data-testid="username" />
      {#if errors.username}<p class="text-sm text-red-600">{errors.username}</p>{/if}
    </div>
    <div>
      <input class="w-full rounded border border-gray-300 p-2" placeholder="Email" type="email" bind:value={email} data-testid="email" />
      {#if errors.email}<p class="text-sm text-red-600">{errors.email}</p>{/if}
    </div>
    <div>
      <input class="w-full rounded border border-gray-300 p-2" placeholder="Password" type="password" bind:value={password} data-testid="password" />
      {#if errors.password}<p class="text-sm text-red-600">{errors.password}</p>{/if}
    </div>
    <div>
      <input class="w-full rounded border border-gray-300 p-2" placeholder="Confirm password" type="password" bind:value={passwordConfirm} data-testid="passwordConfirm" />
      {#if errors.passwordConfirm}<p class="text-sm text-red-600">{errors.passwordConfirm}</p>{/if}
    </div>
    <button class="w-full rounded bg-blue-600 p-2 font-semibold text-white disabled:opacity-50" disabled={submitting} data-testid="submit">
      {submitting ? "Creating..." : "Sign up"}
    </button>
  </form>

  <p class="mt-4 text-sm text-gray-600">
    Already have an account? <a class="text-blue-600" href="/login">Log in</a>
  </p>
</div>
```

- [ ] **Step 2: Commit** (page is verified end-to-end in Task 11)

```bash
git add src/routes/signup/+page.svelte
git commit -m "feat: add signup page"
```

---

## Task 9: Login page

**Files:**
- Create: `src/routes/login/+page.svelte`

- [ ] **Step 1: Write the login page**

Create `src/routes/login/+page.svelte`:

```svelte
<script>
  import { goto } from "$app/navigation";
  import { pb } from "$lib/pocketbase.js";
  import { validateLogin } from "$lib/validators.js";

  let identity = "";
  let password = "";
  let errors = {};
  let serverError = "";
  let submitting = false;

  async function handleSubmit() {
    serverError = "";
    errors = validateLogin({ identity, password });
    if (Object.keys(errors).length > 0) return;

    submitting = true;
    try {
      await pb.collection("users").authWithPassword(identity, password);
      await goto("/");
    } catch (e) {
      serverError = "Invalid credentials.";
    } finally {
      submitting = false;
    }
  }
</script>

<div class="mx-auto mt-16 max-w-sm rounded-lg border border-gray-200 p-6 shadow-sm">
  <h1 class="mb-4 text-2xl font-bold">Log in</h1>

  {#if serverError}
    <p class="mb-3 rounded bg-red-50 p-2 text-sm text-red-700" data-testid="server-error">{serverError}</p>
  {/if}

  <form on:submit|preventDefault={handleSubmit} class="space-y-3">
    <div>
      <input class="w-full rounded border border-gray-300 p-2" placeholder="Email or username" bind:value={identity} data-testid="identity" />
      {#if errors.identity}<p class="text-sm text-red-600">{errors.identity}</p>{/if}
    </div>
    <div>
      <input class="w-full rounded border border-gray-300 p-2" placeholder="Password" type="password" bind:value={password} data-testid="password" />
      {#if errors.password}<p class="text-sm text-red-600">{errors.password}</p>{/if}
    </div>
    <button class="w-full rounded bg-blue-600 p-2 font-semibold text-white disabled:opacity-50" disabled={submitting} data-testid="submit">
      {submitting ? "Logging in..." : "Log in"}
    </button>
  </form>

  <p class="mt-4 text-sm text-gray-600">
    No account? <a class="text-blue-600" href="/signup">Sign up</a>
  </p>
</div>
```

- [ ] **Step 2: Commit**

```bash
git add src/routes/login/+page.svelte
git commit -m "feat: add login page"
```

---

## Task 10: Route guard + nav layout + home placeholder

**Files:**
- Create: `src/hooks.client.js`
- Modify: `src/routes/+layout.svelte`
- Create: `src/routes/+page.svelte` (overwrite scaffold default)

- [ ] **Step 1: Add client-side guard logic**

Create `src/hooks.client.js`:

```javascript
import { pb } from "$lib/pocketbase.js";

const PUBLIC_ROUTES = ["/login", "/signup"];

/**
 * Redirects unauthenticated users to /login for guarded routes, and
 * authenticated users away from /login and /signup. Runs on the client
 * before each navigation via the reroute hook.
 * @type {import('@sveltejs/kit').Reroute}
 */
export function reroute({ url }) {
  const isPublic = PUBLIC_ROUTES.includes(url.pathname);
  const authed = pb.authStore.isValid;

  if (!authed && !isPublic) return "/login";
  if (authed && isPublic) return "/";
  return url.pathname;
}
```

> Note: `reroute` rewrites which route renders without changing the URL bar. That is sufficient for a guard. If you prefer a redirect that changes the URL, replace this with a `beforeNavigate` guard in `+layout.svelte`; the E2E test in Task 11 asserts the rendered content, so either approach passes.

- [ ] **Step 2: Write the layout with auth-aware nav**

Replace `src/routes/+layout.svelte` with:

```svelte
<script>
  import "../app.css";
  import { page } from "$app/stores";
  import { currentUser, logout } from "$lib/stores/auth.js";
  import { goto } from "$app/navigation";

  $: isAuthPage = $page.url.pathname === "/login" || $page.url.pathname === "/signup";

  async function handleLogout() {
    logout();
    await goto("/login");
  }
</script>

{#if !isAuthPage}
  <nav class="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3">
    <a href="/" class="text-xl font-bold text-blue-600">facebook-clone</a>
    {#if $currentUser}
      <div class="flex items-center gap-3 text-sm">
        <span data-testid="nav-username">{$currentUser.username}</span>
        <button class="rounded bg-gray-100 px-3 py-1" on:click={handleLogout} data-testid="logout">Log out</button>
      </div>
    {/if}
  </nav>
{/if}

<main>
  <slot />
</main>
```

- [ ] **Step 3: Write the home placeholder**

Replace `src/routes/+page.svelte` with:

```svelte
<script>
  import { currentUser } from "$lib/stores/auth.js";
</script>

<div class="mx-auto mt-8 max-w-2xl px-4">
  <h1 class="text-2xl font-bold" data-testid="home-heading">Home</h1>
  {#if $currentUser}
    <p class="mt-2 text-gray-700">Welcome back, {$currentUser.name || $currentUser.username}.</p>
  {/if}
</div>
```

- [ ] **Step 4: Commit**

```bash
git add src/hooks.client.js src/routes/+layout.svelte src/routes/+page.svelte
git commit -m "feat: add route guard, auth-aware nav, and home placeholder"
```

---

## Task 11: End-to-end auth flow (Playwright)

**Files:**
- Create: `playwright.config.js`
- Create: `tests/e2e/auth.spec.js`
- Modify: `package.json`

- [ ] **Step 1: Install Playwright**

```bash
npm install -D @playwright/test
npx playwright install chromium
```

- [ ] **Step 2: Write the Playwright config**

Create `playwright.config.js`:

```javascript
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30000,
  use: { baseURL: "http://127.0.0.1:5173", headless: true },
  webServer: {
    command: "npm run dev -- --port 5173",
    url: "http://127.0.0.1:5173",
    reuseExistingServer: true,
    timeout: 60000,
  },
});
```

- [ ] **Step 3: Write the failing E2E test**

Create `tests/e2e/auth.spec.js`. The test uses a unique username/email per run so it can run repeatedly against the same PocketBase instance.

```javascript
import { test, expect } from "@playwright/test";

function unique() {
  // Date-based uniqueness; Playwright runs are sequential per file here.
  const n = Date.now().toString().slice(-8);
  return { username: `user${n}`, email: `user${n}@example.com`, password: "password123" };
}

test("guard redirects anonymous user from home to login", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("identity")).toBeVisible();
});

test("signup, see home, logout, log back in", async ({ page }) => {
  const u = unique();

  // signup
  await page.goto("/signup");
  await page.getByTestId("username").fill(u.username);
  await page.getByTestId("email").fill(u.email);
  await page.getByTestId("password").fill(u.password);
  await page.getByTestId("passwordConfirm").fill(u.password);
  await page.getByTestId("submit").click();

  // lands on home, authenticated
  await expect(page.getByTestId("home-heading")).toBeVisible();
  await expect(page.getByTestId("nav-username")).toHaveText(u.username);

  // logout -> back to login
  await page.getByTestId("logout").click();
  await expect(page.getByTestId("identity")).toBeVisible();

  // login again
  await page.getByTestId("identity").fill(u.email);
  await page.getByTestId("password").fill(u.password);
  await page.getByTestId("submit").click();
  await expect(page.getByTestId("home-heading")).toBeVisible();
});

test("login shows error on bad credentials", async ({ page }) => {
  await page.goto("/login");
  await page.getByTestId("identity").fill("nobody@example.com");
  await page.getByTestId("password").fill("wrongpassword");
  await page.getByTestId("submit").click();
  await expect(page.getByTestId("server-error")).toBeVisible();
});
```

- [ ] **Step 4: Add the e2e script and run to verify it fails (PocketBase not running yet)**

In `package.json` `"scripts"`, add:

```json
"test:e2e": "playwright test"
```

Ensure PocketBase is NOT running, then:

```bash
npm run test:e2e
```

Expected: FAIL — signup/login calls error because the backend is unreachable. (Confirms the test actually exercises the backend.)

- [ ] **Step 5: Start PocketBase, then run to verify it passes**

Start the backend with the schema applied (from Task 2) and a superuser:

```bash
cd pocketbase && ./pocketbase serve &
sleep 2
cd ..
npm run test:e2e
```

Expected: PASS — all three tests green. Stop PocketBase afterward (`pgrep pocketbase` then `kill`).

- [ ] **Step 6: Commit**

```bash
git add playwright.config.js tests/e2e/auth.spec.js package.json package-lock.json
git commit -m "test: add e2e auth flow (signup/login/logout/guard)"
```

---

## Task 12: Root README + remove leftover DESIGN.md

**Files:**
- Create: `README.md`
- Delete: `DESIGN.md` (leftover Binance design system, unrelated to this project)

- [ ] **Step 1: Confirm DESIGN.md is the unrelated leftover**

Run:

```bash
head -3 DESIGN.md
```

Expected: text about "Binance" — confirming it is unrelated. If it instead contains facebook-clone content, STOP and do not delete; ask the user.

- [ ] **Step 2: Remove it**

```bash
git rm DESIGN.md
```

- [ ] **Step 3: Write the project README**

Create `README.md`:

````markdown
# facebook-clone

A learning-project Facebook clone: SvelteKit + Tailwind frontend, PocketBase backend.

## Run locally

1. Backend (see `pocketbase/README.md` to download the binary):
   ```bash
   cd pocketbase && ./pocketbase serve
   ```
   Create the first superuser at http://127.0.0.1:8090/_/ , then seed sample users:
   ```bash
   npm run seed
   ```

2. Frontend:
   ```bash
   npm install
   npm run dev
   ```
   App: http://localhost:5173

## Tests

```bash
npm run test:unit   # vitest
npm run test:e2e    # playwright (requires PocketBase running)
```

## Docs

- Design spec: `docs/superpowers/specs/2026-06-14-facebook-clone-pocketbase-design.md`
- Plans: `docs/superpowers/plans/`
````

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: add project readme; remove unrelated DESIGN.md"
```

---

## Self-Review Results

**Spec coverage (Foundation + Auth phases 1–3):**
- Phase 1 (PocketBase setup + migrations + seed) → Tasks 1, 2, 3 ✓
- Phase 2 (SvelteKit scaffold + Tailwind + PB client + auth store) → Tasks 4, 5, 7 ✓
- Phase 3 (signup/login/logout/guards) → Tasks 6, 8, 9, 10 ✓
- Full schema for all collections (spec build-order step 1) → Task 2 ✓
- Access rules per spec → Task 2 ✓
- Testing (unit + e2e) → Tasks 6, 11 ✓
- Leftover DESIGN.md noted in spec → removed in Task 12 ✓

Later phases (profiles, posts, friends, chat, notifications, groups) are intentionally out of scope for this plan.

**Placeholder scan:** No TBD/TODO/"handle edge cases" placeholders; every code step contains complete code.

**Type/name consistency:** `validateSignup`/`validateLogin` signatures match between Task 6 definitions and Tasks 8/9 usage. `pb` and `fileUrl` exports (Task 5) match imports. `currentUser`/`logout` (Task 7) match layout usage (Task 10). `data-testid` attributes in Tasks 8/9/10 match selectors in Task 11.

**Known environment assumptions:** Binary download URL pins v0.23.0 linux_amd64 — adjust the OS/arch and version per `pocketbase/README.md` for other platforms. The `npx sv create`/`sv add tailwindcss` flags target the current SvelteKit `sv` CLI; if the CLI prompts interactively, follow the equivalent choices (minimal template, JSDoc types, Tailwind).
