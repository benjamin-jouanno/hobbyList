FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && mkdir /data && chown node:node /data
COPY public ./public
COPY lib ./lib
COPY server.js .
USER node
ENV DATABASE_PATH=/data/hobbylist.db PORT=3080
CMD ["node", "server.js"]
