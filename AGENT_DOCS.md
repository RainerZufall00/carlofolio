# CarloFolio - Project Documentation (for LLM Agents)

This document is intended to provide a comprehensive overview of the `CarloFolio` project architecture, tech stack, and codebase structure to assist future LLM agents in maintaining or expanding the application.

## 1. Project Overview
CarloFolio (formerly ETF Tracker) is a Dockerized web application designed for family members (e.g., grandparents) to track their monthly ETF investments.
- **Admin Portal**: Allows an administrator to create users (Admins, Parents, Grandparents). Admins can now manage all accounts, including those created by parents.
- **Parent Portal (Family Management)**: Allows parents to manage portfolios for their children. They can create grandparent accounts, set a "Child Name" for the portfolio context, and manage individual investment plans.
- **User Dashboard**: A read-only dashboard for users (Grandparents) to view their portfolio performance. Parents can also access these dashboards for each managed grandparent.

## 2. Tech Stack
- **Backend**: Python 3.13, FastAPI, SQLAlchemy (SQLite), Pydantic, PyJWT/Bcrypt (Authentication), `yfinance` (ETF data).
- **Frontend**: React 19, TypeScript, React Router, Recharts (Charts), Axios, Lucide React (Icons), Vite (Build tool).
- **Infrastructure**: Docker, Docker Compose, Nginx (Frontend serving), Uvicorn (Backend serving).

## 3. Directory Structure
```text
carlofolio/
├── docker-compose.yml       # Orchestrates frontend and backend containers
├── .env.example             # Template for security settings
├── backend/
│   ├── Dockerfile           # Python 3.13-slim base
│   ├── requirements.txt     # Python dependencies
│   ├── main.py              # FastAPI application setup and API routes
│   ├── models.py            # SQLAlchemy database models
│   ├── schemas.py           # Pydantic models for request/response validation
│   ├── database.py          # SQLite connection and session management
│   ├── auth.py              # JWT authentication and password hashing logic
│   └── engine.py            # ETF calculation logic using yfinance
└── frontend/
    ├── Dockerfile           # Node build stage + Nginx serving stage
    ├── package.json         # React dependencies
    ├── tsconfig.json        # TypeScript configuration
    ├── vite.config.ts       # Vite configuration
    ├── index.html           # React entry point HTML
    └── src/
        ├── index.tsx        # React entry point TSX
        ├── App.tsx          # Main router and navigation
        ├── App.css          # Global Vanilla CSS styles
        ├── api.ts           # Axios instance with auth interceptor
        └── pages/
            ├── Login.tsx          # Login form
            ├── AdminDashboard.tsx # System-wide user management
            ├── ParentDashboard.tsx # Family and Grandparent management
            └── UserDashboard.tsx  # Read-only user portfolio view (accessible by owners and parents)
```

## 4. Data Models (SQLite via SQLAlchemy)
The application uses SQLite as the database. The file `etf_tracker.db` is stored persistently via a Docker volume (`backend_data`).

### `users` table
- `id` (Integer, Primary Key)
- `username` (String, Unique)
- `hashed_password` (String)
- `role` (String: "admin", "parent", "grandparent")
- `parent_id` (Integer, ForeignKey to `users.id` - used to link grandparents to parents)
- `child_name` (String, nullable - name of the child for whom the portfolio is managed)
- `display_names` (String, nullable - display name for grandparents, e.g., "Oma & Opa")

## 5. Security & Hardening (v3.1 & Updates)
The application is hardened for public VPS deployment:
- **Non-Root Execution**: The backend container runs securely as a restricted non-root user (`appuser`).
- **Automatic Volume Permissions**: To prevent `readonly database` errors when mounting existing SQLite volumes created by root, an `entrypoint.sh` script runs as root at startup to correct the volume's ownership (`chown`), and then uses `gosu` to drop privileges to `appuser` before starting the application.
- **Environment Variables**: Sensitive data (`SECRET_KEY`, admin credentials) is moved to a `.env` file.
- **JWT Security**: `SECRET_KEY` is mandatory for production.
- **Default Credentials**: The initial admin password can be set via `INITIAL_ADMIN_PASSWORD` during the first container start.
- **Volume Isolation**: In production, only the database directory is mounted as a volume.

## 6. Calculation Logic & API Reliability (v3.2 Update)
- **Currency Fix**: ISIN-to-Ticker resolution prioritizes European exchanges (XETRA `.DE`, Frankfurt `.F`, etc.) to ensure calculations use EUR instead of GBP/USD. 
- **API Optimization**: Calculations are performed **only** when an investment is created or deleted. The results are persisted in the `transactions` table. This prevents hitting Yahoo Finance rate limits on every dashboard view.
- **Data Persistence Strategy**: Existing transactions for an investment are only deleted if the API successfully returns new data. If the API fails (e.g., rate-limited), the old data remains visible instead of showing an empty dashboard.

## 7. VPS Deployment Guide
To deploy CarloFolio to a VPS (e.g., via Nginx Reverse Proxy):

### 1. Files to Copy
Copy `backend/`, `frontend/`, `docker-compose.yml`, and `.env.example` (rename to `.env`).

### 2. Configuration (`.env`)
Set `SECRET_KEY`, `INITIAL_ADMIN_PASSWORD`, and `PUBLIC_URL_API` (e.g., `https://portfolio.yourdomain.com/api`).

### 3. Nginx Reverse Proxy (Example)
```nginx
server {
    server_name portfolio.yourdomain.com;
    location / { proxy_pass http://localhost:3000; }
    location /api/ { proxy_pass http://localhost:8000/; }
}
```

## 8. Roadmap & Strategic Planning
### Version 4.0: Multi-Child Support
- **Architecture**: Introduce a `children` table to allow a 1:N relationship between Parents and Children.
- **Data Migration**: Existing `child_name` data from the `users` table will be migrated to the new table to ensure no data loss.

## 9. Development Notes
- **Styling**: Pure Vanilla CSS. Do not use UI frameworks.
- **TypeScript**: Always update interfaces in all dashboard files when changing user models.
