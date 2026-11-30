FROM node:20-alpine AS builder
WORKDIR /app
ENV COREPACK_NPM_REGISTRY=https://registry.npmmirror.com
RUN corepack enable && corepack prepare pnpm@9 --activate
COPY package.json pnpm-lock.yaml .npmrc ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG API_PROXY_TARGET=http://server:3003
ARG API_INTERNAL_URL=http://server:3003/api/v1
ENV API_PROXY_TARGET=${API_PROXY_TARGET} \
    API_INTERNAL_URL=${API_INTERNAL_URL}
RUN pnpm build

FROM node:20-alpine AS runner
WORKDIR /app
ENV TZ=Asia/Shanghai
RUN apk add --no-cache tzdata \
    && cp /usr/share/zoneinfo/Asia/Shanghai /etc/localtime \
    && echo "Asia/Shanghai" > /etc/timezone
ENV NODE_ENV=production NITRO_HOST=0.0.0.0 NITRO_PORT=3000
COPY --from=builder /app/.output ./.output
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]