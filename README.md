# Glovomega LMS

A production-oriented, single-operator Lead Management System (CRM) for coaching institutes. It centralizes student enquiries, course interest, communication history, follow-ups, admission outcomes, and operational reporting.

## Tech Stack

- **Frontend:** Next.js, TypeScript, Tailwind CSS, shadcn/ui
- **Backend:** Node.js, Express.js, MongoDB

## Project Structure

```text
├── frontend/        # Next.js + TypeScript + Tailwind CSS + shadcn/ui
├── backend/         # Express.js + MongoDB API
├── docs/            # Public API documentation and screenshots
├── CONTRIBUTING.md
├── LICENSE
└── package.json
```

## Getting Started

1. **Install dependencies:**

   ```bash
   cd frontend && npm install
   cd ../backend && npm install
   ```

2. **Run in development:**

   ```bash
   # Frontend (http://localhost:3000)
   cd frontend && npm run dev

   # Backend
   cd backend && npm start
   ```

## Documentation

- [API Reference](docs/API.md)
- [Contributing Guide](CONTRIBUTING.md)
- [License](LICENSE)

## Product Constraints

- Single authorized operator; no public registration.
- Designed for coaching institute enquiry and admission workflows.
- Lead status, follow-up status, and admission information are tracked as distinct concepts.
- Never commit `.env` files, credentials, database connection strings, JWT secrets, or real student data.
