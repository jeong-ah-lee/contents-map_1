# 콘텐츠 카탈로그 & 인덱싱 (Vite + React + Tailwind)

사업/주제/대상 등 다중 분류와 자유검색, 태그, 일괄 편집, 뷰 저장, JSON 가져오기/내보내기를 지원하는 내부용 카탈로그.

## 빠른 시작
```bash
npm i   # 또는 pnpm i / yarn
npm run dev # http://localhost:5173
```

## 빌드
```bash
npm run build
npm run preview
```

## Netlify 배포
1. 이 레포를 GitHub에 푸시
2. Netlify에서 **Add new site → Import from Git** 선택
3. 레포 연결 후 Build command: `npm run build`, Publish directory: `dist`
4. `netlify.toml`가 SPA 라우팅을 처리합니다.

## 기능
- 다중 필터 및 검색
- 택소노미(분류 체계) 동적 관리
- 콘텐츠 CRUD/복제, 태그
- 일괄 편집 (선택 항목 분류/태그 적용)
- 뷰 저장/로드
- JSON 가져오기/내보내기
- 공유 모드(읽기 전용)
- 로컬스토리지 자동 저장

## 데이터
민감 데이터 없이 **브라우저 로컬스토리지**에 저장됩니다. 공유/이관은 JSON 내보내기/가져오기 기능을 사용하세요.
