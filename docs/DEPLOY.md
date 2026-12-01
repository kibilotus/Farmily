# 🚜 Contabo 서버에 마을 세우기

Contabo VPS(우분투 22.04 / 24.04 기준)에 **우리들의 작은 시골마을**을 올리는 방법입니다.
Docker 로 올리는 방법(권장)과 Node 로 직접 돌리는 방법 두 가지를 모두 적어 두었습니다.

> 이 문서의 `village.example.com` 과 `1.2.3.4` 는 **내 도메인 / 내 서버 IP** 로 바꿔서 읽어주세요.

---

## 0. 준비물

| 항목 | 설명 |
| --- | --- |
| Contabo VPS | 가장 작은 VPS(2 vCPU / 4GB RAM)로도 충분합니다. 가족 몇 명이 쓰는 서비스예요. |
| 도메인 | 없어도 IP로 접속은 되지만, HTTPS 를 쓰려면 도메인이 필요합니다. |
| 카카오 개발자 키 (선택) | 맛집 탐방 탭의 지도·주변 검색에 필요합니다. 없으면 나머지 기능만 동작합니다. |

---

## 1. 서버 기본 설정

```bash
ssh root@1.2.3.4
```

```bash
apt update && apt upgrade -y
```

```bash
adduser farmily && usermod -aG sudo farmily
```

```bash
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
```

이후 작업은 `farmily` 사용자로 진행하세요.

```bash
su - farmily
```

---

## 2. 도메인 연결

도메인 관리 페이지에서 A 레코드를 추가합니다.

| 타입 | 이름 | 값 |
| --- | --- | --- |
| A | village (또는 @) | 1.2.3.4 (Contabo 서버 IP) |

전파되었는지 확인:

```bash
dig +short village.example.com
```

---

## 3. 소스 내려받기

```bash
sudo mkdir -p /opt/farmily && sudo chown farmily:farmily /opt/farmily
```

```bash
git clone https://github.com/kibilotus/Farmily.git /opt/farmily
```

```bash
cd /opt/farmily && cp .env.example .env
```

`.env` 를 열어 값을 채웁니다. (입장 코드를 비워 두면 첫 실행 때 자동 발급되고 로그에 찍힙니다.)

```bash
nano .env
```

---

## 4-A. 방법 1 — Docker Compose (권장)

### Docker 설치

```bash
curl -fsSL https://get.docker.com | sudo sh
```

```bash
sudo usermod -aG docker farmily && newgrp docker
```

### 실행

```bash
cd /opt/farmily && docker compose up -d --build
```

### 확인

```bash
docker compose logs -f farmily
```

`🌾 우리들의 작은 시골마을 서버가 열렸어요` 와 **마을 입장 코드**가 보이면 성공입니다.

```bash
curl -s localhost:4000/api/health
```

데이터베이스 파일은 `/opt/farmily/data/farmily.sqlite` 에 저장되고, 컨테이너를 지워도 남습니다.

---

## 4-B. 방법 2 — Node + systemd (Docker 없이)

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
```

```bash
sudo apt install -y nodejs build-essential python3
```

```bash
cd /opt/farmily && npm ci && npm run build
```

```bash
sudo cp deploy/farmily.service /etc/systemd/system/
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now farmily
```

```bash
sudo systemctl status farmily
```

> `.env` 의 `DATABASE_FILE` 을 `/opt/farmily/data/farmily.sqlite` 로 맞춰 주세요.

---

## 5. nginx 리버스 프록시 + HTTPS

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
```

```bash
sudo cp /opt/farmily/deploy/nginx.conf /etc/nginx/sites-available/farmily
```

도메인을 내 것으로 바꾸고,

```bash
sudo nano /etc/nginx/sites-available/farmily
```

활성화한 뒤 인증서를 발급받습니다.

```bash
sudo ln -sf /etc/nginx/sites-available/farmily /etc/nginx/sites-enabled/farmily
```

```bash
sudo nginx -t && sudo systemctl reload nginx
```

```bash
sudo certbot --nginx -d village.example.com
```

> **중요:** `deploy/nginx.conf` 의 `/api/stream` 블록에 있는 `proxy_buffering off;` 를 지우지 마세요.
> 이 설정이 없으면 가족 화면끼리 실시간으로 반영되는 기능(SSE)이 늦게 동작합니다.

---

## 6. 카카오 지도 키 등록 (맛집 탐방 탭)

1. [카카오 개발자 사이트](https://developers.kakao.com)에서 애플리케이션을 만듭니다.
2. **앱 키** 에서 JavaScript 키와 REST API 키를 복사해 `.env` 에 넣습니다.
   ```
   KAKAO_JS_KEY=발급받은_자바스크립트_키
   KAKAO_REST_KEY=발급받은_REST_API_키
   ```
3. **플랫폼 → Web** 에 사이트 도메인을 등록합니다. (`https://village.example.com`)
   이 등록을 빠뜨리면 지도가 빈 화면으로 보입니다.
4. 서버를 다시 시작합니다.
   ```bash
   docker compose up -d --build
   ```

REST API 키는 서버에서만 사용하고 브라우저로 내려보내지 않습니다. JavaScript 키는 카카오 설계상 브라우저에 노출되므로, 반드시 도메인 제한을 걸어 주세요.

---

## 7. 업데이트

```bash
cd /opt/farmily && git pull
```

```bash
docker compose up -d --build
```

Node + systemd 방식이라면:

```bash
cd /opt/farmily && git pull && npm ci && npm run build && sudo systemctl restart farmily
```

데이터베이스 스키마는 서버가 켜질 때 `CREATE TABLE IF NOT EXISTS` 로 맞춰지므로 따로 마이그레이션할 것이 없습니다.

---

## 8. 백업과 복구

### 자동 백업 (하루 한 번)

```bash
sudo apt install -y sqlite3
```

```bash
crontab -e
```

```
0 4 * * * /opt/farmily/deploy/backup.sh >> /var/log/farmily-backup.log 2>&1
```

`data/backups/farmily-YYYYmmdd-HHMM.sqlite.gz` 가 쌓이고 14일이 지난 파일은 자동으로 지워집니다.

### 복구

```bash
docker compose down
```

```bash
gunzip -c data/backups/farmily-20260101-0400.sqlite.gz > data/farmily.sqlite
```

```bash
docker compose up -d
```

### 내 PC 로 받아두기

```bash
scp farmily@1.2.3.4:/opt/farmily/data/backups/*.gz ~/farmily-backups/
```

---

## 9. 문제가 생겼을 때

| 증상 | 확인할 것 |
| --- | --- |
| 접속이 안 돼요 | `docker compose ps`, `sudo systemctl status nginx`, `ufw status` |
| 다른 가족 화면이 늦게 바뀌어요 | nginx `/api/stream` 블록의 `proxy_buffering off;` 설정 |
| 지도가 안 보여요 | `.env` 의 `KAKAO_JS_KEY`, 카카오 콘솔의 **플랫폼 → Web 도메인** 등록 |
| 주변 맛집이 안 나와요 | `KAKAO_REST_KEY`, 마을 관리소에서 **주소 등록** 했는지 |
| 입장 코드를 잊었어요 | 이장 계정으로 **마을 관리소 → 마을 입장 코드** 에서 확인하거나 `.env` 의 `VILLAGE_INVITE_CODE` 설정 후 재시작 |
| 이장 계정을 못 들어가요 | `sqlite3 data/farmily.sqlite "UPDATE members SET role='admin' WHERE name='아빠';"` |
| 로그를 보고 싶어요 | `docker compose logs -f farmily` 또는 `journalctl -u farmily -f` |

---

## 10. 보안 체크리스트

- [ ] `.env` 파일은 깃에 올리지 않습니다. (`.gitignore` 에 이미 포함)
- [ ] 마을 입장 코드는 가족에게만 알려주고, 외부에 노출되면 **마을 관리소 → 새 코드 발급**.
- [ ] `새 주민은 이장 승인 받기` 옵션을 켜 두세요. 코드가 새어 나가도 이장이 막을 수 있습니다.
- [ ] HTTPS(certbot)를 꼭 적용하세요. 가족 이야기가 평문으로 오가지 않도록.
- [ ] SSH 는 키 인증만 허용하고 비밀번호 로그인을 끄는 걸 권장합니다.
- [ ] 백업 cron 이 실제로 돌고 있는지 한 번은 확인하세요. (`/var/log/farmily-backup.log`)
