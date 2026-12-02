# Recruiting Pipeline

An applicant tracking system for candidates, companies, vacancies and interviews.

![Dark Kanban board with applications in five stages from Applied to Rejected](docs/screenshots/kanban-board.png)

The React client uses a Spring Boot API backed by PostgreSQL. Kafka delivers stage changes to the activity feed. Redis caches the dashboard summary for up to 30 seconds.

## Run locally

Create a `.env` file beside `docker-compose.yml`. Set `JWT_SECRET` to a random secret of at least 32 bytes. Keep that file private. For example, in a new checkout:

```sh
python -c "import secrets; open('.env', 'x').write('JWT_SECRET=' + secrets.token_urlsafe(48))"
docker compose -p recruiting-v2 up --build -d
```

The API listens on [localhost:8095](http://localhost:8095/api/v1/health). The [OpenAPI document](http://localhost:8095/v3/api-docs) describes the endpoints. Once the health endpoint responds, run `python smoke.py` from the repository root.

## Web client

The [previous web client](https://github.com/Darenel/recruiting-pipeline/tree/8bcf8581cec7ba9663a461207e7d37cf2bc32623/web) is available in the repository history.

From `frontend/`, run `npm ci` and `npm run dev`. Open [localhost:5175](http://localhost:5175). Vite proxies API requests to port 8095. The access token lives in memory, so reloading requires signing in again. Signing in restores the requested URL, including its search parameters.

Run the frontend checks from that directory:

```sh
npm audit
npm run typecheck
npm test
npm run build
```

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@recruiting.local | demo1234 |
| Recruiter | recruiter@recruiting.local | demo1234 |

Use demo data only. Both roles can manage candidates, applications and interviews. Only admins can create, edit or delete companies and vacancies.

## Stage changes

A database trigger writes each new stage event to the outbox in the same transaction as the stage change. The publisher sends events to Kafka at least once. The activity projection deduplicates by event ID, so updates can arrive after the board changes. Activity starts with migration V3; earlier history is still available on the application. The dashboard falls back to PostgreSQL if Redis is unavailable.

Run `mvn -B verify` from `api/` for backend tests. Use `docker compose -p recruiting-v2 down` to stop the stack and retain its data.

## Screenshots

![Recruiting dashboard with an application funnel and a bar chart of technology demand](docs/screenshots/dashboard.png)

*The dashboard shows how many applications reach each stage and which technologies are in demand.*

![Demo application showing stage changes and a recruiter’s phone interview notes](docs/screenshots/application-detail.png)

*The application keeps the recruiter’s stage-change notes and interview feedback together.*
