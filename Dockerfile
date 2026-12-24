FROM node:12
WORKDIR /app
COPY . .
ENV DB_PASSWORD=Tw-Marina-2019!
RUN npm install
EXPOSE 3000
USER 10001
CMD ["node", "server/app.js"]
