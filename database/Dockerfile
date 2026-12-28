FROM postgres:19-alpine@sha256:6b82e2d3451fb17269ec8993e3aaad8e02f8d729c8c207a0a3cb83a3e938b6b8 AS base
# The official entrypoint uses gosu only to drop privileges to postgres.
RUN apk upgrade --no-cache && apk add --no-cache su-exec \
    && sed -i 's|exec gosu postgres|exec /sbin/su-exec postgres|' /usr/local/bin/docker-entrypoint.sh \
    && grep -q 'exec /sbin/su-exec postgres' /usr/local/bin/docker-entrypoint.sh \
    && rm /usr/local/bin/gosu

FROM base AS backup
RUN apk add --no-cache age
COPY backup.sh /backup.sh
ENTRYPOINT ["bash", "/backup.sh"]

FROM base AS database
