FROM node:24-alpine
WORKDIR /srv
RUN npm install --omit=dev pg@8.16.3 web-push@3.6.7
COPY service/server.mjs service/accounts.mjs service/
COPY service/editor.mjs service/alerts.mjs service/
COPY admin/*.json admin/
COPY public/search.mjs public/*.json public/
USER node
ENV HOST=0.0.0.0
CMD ["node","service/server.mjs"]
