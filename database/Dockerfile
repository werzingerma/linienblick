FROM postgres:17-alpine@sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325
# The official entrypoint uses gosu only to drop privileges to postgres.
RUN apk upgrade --no-cache && apk add --no-cache su-exec \
    && ln -sf /sbin/su-exec /usr/local/bin/gosu
