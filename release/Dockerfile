FROM nginx:stable-alpine AS standalone
COPY public/ /usr/share/nginx/html/
COPY release/site.conf /etc/nginx/conf.d/default.conf
RUN rm -f /usr/share/nginx/html/native-alerts.js
EXPOSE 8080
HEALTHCHECK --interval=60s CMD wget -q -O /dev/null http://127.0.0.1:8080/campaigns.json || exit 1

FROM standalone AS connected
COPY service/dashboard.html /usr/share/nginx/html/dashboard.html
COPY service/locations.conf /etc/nginx/locations.conf
RUN sed -i '1i limit_req_zone $binary_remote_addr zone=events:10m rate=3r/s;' /etc/nginx/conf.d/default.conf && sed -i '/listen 8080;/a\  include /etc/nginx/locations.conf;' /etc/nginx/conf.d/default.conf

FROM standalone AS preview
