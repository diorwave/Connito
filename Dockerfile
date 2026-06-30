# Connito SN102 dashboard — frontend (Vite dev server).
#
# Why the dev server (not a static nginx build): the app relies on Vite's dev proxy
# to inject TAOSTATS_API_KEY into /taostats/* requests server-side (see vite.config.ts).
# A production static build would need the backend to proxy that instead (a later phase),
# so for a runnable container the dev server is the faithful choice.
FROM node:20-slim
WORKDIR /app

# Install deps first for layer caching. A real `npm ci` here produces correct .bin
# symlinks (the host's node_modules is a plain copy, which is why we never COPY it in).
COPY package.json package-lock.json ./
RUN npm ci

# App source (node_modules / .env excluded via .dockerignore).
COPY . .

EXPOSE 5173

# --host binds 0.0.0.0 so the port is reachable from outside the container.
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
