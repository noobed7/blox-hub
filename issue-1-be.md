# 🚀 Feature: Implement Backend Infrastructure for Multi-Tenant Blog Engine (Node.js / Next.js on Vercel)

This ticket covers the first backend implementation for our multi-tenant blog engine. The backend must be simple to extend later (e.g. tutor space: documents, videos, etc.) and cheap to run for a small home project.

---

## 🎯 Goal (What "Done" Looks Like)

We should be able to:
1. Log in to the admin area using Google SSO
2. Identify which tenant (client) the admin belongs to
3. Perform CRUD operations on blog content scoped to that tenant
4. Store images/files in an S3-like object storage
5. Deploy to Vercel and have the full flow working end-to-end

---

## ✅ Tech Decisions (Locked)

### 🔧 Backend / Runtime
- Node.js with Next.js (API Routes / Route Handlers)
- Hosted and deployed on Vercel

### 🧠 Database & Storage (Dirt-Cheap, Takeoff-Friendly)

We need a solution that works well with Node.js + React and is extremely cost-effective for a small project.

#### Recommended Option A (Simplest & Cheapest Overall)
- **Supabase**
  - Database: PostgreSQL
  - Storage: Supabase Storage (S3-like)
  - Auth: Google OAuth via NextAuth/Auth.js
  - Very low setup effort, generous free tier

#### Recommended Option B (More DIY, Still Cheap)
- **Neon** (PostgreSQL)
- **Cloudflare R2** (S3-compatible object storage)
- Google OAuth via NextAuth/Auth.js

#### NoSQL Alternative (Only If Chosen Explicitly)
- **MongoDB Atlas (Free/Cheap tier)**
- **Cloudflare R2** for storage
- Prefer a **non-normalized document structure**
- Every document must include `client_guid`

---

## 🧩 Project Structure

Current layout:
- `admin/` – Admin frontend
- `public_fe/` – Public-facing blog frontend
- `backend/` – This backend

### Backend Structure (Next.js Standard)

Inside `backend/`:
- `src/app/api/` (or `src/pages/api/`)
- `src/lib/` – DB client, auth helpers, tenant resolver
- `src/modules/` – Feature folders (posts, media, tenants)
- `src/types/` – Shared types
- `src/config/` – Environment variables & config

Guidelines:
- Single project
- No unnecessary interfaces or abstractions
- Simple functions and modules over heavy patterns

---

## 🔐 Authentication (Google SSO)

### Requirements
- Use Google OAuth via NextAuth/Auth.js
- After login:
  - Read email from session
  - Look up email in tenant metadata
  - If not found → reject access (403)

### Tenant Metadata (Minimum Fields)
- `client_guid` (unique tenant identifier)
- `admin_email` (Gmail preferred)
- `created_at`
- Optional: `trial_end`, `status`

---

## 🗄️ Data Model & Tenant Isolation

### PostgreSQL (Supabase / Neon)

#### `tenant_metadata`
- `client_guid` (PK)
- `admin_email` (unique)
- `created_at`
- `trial_end` (nullable)
- `status` (active / disabled)

#### `posts`
- `id` (PK)
- `client_guid` (indexed)
- `slug` (unique per tenant)
- `title`
- `content` (string / markdown / JSON – match FE)
- `status` (draft / published)
- timestamps

#### `media`
- `id`
- `client_guid`
- `object_key` (path in storage)
- `url`
- metadata (mime type, size, etc.)

**Rule:** Every query MUST filter by `client_guid`.

### MongoDB (If Used)
- `tenants` collection (client_guid, admin_emails[], plan/trial info)
- `posts` collection (each document includes `client_guid`)
- Embedding content is encouraged

**Rule:** Every query MUST include `client_guid`.

---

## 🔌 API Endpoints (Must Match Existing Frontend)

⚠️ Important: The backend must comply with the already implemented frontend in `admin/` and `public_fe/`.

- First step: inspect frontend API calls and list required endpoints
- If anything is unclear → ask immediately

Minimum expected endpoints (exact shape depends on FE):
- `GET /api/me`
- `GET /api/posts`
- `POST /api/posts`
- `GET /api/posts/:id` or `/:slug`
- `PATCH /api/posts/:id`
- `DELETE /api/posts/:id`
- `POST /api/media/upload`
- `GET /api/public/:tenant/:slug`

---

## 🧱 Storage (S3-like)

Used for:
- Blog images
- Future documents/videos

Implementation:
- Supabase Storage or Cloudflare R2 / S3-compatible storage
- Object keys should include `client_guid/`

### Upload Flow (Recommended)
1. Backend issues a signed upload URL
2. Frontend uploads directly to storage
3. Backend stores `object_key` + metadata in DB

---

## 📈 Logging & Monitoring

- Use structured logging (e.g. `pino`)
- Include:
  - `client_guid`
  - request id
  - endpoint name
  - error details

Evaluate:
- Vercel logs (default)
- Datadog (free tier first)
- Keep costs minimal until traffic exists

---

## 🧪 Tests (Lightweight)

- Unit tests for:
  - Tenant resolution from session email
  - Access rejection when tenant not found
  - One happy-path CRUD flow
- No coverage targets yet

---

## ✅ Acceptance Criteria

- Google SSO works end-to-end
- Access blocked for unknown admin emails
- Tenant isolation enforced everywhere
- Frontend works without API errors

---

## 🌐 Public Site Infrastructure & Domain Resolution

### Problem Statement
The current implementation only supports **admin routes** (authenticated via session). Public visitors have **NO way to access published blogs** because:

1. No domain → tenant mapping
2. Middleware doesn't resolve tenant from domain
3. No public API endpoints

The system must support **TWO types of requests**:

#### Type 1: Admin Requests (Already Implemented ✅)
- **Route:** `/api/pages`, `/api/media`, etc.
- **Auth:** Session-based (NextAuth)
- **Tenant Resolution:** From `session.user.clientGuid`
- **Access:** Requires Google OAuth login

#### Type 2: Public Requests
- **Route:**`/api/pages`, `/api/pages/[slug]`
- **Auth:** None (publicly accessible)
- **Tenant Resolution:** From domain via middleware
- **Access:** Anyone can view published content

---

### Implementation Requirements

#### 1. Domain Mapping Table
Create `tenant_domains` table to map custom domains to tenants:

```sql
CREATE TABLE tenant_domain (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_guid uuid NOT NULL REFERENCES tenant_metadata(client_guid) ON DELETE CASCADE,
  domain varchar(255) UNIQUE NOT NULL,
  is_primary boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
```

**Examples:**
- `healthywithdeni.com` → `client_guid: "aaaa-1111"`
- `fitnesswithivan.com` → `client_guid: "bbbb-2222"`
- `localhost:3000` → `client_guid: "test-tenant"` (for local testing)

---

#### 2. Middleware: Domain → Tenant Resolution

**Critical:** Middleware MUST run on EVERY request and resolve tenant from domain for public routes.

**Flow:**
```
Request: https://healthywithdeni.com/breakfast-recipes
  ↓
Middleware extracts host: "healthywithdeni.com"
  ↓
Query DB: SELECT client_guid FROM tenant_domains WHERE domain = 'healthywithdeni.com'
  ↓
Result: client_guid = "aaaa-1111"
  ↓
Attach to request: req.headers.set("x-client-guid", "aaaa-1111")
  ↓
Continue to route handler
```

**Requirements:**
- ✅ Run on ALL routes (except Next.js internals)
- ✅ Cache domain lookups (in-memory, 24 hrs TTL) to avoid DB hit on every request
- ✅ Skip domain resolution for `/api/*` admin routes (use session auth)
- ✅ Attach `X-Client-Guid` header for public routes
- ✅ Handle unknown domains gracefully (return 404 and redirect to custom 404 page)
- ✅ Add request ID for tracing
- ✅ Log domain resolution (cache hit/miss, errors)

**Performance:**
- First request: Query DB → Cache result
- Subsequent requests: Read from cache (no DB hit)
- Cache invalidation: 24 hrs TTL (auto-refresh)

---

#### 3. Public API Endpoints

##### `GET /api/pages/[slug]`
**Purpose:** Fetch published page by slug for public visitors

**Auth:** None (publicly accessible)

**Tenant Resolution:** From `X-Client-Guid` header (set by middleware)

**Logic:**
1. Read `client_guid` from request headers (set by middleware)
2. If no `client_guid` → Return 404 "Site not found"
3. Query: `SELECT * FROM pages WHERE client_guid = ? AND slug = ? AND status = 'published'`
4. If not found or not published → Return 404 "Page not found"
5. Return page content (JSON)

**Response:**
```json
{
  "id": "uuid",
  "slug": "breakfast-recipes",
  "title": "5 Healthy Breakfast Recipes",
  "description": "...",
  "content": [ /* component array */ ],
  "publishedOn": "2026-02-28T10:00:00Z"
}
```

---

##### `GET /api/pages`
**Purpose:** List all published pages (for navigation menus, sitemaps)

**Auth:** None (publicly accessible)

**Tenant Resolution:** From `X-Client-Guid` header

**Logic:**
1. Read `client_guid` from request headers
2. If no `client_guid` → Return 404 "Site not found"
3. Query: `SELECT * FROM pages WHERE client_guid = ? AND status = 'published'`
4. Return simplified list (id, slug, title, description)

**Response:**
```json
{
  "pages": [
    {
      "id": "uuid",
      "slug": "about-me",
      "title": "About Deni",
      "description": "...",
      "publishedOn": "2026-02-20T10:00:00Z"
    },
    {
      "id": "uuid",
      "slug": "breakfast-recipes",
      "title": "5 Healthy Breakfast Recipes",
      "description": "...",
      "publishedOn": "2026-02-28T10:00:00Z"
    }
  ]
}
```

---

#### 4. Slug Resolution Logic

**Two-Step Process:**

**Step 1: Domain → Tenant ID** (Middleware)
```
Domain: healthywithdeni.com
  ↓
Middleware resolves: client_guid = "aaaa-1111"
  ↓
Attach to request headers
```

**Step 2: Slug + Tenant ID → Page** (Route Handler)
```
Slug: "breakfast-recipes"
Tenant ID: "aaaa-1111" (from middleware)
  ↓
Query: WHERE client_guid = 'aaaa-1111' AND slug = 'breakfast-recipes'
  ↓
Return page content
```

**Key Points:**
- Slug is **NOT globally unique** (two tenants can have same slug)
- Slug is **unique per tenant** (enforced by DB constraint)
- Tenant isolation is **enforced by middleware + DB queries**

---

#### 5. Domain Management API (Admin)

Admins need to add/remove custom domains via the admin panel.

##### `GET /api/domains`
**Auth:** Required (session-based)

**Response:**
```json
[
  {
    "id": "uuid",
    "domain": "healthywithdeni.com",
    "isPrimary": true,
    "createdAt": "2026-02-01T10:00:00Z"
  },
  {
    "id": "uuid",
    "domain": "deni.myblog.com",
    "isPrimary": false,
    "createdAt": "2026-02-15T10:00:00Z"
  }
]
```

##### `POST /api/domains`
**Auth:** Required (session-based)

**Request:**
```json
{
  "domain": "healthywithdeni.com",
  "isPrimary": true
}
```

**Validation:**
- Domain format: `^[a-z0-9.-]+\.[a-z]{2,}$`
- Must be unique across all tenants
- Automatically lowercase

##### `DELETE /api/domains/[id]`
**Auth:** Required (session-based)

**Logic:**
- Delete domain mapping
- Clear domain cache
- Return 204 No Content

---

### Security Requirements

#### Never Trust Client Input for Tenant ID

**❌ DANGEROUS:**
```typescript
// Client could fake this!
const { clientGuid } = await req.json();

// Client could manipulate URL!
const clientGuid = searchParams.get("clientGuid");
```

**✅ SAFE:**
```typescript
// Public routes: From middleware (domain-based)
const clientGuid = req.headers.get("x-client-guid");

// Admin routes: From session (auth-based)
const clientGuid = context.clientGuid; // From apiHandler
```

#### Tenant Isolation Rules
1. **Every DB query MUST filter by `client_guid`**
2. **Never expose other tenants' data**
3. **Validate tenant ownership before mutations**

---

### Testing Requirements

#### Unit Tests(Not required for now)
- [ ] Domain resolution (valid domain)
- [ ] Domain resolution (unknown domain → 404)
- [ ] Domain cache hit/miss
- [ ] Slug + tenant → page lookup
- [ ] Published vs draft filtering

#### Integration Tests(Not required for now)
- [ ] Full public flow: domain → slug → page
- [ ] Multiple tenants with same slug (isolation)
- [ ] Unknown domain returns 404
- [ ] Unpublished page returns 404
- [ ] Domain management (add/remove)

#### Manual Testing
- [ ] Add domain via admin API
- [ ] Update DNS (CNAME to Vercel)
- [ ] Visit custom domain in browser
- [ ] Verify correct page loads
- [ ] Test with multiple tenants
- [ ] Test cache behavior (check logs)

---

### Deployment Requirements

#### Database Migration
```bash
# Generate migration
npm run db:generate

# Apply migration
npm run db:migrate

# Insert test domain for local development
INSERT INTO tenant_domains (client_guid, domain)
VALUES ('test-tenant-guid', 'localhost:3000');
```

#### Vercel Configuration
1. Deploy backend to Vercel
2. Add custom domains in Vercel dashboard:
   - `healthywithdeni.com`
3. Vercel auto-provisions SSL certificates
4. Verify domain resolution works

#### DNS Setup (Per Tenant)
1. Tenant registers domain (e.g., `healthywithdeni.com`)
2. Tenant adds CNAME record:
   ```
   healthywithdeni.com → CNAME → vercel.app
   ```
3. Admin adds domain to DB via `/api/domains`
4. Wait for DNS propagation (5-60 minutes)
5. Site goes live!

---

### Updated Acceptance Criteria

#### Phase 1 (Original - Already Implemented ✅)
- [x] Google SSO works end-to-end
- [x] Access blocked for unknown admin emails
- [x] Tenant isolation enforced everywhere
- [x] Admin can create/edit/delete pages
- [x] Media upload works with R2

#### Phase 2
- [ ] **Middleware resolves domain → tenant on every public request**
- [ ] **Domain lookups are cached (in-memory, 1 min TTL)**
- [ ] **Public API endpoint: `GET /api/pages/[slug]` returns published pages**
- [ ] **Public API endpoint: `GET /api/pages` returns page list**
- [ ] **Unknown domains return 404 "Site not found"**
- [ ] **Unpublished pages return 404 "Page not found"**
- [ ] **Admin can manage domains via `/api/domains`**
- [ ] **Multiple tenants can have same slug (tenant isolation works)**
- [ ] **Full flow works: custom domain → published page**

---

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────┐
│  User visits: https://healthywithdeni.com/my-recipe    │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│  DNS: healthywithdeni.com → CNAME → your-app.vercel.app│
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│  ⚡ MIDDLEWARE (Runs First on Every Request)           │
│                                                         │
│  1. Extract host: "healthywithdeni.com"                │
│  2. Check cache: domain → client_guid                  │
│  3. If cache miss: Query DB                            │
│  4. Attach X-Client-Guid header                        │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│  Route Handler: GET /my-recipe                         │
│                                                         │
│  1. Read X-Client-Guid from headers                    │
│  2. Query: WHERE client_guid = ? AND slug = ?          │
│  3. Return page content                                │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│  Frontend renders page components                      │
└─────────────────────────────────────────────────────────┘
```

---

### Notes

- **Middleware is the gatekeeper** - It MUST run first to resolve tenant
- **Two auth patterns:** Session-based (admin) + Domain-based (public)
- **Caching is critical** - Avoid DB hit on every request
- **Security:** Never trust client input for tenant ID
- **Scalability:** Single Next.js app serves unlimited tenants