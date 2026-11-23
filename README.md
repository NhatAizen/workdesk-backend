# WORKDESK

Monolith gồm:

- `apps/api`: NestJS API.
- `apps/web`: Next.js web application.
- PostgreSQL: dữ liệu nghiệp vụ.
- MinIO local: mô phỏng private object storage cho file đính kèm.
- TypeORM: mapping entity và quản lý migration PostgreSQL.

## Chạy môi trường phát triển

```powershell
Copy-Item .env.example .env
npm install
docker compose up -d
npm run dev:api
npm run dev:web
```

API health check: `http://localhost:3001/api/health`  
Web app: `http://localhost:3000`

Chạy migration database:

```powershell
npm --workspace apps/api run migration:run
```

File trong private storage không được phục vụ trực tiếp bằng URL public. Backend sẽ cấp URL có thời hạn sau khi kiểm tra quyền.
