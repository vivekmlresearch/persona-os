FROM node:22-alpine
WORKDIR /app
COPY public public
COPY backend backend
ENV CONTAINER=true
USER node
EXPOSE 8080
CMD ["node","backend/server.mjs"]
