FROM nginx:stable-alpine
COPY public/ /usr/share/nginx/html/
COPY release/site.conf /etc/nginx/conf.d/default.conf
RUN rm -f /usr/share/nginx/html/native-alerts.js
EXPOSE 8080
HEALTHCHECK --interval=60s CMD wget -q -O /dev/null http://127.0.0.1:8080/campaigns.json || exit 1
