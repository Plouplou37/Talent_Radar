# Talent Radar entry point: nginx in front of the frontend and the backend.
# Built by docker-compose.yml (service `proxy`).

FROM nginx:1.30.7-alpine

# The services behind, as docker compose names them. Another host sets its own.
# NGINX_ENTRYPOINT_LOCAL_RESOLVERS has the image export the container's DNS
# server as NGINX_LOCAL_RESOLVERS, for the resolver of the template.
ENV BACKEND_UPSTREAM=http://backend:8000 \
    FRONTEND_UPSTREAM=http://frontend:80 \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1

# Rendered into /etc/nginx/conf.d/default.conf when the container starts.
COPY default.conf.template /etc/nginx/templates/default.conf.template
