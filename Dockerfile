# Estúdio de Conteúdo: application image.
# Built and run by docker-compose.yml; see docs/installation.md.

FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
RUN pnpm build

FROM base AS runner
ENV NODE_ENV=production
# ffmpeg is used by the Reels pipeline.
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg \
  && rm -rf /var/lib/apt/lists/*
COPY --from=build --chown=node:node /app ./
# Uploaded audio and rendered videos. Mounted as a volume in docker-compose.yml.
RUN mkdir -p /app/storage && chown node:node /app/storage
USER node
EXPOSE 3000
# Apply migrations, load demo data into an empty database, then start.
# Runs node directly so the container needs no package manager at runtime.
CMD ["sh", "-c", "node --import tsx scripts/migrate.ts && node --import tsx scripts/seed-demo.ts --if-empty && exec node_modules/.bin/next start -p 3000"]
