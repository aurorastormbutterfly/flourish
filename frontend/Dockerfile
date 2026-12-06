# Stage 1: Install locked dependencies
FROM node:22-alpine AS deps

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

# Stage 2: Build standalone Next.js production bundle
FROM node:22-alpine AS builder

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Default to empty string so browser calls use same-origin paths behind CloudFront
# (e.g. /api/v1/..., /health), keeping the image identical across environments.
ARG NEXT_PUBLIC_API_URL=""
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_TELEMETRY_DISABLED=1

RUN npm run build

# Stage 3: Minimal Lambda-ready runtime image
FROM node:22-alpine AS runtime

# AWS Lambda Web Adapter lets standard Next.js standalone serve Lambda Function URL
# HTTP events unchanged, while still running as a normal container locally.
COPY --from=public.ecr.aws/awsguru/aws-lambda-adapter:0.9.0 /lambda-adapter /opt/extensions/lambda-adapter

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
ENV AWS_LWA_PORT=3000
ENV AWS_LWA_READINESS_CHECK_PATH=/

RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Lambda's filesystem is read-only outside /tmp; route .next/cache to /tmp/cache.
RUN rm -rf ./.next/cache && ln -s /tmp/cache ./.next/cache

USER nextjs

EXPOSE 3000

CMD ["sh", "-c", "mkdir -p /tmp/cache && exec node server.js"]
