FROM node:22-slim

WORKDIR /app

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/server/package.json ./apps/server/

RUN npm install --workspaces --include-workspace-root=false --omit=dev

COPY packages/shared ./packages/shared
COPY apps/server ./apps/server

RUN npm run build --workspace=@aurawall/shared && npm run build --workspace=@aurawall/server

ENV PORT=4000
ENV DATA_DIR=/data
EXPOSE 4000

CMD ["node", "apps/server/dist/index.js"]
