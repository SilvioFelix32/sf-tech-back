# Remember to change this if you change the node version in package.json
FROM node:24.23.0-bookworm-slim

EXPOSE 3003

WORKDIR /usr/src

COPY "package.json" "yarn.lock" prisma.config.ts ./
COPY prisma ./prisma
RUN yarn install --frozen-lockfile
COPY . .

RUN npx prisma generate && yarn build

CMD ["node", "dist/main.js"]