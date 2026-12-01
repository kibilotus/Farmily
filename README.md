<div align="center">

<img src="web/public/sprites/banner.svg" width="560" alt="우리들의 작은 시골마을" />

# 🌾 우리들의 작은 시골마을

**가족끼리 쓰는, 스타듀밸리 감성의 작은 생활 커뮤니티**

집에 뭐가 남았는지, 오늘 뭘 먹을지, 누가 우유를 사다 줄지 —
가족의 하루를 아기자기한 픽셀 마을에서 함께 챙깁니다.

<img src="web/public/sprites/char_farmer_green.svg" width="44" />
<img src="web/public/sprites/char_villager_pink.svg" width="44" />
<img src="web/public/sprites/char_villager_blue.svg" width="44" />
<img src="web/public/sprites/char_villager_yellow.svg" width="44" />

![Node](https://img.shields.io/badge/Node-22-6fa75c?style=flat-square)
![React](https://img.shields.io/badge/React-19-4a7fae?style=flat-square)
![SQLite](https://img.shields.io/badge/SQLite-better--sqlite3-b07a46?style=flat-square)
![Mobile First](https://img.shields.io/badge/Mobile-First-e8883c?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-f2cf63?style=flat-square)

</div>

---

## 📖 목차

- [이런 걸 할 수 있어요](#-이런-걸-할-수-있어요)
- [화면 미리보기](#-화면-미리보기)
- [마을 한 바퀴](#-마을-한-바퀴)
- [로그인은 이렇게 동작해요](#-로그인은-이렇게-동작해요)
- [디자인 시스템](#-디자인-시스템)
- [기술 구성](#-기술-구성)
- [빠른 시작](#-빠른-시작)
- [카카오 지도 연결](#-카카오-지도-연결)
- [Contabo 서버 배포](#-contabo-서버-배포)
- [API 한눈에 보기](#-api-한눈에-보기)
- [데이터 모델](#-데이터-모델)
- [테스트와 개발 도구](#-테스트와-개발-도구)
- [라이선스](#-라이선스)

---

## ✨ 이런 걸 할 수 있어요

| | 탭 | 하는 일 |
| :---: | --- | --- |
| <img src="web/public/sprites/house.svg" width="32" /> | **마을 회관** | 우리 집 가훈 간판, 마을 게시판 최근 글, 오늘의 밥상, 창고 재료로 만드는 추천 메뉴, 마을 활동 기록 |
| <img src="web/public/sprites/pin.svg" width="32" /> | **맛집 탐방** | 우리 집 주소 기준 주변 맛집 지도·목록, 카테고리 필터, 가게 찜, 배달 앱으로 이동 |
| <img src="web/public/sprites/crate.svg" width="32" /> | **우리 집 창고** | 식재료·냉장·냉동·생필품 재고, 유통기한 D-day, "−1 썼어요" 소비 기록, 부족하면 자동 장보기 퀘스트 |
| <img src="web/public/sprites/scroll.svg" width="32" /> | **장보기 퀘스트** | `HELP WANTED` 게시판. 맡기 → 사 왔어요 → 창고 자동 입고까지 한 번에 |
| <img src="web/public/sprites/mailbox.svg" width="32" /> | **주민 게시판** | 공지·요청·건의·자유 분류, 상단 고정, 댓글과 답글 |
| <img src="web/public/sprites/sign.svg" width="32" /> | **마을 관리소** | 내 캐릭터·프로필, 가족 구성원 승인/권한, 마을 가훈·주소·입장 코드 관리 |

**모든 데이터는 서버 DB에 저장되어 가족 모두가 같은 화면을 봅니다.**
누군가 글을 올리거나 재고를 바꾸면 다른 가족 화면에도 **새로고침 없이 바로 반영**됩니다. (SSE 실시간 동기화)

---

## 🖼 화면 미리보기

<div align="center">

| 마을 입장 | 마을 회관 | 오늘의 밥상 |
| :---: | :---: | :---: |
| <img src="docs/images/01-enter.png" width="240" /> | <img src="docs/images/02-hall.png" width="240" /> | <img src="docs/images/03-meal-sheet.png" width="240" /> |
| 이름 고르고 입장 코드 한 번 | 가훈 간판·밥상·활동 기록 | 추천 메뉴로 바로 정하기 |

| 우리 집 창고 | 장보기 퀘스트 | 주민 게시판 |
| :---: | :---: | :---: |
| <img src="docs/images/05-storage.png" width="240" /> | <img src="docs/images/06-quests.png" width="240" /> | <img src="docs/images/07-board.png" width="240" /> |
| 유통기한·부족 재고 한눈에 | HELP WANTED 게시판 | 분류·고정·댓글 |

| 게시글과 댓글 | 맛집 탐방 | 마을 관리소 |
| :---: | :---: | :---: |
| <img src="docs/images/08-post.png" width="240" /> | <img src="docs/images/04-food.png" width="240" /> | <img src="docs/images/09-office.png" width="240" /> |
| 답글까지 되는 댓글 | 지도 키가 없으면 안내 화면 | 구성원·입장 코드 관리 |

</div>

---

## 🏡 마을 한 바퀴

### <img src="web/public/sprites/house.svg" width="22" /> 마을 회관 — 가족의 하루 요약

- **우리 마을의 가훈**: 나무 간판에 걸리는 한 줄. 이장(관리자)이 언제든 바꿀 수 있어요.
- **마을 게시판**: 최근 글 3개를 보여주고, 중요한 요청은 맨 위에 고정됩니다.
- **오늘의 밥상**: 아침·점심·저녁 세 칸. 누가 정했는지 캐릭터로 표시돼요.
- **추천 메뉴**: 창고에 있는 재료로 만들 수 있는 집밥을 점수순으로 추천합니다.
  유통기한이 임박한 재료를 쓰는 메뉴를 먼저 올려 주고, 부족한 재료는 **버튼 한 번으로 장보기 퀘스트에 등록**됩니다.
- **마을 활동 기록**: "아빠님이 우유 1팩을 썼어요", "엄마님이 저녁 메뉴를 정했어요" 처럼 누가 무엇을 했는지 남습니다.

### <img src="web/public/sprites/pin.svg" width="22" /> 맛집 탐방 — 동네 한 바퀴

- 마을 관리소에서 등록한 **우리 집 주소**를 기준으로 주변 음식점을 찾습니다. (카카오 로컬 API)
- 한식·중식·일식·양식·분식·치킨·카페 **카테고리 필터**와 500m ~ 3km **반경 선택**.
- 지도 마커 또는 목록을 누르면 가게 상세가 열리고, 전화 걸기 · 카카오맵 상세 보기 · 가족 맛집으로 찜하기를 할 수 있어요.
- 배달은 **배달의민족 / 쿠팡이츠 / 요기요 / 네이버 검색으로 이동**만 도와줍니다.
  이 서비스는 주문 API를 연동하지 않으며, 주문은 각 앱에서 직접 해야 합니다. (없는 기능을 있는 것처럼 보여주지 않습니다.)

### <img src="web/public/sprites/crate.svg" width="22" /> 우리 집 창고 — 재고 관리

- 분류: **식재료 / 냉장 / 냉동 / 생필품**. 이름·수량·단위·보관 위치·유통기한을 기록합니다.
- `D-2`, `유통기한 지남`, `부족해요` 뱃지로 상태를 바로 알 수 있어요.
- **−1 썼어요** 버튼으로 소비를 기록하면 수량이 줄고 활동 기록에 남습니다.
- 수량이 "부족 기준" 이하로 떨어지면 **장보기 퀘스트가 자동으로 올라옵니다.**

### <img src="web/public/sprites/scroll.svg" width="22" /> 장보기 퀘스트 — HELP WANTED

<img src="docs/images/06-quests.png" width="300" align="right" />

- 사야 할 물건을 쪽지로 붙여 두는 게시판입니다. 수량·메모·**보상**(예: 설거지 면제권)까지 적을 수 있어요.
- **내가 다녀올게요** 를 누르면 누가 맡았는지 가족 모두에게 보입니다.
- **사 왔어요!** 를 누르면 퀘스트가 완료되고, 체크만 하면 **창고 재고까지 자동으로 채워집니다.**
- 완료된 퀘스트는 "최근에 사 온 것들" 에 남아 누가 무엇을 사 왔는지 기록됩니다.

<br clear="right" />

### <img src="web/public/sprites/mailbox.svg" width="22" /> 주민 게시판 & <img src="web/public/sprites/sign.svg" width="22" /> 마을 관리소

- 게시판: 공지 / 요청 / 건의 / 자유 분류, 상단 고정, 댓글과 답글, 작성자 캐릭터 표시.
- 관리소: 내 캐릭터 8종 중 선택, 한 줄 소개, 가족 구성원 승인·권한 변경·내보내기, 마을 이름/가훈/주소/입장 코드 관리.

---

## 🔐 로그인은 이렇게 동작해요

<img src="docs/images/00-setup.png" width="260" align="right" />

이름만 입력하는 방식은 편하지만, 누구나 가족 이름을 사칭할 수 있습니다.
그래서 **"기기당 최초 1회 초대 코드 + 이후에는 이름 선택만"** 방식으로 만들었습니다.

가장 먼저 접속한 사람이 오른쪽 화면에서 마을을 만들고 이장이 됩니다.

```
처음 마을을 만든 사람  →  자동으로 이장(관리자)이 되고 입장 코드가 발급됩니다
          │
새 가족이 입장          →  이름 + 마을 입장 코드 입력
          │
          ├─ 승인 필요(기본값)  →  이장이 마을 관리소에서 승인해야 입장
          └─ 승인 불필요        →  코드만 맞으면 바로 입장
          │
그 기기에서는 이후       →  브라우저를 꺼도 로그인 유지 (기기별 세션 토큰)
```

- 입장 코드는 **이장만** 볼 수 있고, 언제든 새로 발급할 수 있습니다.
- 코드 오입력은 IP당 10분에 10회로 제한됩니다.
- 권한 구분: **이장**은 가훈·마을 이름·주소·입장 코드·구성원 관리를, **주민**은 글·재고·식단·퀘스트를 자유롭게 다룹니다.
- 모든 글·물건·식단에는 **작성자와 수정자**가 기록됩니다.

<br clear="right" />

---

## 🎨 디자인 시스템

<div align="center">
<img src="web/public/sprites/sheet.svg" width="420" alt="픽셀 스프라이트 모음" />
<br />
<sub>코드로 생성한 픽셀 스프라이트 28종 + 주민 캐릭터 8종</sub>
<br /><br />
<img src="web/public/sprites/palette.svg" width="300" alt="팔레트" />
<br />
<sub>세이지 그린 · 크림 베이지 · 우드 브라운 · 연한 옐로우</sub>
</div>

- **모든 아이콘은 외부 에셋이 아니라 코드로 그립니다.** `tools/sprites/sprites.mjs` 에 문자 그리드로 도트를 찍어 두면
  `node tools/sprites/build.mjs` 가 SVG 픽셀 아트로 변환합니다. 색만 바꿔 캐릭터 변형도 자동 생성돼요.

  ```js
  carrot: [
    '.....g..g.......',
    '....gGg.gGg.....',
    '.....koook......',
    '....kooooOk.....',
  ]
  ```

- **글꼴**: 제목·버튼은 픽셀 한글 폰트 [Galmuri](https://github.com/quiple/galmuri), 본문은 둥글고 읽기 쉬운
  [Pretendard](https://github.com/orioncactus/pretendard). 둘 다 **CDN 없이 자체 호스팅**합니다. (`npm run fonts`)
- **UI 규칙**: 3px 픽셀 테두리, 아래로 떨어지는 하드 섀도, 둥근 모서리 없음, 버튼 최소 높이 44px(터치 영역),
  모든 모달은 아래에서 올라오는 바텀 시트, 빈 화면에는 픽셀 일러스트 + 안내 문구.
- **접근성**: `prefers-reduced-motion` 존중, 탭에 `aria-label`, 포커스 표시 유지.

| 빈 창고 | 빈 우편함 | 빈 밥상 |
| :---: | :---: | :---: |
| <img src="web/public/sprites/empty_crate.svg" width="120" /> | <img src="web/public/sprites/empty_mailbox.svg" width="120" /> | <img src="web/public/sprites/empty_plate.svg" width="120" /> |

---

## 🧱 기술 구성

```
farmily/
├─ server/                 Express 5 + better-sqlite3 (ESM, 빌드 과정 없음)
│  ├─ src/schema.sql        테이블 정의 (앱 시작 시 자동 적용)
│  ├─ src/routes/           auth · members · settings · posts · meals
│  │                        items · quests · activity · places · map · home
│  ├─ src/lib/recipes.js    창고 재고 기반 집밥 추천 엔진
│  ├─ src/sse.js            실시간 동기화 허브
│  └─ test/                 node:test 통합 테스트 16개
├─ web/                    React 19 + Vite + TypeScript
│  ├─ src/pages/            Hall · Food · Storage · Board · Office · EnterVillage
│  ├─ src/components/       픽셀 UI 컴포넌트 (Panel · Sheet · Toast · Avatar …)
│  └─ src/styles/           디자인 토큰과 픽셀 UI CSS
├─ tools/                  스프라이트 생성 · 폰트 복사 · 데모 데이터 · 스크린샷
├─ deploy/                 nginx · systemd · 백업 스크립트
└─ docs/DEPLOY.md          Contabo 배포 가이드
```

| 영역 | 선택 | 이유 |
| --- | --- | --- |
| DB | SQLite (better-sqlite3) | 가족 몇 명이 쓰는 서비스에 충분하고, 백업이 **파일 하나 복사**로 끝납니다. |
| 실시간 | SSE | 양방향이 필요 없어 WebSocket보다 단순하고, nginx 설정 한 줄로 끝납니다. |
| 인증 | 기기별 세션 토큰 | 비밀번호 없이도 사칭을 막고, 브라우저를 꺼도 로그인이 유지됩니다. |
| 프론트 | React + React Query | 다른 가족이 바꾼 내용을 쉽게 다시 불러오기 위해. |

---

## 🚀 빠른 시작

```bash
git clone https://github.com/kibilotus/Farmily.git && cd Farmily
```

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
npm run dev
```

- 프론트엔드: http://localhost:5173 (API는 4000번으로 프록시)
- 서버 로그에 **마을 입장 코드**가 출력됩니다. 첫 화면에서 마을을 만들면 내가 이장이 돼요.

### 데모 데이터로 둘러보기

```bash
npm run build && npm start
```

```bash
node tools/seed.mjs http://localhost:4000
```

가족 4명, 재고 11개, 게시글 4개, 장보기 퀘스트가 들어간 마을이 만들어집니다. (빈 마을에서만 실행됩니다.)

### 주요 스크립트

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 서버 + 프론트엔드 동시 실행 |
| `npm run build` | 스프라이트 생성 → 폰트 복사 → 프론트엔드 번들 |
| `npm start` | 운영 모드 (빌드된 화면까지 서버가 서빙) |
| `npm test` | 백엔드 통합 테스트 |
| `npm run sprites` / `npm run fonts` | 픽셀 에셋 / 폰트만 다시 만들기 |
| `node tools/screenshots.mjs` | README용 모바일 스크린샷 다시 찍기 |

---

## 🗺 카카오 지도 연결

맛집 탐방 탭은 카카오 지도/로컬 API를 사용합니다. **키가 없어도 나머지 기능은 모두 동작**하고,
해당 탭에는 "지도 키가 필요해요" 안내 화면이 나옵니다.

1. [카카오 개발자 사이트](https://developers.kakao.com)에서 앱 생성
2. `.env` 에 키를 입력
   ```
   KAKAO_JS_KEY=자바스크립트_키      # 지도 렌더링 (브라우저로 전달됨)
   KAKAO_REST_KEY=REST_API_키        # 주소·장소 검색 (서버에서만 사용)
   ```
3. 카카오 콘솔 **플랫폼 → Web** 에 서비스 도메인 등록
4. 마을 관리소 → **우리 마을 위치**에서 주소 검색 후 등록

> 평점·리뷰는 카카오 로컬 API가 제공하지 않습니다. 가게 상세에서 **카카오맵 페이지 링크**로 안내합니다.

---

## 🖥 Contabo 서버 배포

Contabo VPS(Ubuntu) 기준 전체 과정은 **[docs/DEPLOY.md](docs/DEPLOY.md)** 에 정리해 두었습니다.
요약하면 이렇습니다.

```bash
git clone https://github.com/kibilotus/Farmily.git /opt/farmily && cd /opt/farmily
```

```bash
cp .env.example .env && nano .env
```

```bash
docker compose up -d --build
```

```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/farmily && sudo certbot --nginx -d village.example.com
```

- 데이터는 `./data/farmily.sqlite` 에 저장되고 컨테이너를 지워도 남습니다.
- `deploy/backup.sh` 를 cron 에 걸면 매일 새벽 백업이 쌓입니다. (14일 보관)
- nginx 설정의 `/api/stream` 블록에 있는 `proxy_buffering off;` 는 실시간 반영에 꼭 필요합니다.

---

## 🔌 API 한눈에 보기

모든 API는 `/api` 아래에 있고, 인증은 `Authorization: Bearer <토큰>` 헤더를 사용합니다.

<details>
<summary><b>엔드포인트 펼쳐 보기</b></summary>

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| `GET` | `/auth/village` | 마을 이름, 주민 목록, 최초 설정 필요 여부 (로그인 전) |
| `POST` | `/auth/setup` | 첫 사용자: 마을 만들기 (이장이 됨) |
| `POST` | `/auth/login` | 이름 + 입장 코드로 입장 / 신규 주민 생성 |
| `GET` | `/auth/me` | 내 정보 (승인 대기 상태 포함) |
| `POST` | `/auth/logout` | 이 기기 로그아웃 |
| `GET` | `/home` | 마을 회관 대시보드 데이터 한 번에 |
| `GET` `PATCH` `DELETE` | `/members`, `/members/:id` | 구성원 목록·프로필·권한·내보내기 |
| `POST` | `/members/:id/approve` | 입장 승인 (이장) |
| `GET` `PATCH` | `/settings` | 마을 이름·가훈·주소·입장 코드·승인 정책 |
| `GET` `POST` `PATCH` `DELETE` | `/posts`, `/posts/:id` | 게시글 CRUD (+ 고정) |
| `POST` | `/posts/:id/comments` | 댓글·답글 |
| `DELETE` | `/comments/:id` | 댓글 삭제 |
| `GET` `PUT` `DELETE` | `/meals` | 날짜·끼니별 식단 |
| `GET` | `/meals/suggestions` | 재고 기반 추천 메뉴 |
| `GET` `POST` `PATCH` `DELETE` | `/items`, `/items/:id` | 창고 재고 |
| `POST` | `/items/:id/consume` | 소비 기록 (+ 부족 시 퀘스트 자동 생성) |
| `GET` `POST` `PATCH` `DELETE` | `/quests`, `/quests/:id` | 장보기 퀘스트 |
| `POST` | `/quests/:id/accept` · `/complete` · `/reopen` | 맡기 / 완료(+입고) / 되돌리기 |
| `GET` | `/activity` | 마을 활동 기록 |
| `GET` `POST` `DELETE` | `/places` | 찜한 맛집 |
| `GET` | `/map/config` · `/map/address` · `/map/restaurants` | 지도 설정·주소 검색·주변 맛집 |
| `GET` | `/stream` | 실시간 변경 알림 (SSE) |
| `GET` | `/health` | 상태 확인 |

</details>

---

## 🗄 데이터 모델

```
settings ─ 마을 공통 설정(가훈·주소·입장 코드·승인 정책)
members ─┬─ sessions        기기별 로그인 세션
         ├─ posts ── comments
         ├─ meals           날짜 + 끼니 유니크
         ├─ items ──┐
         ├─ quests ─┘       재고와 퀘스트가 연결되어 완료 시 자동 입고
         ├─ activity        마을 활동 기록(최근 300건 유지)
         └─ places          찜한 맛집
```

- 모든 테이블은 `created_at` 과 작성자(`created_by` / `author_id`)를 기록하고,
  수정 가능한 테이블은 `updated_at` / `updated_by` 까지 남깁니다.
- 스키마는 서버가 켜질 때 `CREATE TABLE IF NOT EXISTS` 로 적용돼 별도 마이그레이션 명령이 없습니다.

---

## 🧪 테스트와 개발 도구

```bash
npm test
```

```
✔ 마을이 비어 있으면 setup 이 필요하다
✔ 첫 번째 사람이 마을을 만들면 이장이 된다
✔ 잘못된 입장 코드는 막힌다
✔ 새 주민은 입장 코드로 들어오고 승인 대기 상태가 된다
✔ 이장이 승인하면 바로 활동할 수 있다
✔ 구성원은 이장 전용 설정을 바꿀 수 없다
✔ 게시글과 댓글이 저장되고 작성자가 기록된다
✔ 재고를 다 쓰면 장보기 퀘스트가 자동으로 올라온다
✔ 식단을 등록하면 덮어쓰기되고 추천 메뉴가 나온다
✔ 마을 활동 기록이 쌓인다
✔ 누군가 글을 올리면 다른 화면에 실시간으로 알림이 간다
   … 총 16개 통과
```

| 도구 | 용도 |
| --- | --- |
| `tools/sprites/build.mjs` | 문자 그리드 → SVG 픽셀 아트 생성 |
| `tools/fonts.mjs` | Galmuri · Pretendard 자체 호스팅 복사 |
| `tools/seed.mjs` | 데모 가족·재고·게시글 심기 |
| `tools/screenshots.mjs` | Playwright 로 모바일 스크린샷 촬영 |

---

## 📄 라이선스

이 저장소의 코드는 MIT 라이선스입니다.

사용한 글꼴은 각각의 라이선스를 따릅니다.

- [Galmuri](https://github.com/quiple/galmuri) — SIL Open Font License 1.1
- [Pretendard](https://github.com/orioncactus/pretendard) — SIL Open Font License 1.1

지도·장소 정보는 카카오 로컬 API를 사용하며, 각 서비스의 이용약관을 따릅니다.
배달 주문 기능은 제공하지 않고 각 배달 앱으로의 이동만 지원합니다.

<div align="center">
<br />
<img src="web/public/sprites/heart.svg" width="28" />
<br />
<sub>오늘도 우리 마을은 평화롭습니다 🌾</sub>
</div>
