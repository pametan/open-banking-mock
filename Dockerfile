# Build the mock and run it. Zero runtime dependencies.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:24-alpine
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY package.json ./
ENV PORT=8080
EXPOSE 8080
# Pass options via CMD, e.g. docker run -p 8080:8080 IMAGE --seed 42 --scenario default
ENTRYPOINT ["node", "dist/cli.js", "--port", "8080"]
