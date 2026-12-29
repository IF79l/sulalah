# سيرفر الإنتاج داخل المملكة

الخطوات كاملة في [docs/PRODUCTION-RIYADH.md](../../docs/PRODUCTION-RIYADH.md).

```bash
./scripts/setup.sh     # مرة وحدة: يولّد .env
./scripts/deploy.sh    # كل تحديث (أو زر Deploy production في GitHub)
./scripts/deploy.sh rollback
docker compose logs -f web
docker compose exec jobs backup.sh
```
