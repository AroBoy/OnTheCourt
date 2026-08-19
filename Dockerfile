FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache openssl
RUN npm install -g npm@11.6.1
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache openssl
RUN npm install -g npm@11.6.1
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL="postgresql://on_the_court:on_the_court@db:5432/on_the_court?schema=public"
ENV SESSION_SECRET="build-time-placeholder-secret-with-32-chars"
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
RUN apk add --no-cache openssl
RUN npm install -g npm@11.6.1
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/package-lock.json ./package-lock.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/prisma ./prisma
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && npm start"]
