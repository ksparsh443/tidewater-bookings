FROM node:22
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
RUN mkdir -p uploads && chown -R node:node /app/uploads
USER node
EXPOSE 3000
CMD ["node", "server/app.js"]
