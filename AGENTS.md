# 기억 서재 포크 개발 지침

- 작업 대상은 `yyb02006/marinara-memory-module`이다. 원본 저장소는 비교용으로 사용한다. 작업 전 최신 main과 로컬 변경을 확인하고 다른 사람의 변경을 보존한다.
- 사용자 안내와 변경 이력은 한국어로 작성한다. 채팅, 실제 기억 파일, 키, 로컬 설정은 커밋하거나 패키지에 포함하지 않는다.
- 서버는 `memory-module/`, 화면은 `extension/runtime.js`와 `extension/ui.css`에서 수정한다. 생성된 deliverable 파일을 직접 편집하지 않는다. 서버 파일 추가 시 install.sh와 install.ps1 목록을 함께 갱신한다.
- 기존 방 데이터와 백업 호환성을 유지한다. 장면을 수정할 때 원문 출처, 수동 편집 표시, 인물·할 일·수첩 연결, 검색 및 회상 갱신을 확인한다. 저장 단축키는 포커스, 한글 조합, 중복 저장, 팝업을 점검한다.
- Node 24, Python 3 환경에서 `python3 extension/build.py` 후 `node --test --test-concurrency=4 tests/test-*.cjs`를 실행한다. Fastify 경로 검증에는 fastify 5를 설치한다. 수정한 동작에 대한 회귀 테스트를 추가하고 UI 변경은 브라우저에서도 점검한다.
- 배포 시 서버 런타임의 VERSION을 기준으로 패치·기능·호환성 변경에 맞춰 버전을 정한다. README.md와 MANUAL-KO.md를 동기화하고 CHANGELOG.md 맨 위에 새 버전 및 사용자 영향을 기록한다. 생성물도 함께 커밋한다.
- `python3 scripts/package.py`로 압축을 검증한다. 배포가 요청된 경우에만 vX.Y.Z 태그를 게시한다. 이미 발행한 버전의 태그와 파일은 덮어쓰지 않는다.

- PR에서는 빌드·테스트·ZIP 검증만 실행한다. 사용자가 배포를 요청한 경우 main의 병합 커밋 메시지를 `publish [vX.Y.Z]`로 시작하면 빌드 성공 후 해당 버전의 태그와 Release를 생성한다. 이때 태그 푸시나 수동 배포를 중복 실행하지 않는다.
