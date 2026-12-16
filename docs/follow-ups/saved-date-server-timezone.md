# 저장한 글 목록·상세의 저장일이 브라우저가 아니라 서버 시간대로 보인다

**Symptom**: [saved-articles spec](../specs/saved-articles/spec.md)의 가정에 따르면 저장일은 브라우저 시간대 기준입니다. 그런데 `/saved` 목록과 `/saved/[id]` 상세의 저장일은 서버에서 렌더링한 날짜가 그대로 남습니다. 결과 화면의 "12월 3일에 저장한 글입니다"는 클라이언트에서만 그려서 브라우저 시간대를 따릅니다. 그래서 서버와 브라우저의 시간대가 다르면 두 화면의 날짜가 하루 어긋날 수 있습니다.

**Observed evidence**: 2026-12-17 `code-review medium` 리뷰에서 코드를 읽어 확인했습니다. `components/saved/saved-date.tsx`는 `formatSavedDate`(로컬 시간대 getter)로 렌더링하고 `suppressHydrationWarning`을 붙입니다. React는 이 속성이 있으면 hydration 불일치 때 서버 텍스트를 그대로 둡니다. 로컬 dev 서버는 서버와 브라우저가 같은 시간대라서 재현되지 않았습니다.

**Suspected cause**: 서버 렌더링 결과를 클라이언트가 다시 계산하지 않습니다(`suppressHydrationWarning`은 경고만 끄고 값을 바꾸지 않음).

**What was tried**: 없음. 로컬 환경에서는 증상이 드러나지 않습니다.

**Proposed next step**: 서버 프로세스를 `TZ=UTC`로, 브라우저를 `Asia/Seoul`로 두고 KST 오전에 저장한 글로 재현합니다. 그다음 `SavedDate`가 hydration 뒤 브라우저 시간대로 다시 렌더링하도록 고칩니다(예: `useSyncExternalStore`의 서버 스냅샷은 비워 두고 클라이언트 스냅샷에서 포맷).
