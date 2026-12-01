#!/usr/bin/env bash
# SQLite 데이터베이스 백업 (하루 한 번 cron 에 걸어두면 안심)
#   crontab -e
#   0 4 * * * /opt/farmily/deploy/backup.sh >> /var/log/farmily-backup.log 2>&1
set -euo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
DB_FILE="${DB_FILE:-$APP_DIR/data/farmily.sqlite}"
BACKUP_DIR="${BACKUP_DIR:-$APP_DIR/data/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"

if [[ ! -f "$DB_FILE" ]]; then
  echo "[$(date '+%F %T')] 데이터베이스를 찾을 수 없어요: $DB_FILE" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"
STAMP="$(date '+%Y%m%d-%H%M')"
TARGET="$BACKUP_DIR/farmily-$STAMP.sqlite"

if command -v sqlite3 >/dev/null 2>&1; then
  # 서비스가 돌아가는 중에도 안전하게 복사됩니다
  sqlite3 "$DB_FILE" ".backup '$TARGET'"
else
  echo "sqlite3 명령이 없어 파일 복사로 대체합니다 (잠깐 서비스를 멈추는 걸 권장)."
  cp "$DB_FILE" "$TARGET"
fi

gzip -f "$TARGET"
find "$BACKUP_DIR" -name 'farmily-*.sqlite.gz' -mtime "+$KEEP_DAYS" -delete

echo "[$(date '+%F %T')] 백업 완료: $TARGET.gz"
