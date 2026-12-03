# Highdea Tree の本番イメージ（Railway など）。フロントをビルドし、Express が /api・/uploads と一緒に配信する
FROM node:26-slim

WORKDIR /app
ENV NODE_ENV=production

# 依存を先に入れてキャッシュを効かせる（tsx と prisma は実行時に使うので devDependencies も入れる）
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --include=dev

COPY . .

# prisma generate は接続しないが DATABASE_URL の存在だけ要求するため、このコマンドにだけダミー値を渡す
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npm run prisma:generate -w backend \
 && npm run build -w frontend

ENV FRONTEND_DIST_DIR=/app/frontend/dist \
    UPLOAD_DIR=/data/uploads

EXPOSE 3000
# 起動のたびに未適用のマイグレーションを流してからサーバーを始める
CMD ["sh", "-c", "cd backend && npx prisma migrate deploy && exec npx tsx src/server.ts"]
