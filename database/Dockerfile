FROM postgres:17-alpine@sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325 AS base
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
