FROM node:24-bookworm-slim AS frontend
WORKDIR /app/FrontEnd
COPY FrontEnd/package*.json ./
RUN npm ci --include=dev
COPY FrontEnd/ ./
RUN npm run build

FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app/BackEnd
COPY BackEnd/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY BackEnd/src ./src
COPY BackEnd/scripts ./scripts
COPY BackEnd/server.js ./
COPY --from=frontend /app/FrontEnd/dist /app/FrontEnd/dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT || 3000)+'/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "server.js"]
