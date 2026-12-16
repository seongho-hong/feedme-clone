# 변환 서버 fetch 보강 (DNS rebinding, 본문 크기, 예외 처리)

## 증상
`lib/convert.ts`의 대상 페이지 가져오기가 세 가지를 남겨 두었다.

1. `assertPublicHost`가 조회한 IP를 `fetch`에 고정하지 않아, 검사 뒤에 사설 IP로 풀리는 도메인(DNS rebinding)이 내부망 차단을 우회할 수 있다.
2. 응답 본문 크기에 상한이 없다(`res.text()`). 15초 안에 받을 수 있는 만큼은 모두 메모리에 올린다.
3. 깨진 `Location` 헤더(`new URL` 예외)와 defuddle 예외는 `FetchError`로 바뀌지 않아 API가 500으로 끝난다.

## 관찰한 근거
코드 리뷰(`code-review medium`)에서 읽기로 확인했다. 1번은 [content-extraction](../decisions/content-extraction.md)의 사설망 거절 규칙을 문자 그대로는 충족하므로 재현 테스트는 만들지 않았다.

## 의심 원인
`dns.lookup` 결과를 검사만 하고 연결에는 쓰지 않는다. 스트림 읽기 상한과 redirect 파싱 try/catch가 없다.

## 시도한 것
없음. 공개 배포 전 남용 방지는 [content-extraction](../decisions/content-extraction.md)의 "Reconsider when"에 남아 있다.

## 다음 단계
공개 배포 전에 undici `Agent`의 `connect.lookup`에서 사설 IP를 거부하고, 스트림 읽기 상한(예: 5MB)과 redirect·defuddle 예외 변환을 추가한다.
