FROM node:22-alpine
WORKDIR /app
COPY server ./server
COPY public ./public
COPY seed ./seed
ENV PORT=3000 DATA_DIR=/data NODE_ENV=production
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1
USER node
CMD ["node", "server/server.js"]
