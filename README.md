# S-Plate — Express.js Boilerplate (Feature-Based)

Production-ready Express.js backend boilerplate with JWT auth, optional RBAC, security middleware, Winston logging, and Docker support — optimized for deployment on a self-hosted VPS.

Uses a **feature-based folder structure** — all files related to one feature live together in one folder. Adding a new feature means adding one new folder, nothing else changes.

---

## Stack

- **Runtime**: Node.js 20 + Express.js 5
- **Database**: MongoDB via Mongoose
- **Auth**: JWT (access + refresh tokens)
- **Validation**: Joi
- **Security**: Helmet, CORS, rate limiting, NoSQL injection (mongo-sanitize), HPP
- **Logging**: Winston (console + file)
- **Container**: Docker (multi-stage build, non-root user)

---

## Folder Structure

```
src/
├── features/                   All feature code lives here
│   └── auth/                   Auth feature — one folder, everything inside
│       ├── auth.model.js       Mongoose schema
│       ├── auth.validation.js  Joi schemas
│       ├── auth.service.js     Business logic (DB queries, token generation)
│       ├── auth.controller.js  Reads req, calls service, sends res
│       └── auth.routes.js      URL → controller mapping + per-route middleware
├── config/
│   ├── db.js                   MongoDB connection
│   └── env.js                  Joi env validation (crashes early if config missing)
├── middleware/                 Shared — used by all features
│   ├── auth.js                 protect() + authorize() (RBAC opt-in)
│   ├── errorHandler.js         Global error handler
│   ├── notFound.js             404 handler
│   └── validate.js             Joi body validation middleware
├── routes/
│   └── index.js                Mounts all feature routes in one place
├── utils/                      Shared helpers
│   ├── AppError.js             Custom operational error class
│   ├── jwt.js                  Token generation + verification
│   ├── logger.js               Winston logger
│   └── response.js             sendSuccess / sendError helpers
├── app.js                      Express app setup, global middleware
└── server.js                   Entry point + graceful shutdown
```

---

## Quick Start (Local Dev)

```bash
# 1. Install dependencies
npm install

# 2. Copy env file and fill in values
cp .env.example .env

# 3. Generate secure JWT secrets
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# Run twice — use one value for JWT_SECRET, another for JWT_REFRESH_SECRET

# 4. Start dev server
npm run dev
```

---

## API Endpoints

| Method | URL | Auth Required |
|--------|-----|---------------|
| POST | `/api/v1/auth/register` | No |
| POST | `/api/v1/auth/login` | No |
| POST | `/api/v1/auth/refresh` | No |
| POST | `/api/v1/auth/logout` | Yes (Bearer token) |
| GET | `/api/v1/auth/me` | Yes (Bearer token) |
| GET | `/api/health` | No |

### Response Shape

All responses follow a consistent structure:

```json
// Success
{ "success": true, "message": "...", "data": {...} }

// Error
{ "success": false, "message": "...", "errors": [...] }
```

### Postman — saving tokens

Add this script to the login/register request under the Tests tab:

```js
pm.collectionVariables.set("accessToken", pm.response.json().data.accessToken)
pm.collectionVariables.set("refreshToken", pm.response.json().data.refreshToken)
```

Then set Authorization header on protected requests to `Bearer {{accessToken}}`.

---

## Authentication Flow

```
Register / Login  →  returns { accessToken, refreshToken, user }
                              ↓
All protected requests  →  Authorization: Bearer <accessToken>
                              ↓
Access token expires  →  POST /api/v1/auth/refresh  { refreshToken }
                              ↓
Returns new token pair
```

---

## Role-Based Access Control (RBAC)

RBAC is built in but opt-in per route. If your project does not need it, simply do not use authorize().

```js
const { protect, authorize } = require("../../middleware/auth");

// Standard auth — no role check
router.get("/profile", protect, getProfile);

// Admin only
router.delete("/users/:id", protect, authorize("admin"), deleteUser);

// Multiple roles allowed
router.patch("/posts/:id", protect, authorize("admin", "editor"), updatePost);
```

To add a new role, update the enum in `src/features/auth/auth.model.js`:

```js
role: {
  type: String,
  enum: ["user", "admin", "editor"],
  default: "user",
}
```

---

## Adding a New Feature

Example: adding a posts feature.

**1. Create the feature folder with all its files:**

```
src/features/posts/
├── posts.model.js
├── posts.validation.js
├── posts.service.js
├── posts.controller.js
└── posts.routes.js
```

**2. Register it in `src/routes/index.js`:**

```js
const postRoutes = require("../features/posts/posts.routes");
router.use("/posts", postRoutes);
```

That is it. Nothing else in the project changes.

**File responsibilities inside a feature folder:**

| File | What goes in it |
|------|----------------|
| `*.model.js` | Mongoose schema and model |
| `*.validation.js` | Joi schemas for request body |
| `*.service.js` | All business logic, DB queries — never touches req/res |
| `*.controller.js` | Reads req, calls service, sends res — keep it thin |
| `*.routes.js` | Maps URLs to controllers, applies per-route middleware |

**Import paths inside a feature** use relative paths:

```js
// inside posts.service.js
const Post = require("./posts.model");                    // same folder
const AppError = require("../../utils/AppError");         // shared util
const { protect } = require("../../middleware/auth");     // shared middleware
```

---

## VPS Deployment

### Option A — Using shared-mongodb (recommended)

```bash
# 1. Upload to VPS (from Windows PowerShell — remove node_modules first)
Remove-Item -Recurse -Force .\node_modules
scp -r . root@176.100.37.12:/opt/myproject

# 2. SSH into VPS
ssh root@176.100.37.12

# 3. Set env vars in docker-compose.yml under environment:
#    MONGO_URI: mongodb://user:pass@172.17.0.1:27018/myproject
#    JWT_SECRET: <your secret>
#    JWT_REFRESH_SECRET: <your secret>

# 4. Deploy
cd /opt/myproject
docker compose up -d --build

# 5. Add to Nginx Proxy Manager
#    Domain: api.myproject.domael.site
#    Forward Hostname: 172.17.0.1
#    Forward Port: 5002
#    SSL: Request new cert → Force SSL → HTTP/2
```

### Option B — Private MongoDB in compose

Uncomment the mongodb service in `docker-compose.yml` and update MONGO_URI to use the service name instead of 172.17.0.1.

### Port Convention

Backend APIs use ports starting from 5002 (5000 and 5001 are already in use on the VPS).
Update PORT in `.env` / `docker-compose.yml` and EXPOSE in Dockerfile to match.

---

## Useful Commands

```bash
# View logs
docker logs s-plate-backend -f

# Restart
docker compose restart backend

# Rebuild after code changes
docker compose up -d --build

# Shell into container
docker exec -it s-plate-backend sh

# Check health
curl http://localhost:5002/api/health
```

---

## Environment Variables Reference

| Variable | Required | Default | Description |
|---|---|---|---|
| `NODE_ENV` | No | `development` | App environment |
| `PORT` | No | `5000` | Server port |
| `MONGO_URI` | **Yes** | — | MongoDB connection string |
| `JWT_SECRET` | **Yes** | — | Access token secret (32+ chars) |
| `JWT_EXPIRE` | No | `7d` | Access token expiry |
| `JWT_REFRESH_SECRET` | **Yes** | — | Refresh token secret (32+ chars) |
| `JWT_REFRESH_EXPIRE` | No | `30d` | Refresh token expiry |
| `CORS_ORIGIN` | No | `*` | Comma-separated allowed origins |
