# API Documentation

Base URL: `/api/v1`

## Response Envelope

All endpoints return a consistent JSON envelope.

### Success

```json
{
  "success": true,
  "message": "OK",
  "data": {}
}
```

### Error

```json
{
  "success": false,
  "message": "Error summary",
  "errors": [
    {
      "field": "optionalFieldName",
      "message": "Detailed validation message"
    }
  ]
}
```

## Endpoints

### Health

#### `GET /api/v1/health`

Returns service health, uptime, and database connection state without exposing secrets.

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Service is healthy",
  "data": {
    "status": "ok",
    "timestamp": "2026-12-08T16:30:00.000Z",
    "uptimeSeconds": 12.34,
    "database": {
      "status": "connected"
    }
  }
}
```
