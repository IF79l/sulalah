# Runs the daily app jobs (they were Vercel crons) and the nightly encrypted backup.
FROM alpine:3.22
RUN apk add --no-cache postgresql17-client curl rclone age tzdata tar
COPY crontab /etc/crontabs/root
COPY backup.sh restore.sh restore-check.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/backup.sh /usr/local/bin/restore.sh /usr/local/bin/restore-check.sh
ENV TZ=UTC
# crond in the foreground, logging to the container's output (docker compose logs jobs).
CMD ["crond", "-f", "-l", "6", "-L", "/dev/stdout"]
