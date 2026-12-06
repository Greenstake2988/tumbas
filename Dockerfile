FROM node:22-alpine
RUN apk add --no-cache su-exec
WORKDIR /app
COPY server ./server
COPY public ./public
COPY seed ./seed
RUN chmod +x server/entrypoint.sh
ENV PORT=3000 DATA_DIR=/data NODE_ENV=production
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1
ENTRYPOINT ["/app/server/entrypoint.sh"]
CMD ["node", "server/server.js"]
