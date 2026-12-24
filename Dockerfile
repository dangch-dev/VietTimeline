# Bước 1: đóng gói trang web
FROM node:24-alpine AS build
WORKDIR /app
# Chép riêng hai file này để lần build sau không phải tải lại thư viện.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund --fetch-retries=5
COPY index.html vite.config.ts tsconfig.json ./
COPY public ./public
COPY src ./src
RUN npm run build

# Bước 2: chỉ giữ trang đã đóng gói, chạy bằng Nginx không cần quyền root
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s CMD wget -qO /dev/null http://127.0.0.1:8080/ || exit 1
