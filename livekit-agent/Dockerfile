# FormEase voice agent for LiveKit Cloud (`lk agent create` / `lk agent deploy` build this).
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev
# fetch the voice-activity / turn-detection model files at build time (faster first call)
RUN node dist/agent.js download-files || true
CMD ["node", "dist/agent.js", "start"]
