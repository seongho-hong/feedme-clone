# 웹 페이지 본문 추출

## Decisions

- 본문 추출과 Markdown 변환은 `defuddle`(`defuddle/node` + `linkedom`)로 합니다. 사용자가 지정한 필수 조건입니다.
- 대상 페이지가 2xx가 아닌 상태로 응답하면 변환하지 않고 "페이지를 불러오지 못했습니다" 오류로 처리합니다.
- 응답이 HTML이 아니거나 `wordCount`가 0이면 "본문을 찾지 못했습니다" 오류로 처리합니다.
- 대상 주소는 `http`·`https`만 받고, `localhost`·사설망·링크 로컬 주소로 향하는 요청은 거절합니다. 서버가 임의 URL을 대신 가져오므로 내부망 접근 통로가 되지 않게 하려는 것입니다.
- 저자·게시일 같은 메타데이터는 값이 있을 때만 보여 주고, 빈 자리나 "알 수 없음"을 남기지 않습니다.
- 요청 수 제한 같은 남용 방지는 두지 않습니다. 로컬·교육용 실행을 전제로 한 선택입니다.

## Boundaries

- 로그인이 필요한 페이지, 스크립트 실행 후에야 본문이 생기는 페이지, PDF 등 HTML이 아닌 문서는 변환 대상이 아닙니다.
- 본문 첫머리에 남는 군더더기(후원 링크 등)는 걸러 내지 않고 defuddle 결과를 그대로 씁니다.

## Why

defuddle은 HTTP 상태를 보지 않습니다. 0.19.13에서 `https://example.com/does-not-exist`(404)도 "Example Domain"이라는 제목의 정상 결과로 변환했으므로, 상태 확인을 빼면 오류 페이지가 결과처럼 보입니다. 스크립트로 그리는 페이지(excalidraw.com), 로그인 페이지(x.com/home), PDF는 모두 `wordCount` 0으로 왔기 때문에 이 값으로 "본문 없음"을 판정합니다. 실측한 7개 페이지 중 저자가 채워진 곳은 위키백과와 x.com뿐이어서, 저자가 없는 경우를 기본으로 봅니다.

## Reconsider when

- 이 서비스를 공개 URL에 배포하기 전에 남용 방지와 fetch 보강을 다시 엽니다. 남은 작업은 [convert-fetch-hardening](../follow-ups/convert-fetch-hardening.md)에 있습니다.
- defuddle이 스크립트 렌더링이나 PDF 추출을 자체 지원하게 되면 제외 범위를 다시 검토합니다.
