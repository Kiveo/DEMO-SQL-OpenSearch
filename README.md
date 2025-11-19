# Airplanes Docker Setup

Docker-based microservices app with React frontend, Express API, MySQL database, and OpenSearch.

## Architecture

- React Frontend (`react-planes`)
- Express API (`express-planes`)
- MySQL Database (`express-planes-db`)
- OpenSearch

## Quick Start

```bash
docker compose up --build
docker compose down
docker compose down -v
```

## Access Points

- Frontend: http://localhost:3000
- API: http://localhost:3001
- OpenSearch Dashboards: http://localhost:5601
- OpenSearch API: http://localhost:9200
- MySQL: localhost:3306

## API Endpoints

- `GET /health` - Health check
- `GET /api/airplanes` - List all airplanes
- `GET /api/airplanes/:id` - Get airplane by ID
- `GET /api/airplanes/search?q=<query>` - Full-text search (OpenSearch)
- `POST /api/airplanes` - Create airplane
- `PUT /api/airplanes/:id` - Update airplane
- `DELETE /api/airplanes/:id` - Delete airplane

## Features

- CRUD operations for airplanes
- Full-text search
- 8 sample airplanes on startup
- MySQL → OpenSearch sync

## OpenSearch Integration

OpenSearch syncs with MySQL. Records copy on startup. CRUD operations update OpenSearch.

```bash
rm -rf express-planes/node_modules react-planes/node_modules
```
