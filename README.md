# AI Report Dashboard

Next.js + Tailwind CSS + TypeScript 기반 내부용 AI 보고 분석 대시보드 MVP입니다.

## 기능
- `.xlsx`, `.xls` 파일 업로드
- `날짜`, `내용`, `추가 내용` 컬럼 읽기
- OpenAI 또는 Anthropic 선택 및 사용자 API 키 입력
- AI 분석 결과를 구조화된 대시보드로 표시
- 대시보드 전체 PNG 다운로드
- 엑셀 행 순서 유지

## 실행

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:3000` 접속.

## 배포 (Vercel)
1. 이 프로젝트를 GitHub 저장소에 업로드합니다.
2. Vercel에서 해당 저장소를 Import합니다.
3. 별도 환경변수 없이 배포할 수 있습니다. 사용자가 화면에서 입력한 API 키를 분석 요청 시에만 서버로 전달합니다.
4. 배포 후 사내 사용자만 접근하도록 Vercel Deployment Protection 또는 사내 인증 계층을 추가하는 것을 권장합니다.

## 엑셀 형식
첫 번째 시트의 첫 행을 헤더로 인식합니다. 헤더명은 `날짜`, `내용`, `추가 내용`이어야 합니다.
- 날짜: 보고 발생 시각/날짜
- 내용: 상황 원문
- 추가 내용: 보충 설명 및 현장 조치 관련 원문

빈 행은 제외합니다. 원본 행 순서는 유지됩니다.

## API 키 및 개인정보
- 입력한 키를 localStorage, 쿠키, DB에 저장하지 않습니다.
- 키는 `/api/analyze` 요청 본문으로 전송되며 서버 메모리에서만 사용합니다.
- 서버 로그에 요청 본문이나 키를 기록하지 마세요.
- 내부 보고 데이터에 개인정보 또는 민감정보가 포함될 수 있으므로 승인된 AI 계정/조직 정책과 데이터 처리 기준을 먼저 확인하세요.
- 현재 MVP는 로그인/권한관리 기능이 없습니다. 실제 내부 배포 전 SSO 또는 Vercel Deployment Protection 등을 적용하세요.

## 시스템 프롬프트 변경
`src/lib/system-prompt.ts`의 `SYSTEM_PROMPT`를 수정하면 됩니다.
현재는 기본 분류/요약 프롬프트만 포함되어 있습니다.

## AI 응답 스키마
각 행에 대해 다음 필드를 반환하도록 구성했습니다.
- `category`: 구분
- `time`: 시각
- `flightRoute`: 편명/노선
- `details`: 상세 현황
- `action`: 현장 조치

상단 요약:
- `reportTime`: 보고 기준 시간
- `totalCount`: 총 건수
- `statusCounts`: 상태별 건수
- `keyIssues`: 핵심 이슈

## 참고
AI가 원문에 없는 편명, 조치, 시간 등을 임의로 만들지 않도록 프롬프트에 명시했습니다. 정보가 없으면 `미확인`으로 표시합니다.
