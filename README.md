# 빈칸섬 (BLANK ISLE) — 1막

모든 바다 지도에 같은 자리에 비어 있는 칸이 하나 있습니다.
견습 측량사 솔이 사라진 스승을 찾아 그 빈칸의 섬으로 갑니다.

게임보이 4색으로 그린 2D 탑다운 액션 어드벤처입니다. DS처럼 위 화면은 지도, 아래 화면은 플레이 화면입니다.

**플레이 주소: https://rak-kr.github.io/blank-isle/**

## 조작

| | PC | 모바일 |
|---|---|---|
| 이동 | 방향키 / WASD | 왼쪽 방향 패드 |
| 칼 · 말 걸기 · 확인 | Z / Space / J | 칼 버튼 |
| 도구 칸 1 · 2 | X / C | X · C 버튼 |
| 메뉴 (도구 끼우기, 소리, 저장) | Enter / Esc | 메뉴 버튼 |
| 지도 메모 | 위 화면을 마우스로 그리기 | 위 화면을 손가락으로 그리기 |

위 화면 오른쪽 위 단추: 등불(얻은 뒤, 지도를 문질러 숨은 글씨 찾기) / 펜 / 지움(지우개) / 비움(두 번 누르면 그 지도의 메모 전체 삭제)

## 지금 들어 있는 범위 (1막)

프롤로그(대륙의 작업실, 배) → 마을 → 숲 → 던전 1 "옛 측량탑" → 보스 "덩굴갑옷 멧돼지"
→ 안개 늪(측량국 감찰관 첫 만남) → 던전 2 "가라앉은 기록보관소"(11방, 등불) → 보스 "책벌레 여왕" → 1막 끝.

동료 잉크가 할 수 있는 일
- 늪에서 "잉크 보내기"를 배우면 도구 칸에 끼워 쓸 수 있습니다. 바라보는 쪽으로 뛰어가 갈대·책장 구멍을 지나가고, 발판을 밟고, 작은 물건을 물어 옵니다. 물과 구덩이는 싫어해서 그 앞에서 멈춥니다.
- 어두운 방에서 희미하게 빛납니다. 앞으로 보내면 길을 비춰 줍니다.
- 근처에 숨은 상자가 있으면 머리 위에 "!"를 띄웁니다. 그 자리로 보내면 찾아냅니다.
- 물가에서는 솔 머리 위로 올라탑니다. 측량국 사람 앞에서는 떨면서 숨습니다.
- 가끔 위 화면 지도에 직접 끄적여서 하고 싶은 말을 합니다.

진행은 화면을 넘어갈 때마다 브라우저에 자동 저장되고, 제목 화면에서 "이어하기"로 이어집니다.

## 파일 구조

```
index.html            두 화면과 터치 버튼
css/style.css
fonts/                Galmuri 도트 글꼴 (SIL OFL, Galmuri-OFL.md)
js/main.js            시작점, 고정 간격 루프
js/game.js            게임 흐름: 방 이동, 생성, 그리기, 상태 표시줄, 메뉴, 저장
js/core/              palette(4색 변환) screens input text audio(4채널 흉내) music(곡 데이터) fx(pixelfx 포장) save
js/gfx/sprites.js     모든 도트 그림 (코드로 찍음)
js/world/             tiles(타일 성질) world(방·충돌·그리기) light(어두운 방) bayer(점 격자) rooms/(섬, 실내, 던전 1·2 데이터)
js/actors/            player ink(동료) enemies boss_boar boss_queen objects entity
js/items/             rope(측량 줄) lamp(등불)
js/map/topscreen.js   위 화면 지도와 메모
js/story/             dialog(대사창) events(장면·대사·아이템)
js/vendor/pixelfx/    효과 라이브러리 (MIT, LICENSE·NOTICE 포함)
```

- 방 배치를 바꾸려면 `js/world/rooms/` 의 글자 지도만 고치면 됩니다 (글자 뜻은 `js/world/tiles.js`).
- 대사는 `js/story/events.js` 에 모여 있습니다.
- 곡은 `js/core/music.js` 에 음표 글자로 적혀 있습니다.

## 사용한 것

- 효과: [pixelfx](https://github.com/patch-gg/pixelfx) (MIT) — 적 쓰러짐 연기, 맞을 때 번쩍임, 비밀 열림 효과
- 글꼴: [Galmuri](https://github.com/quiple/galmuri) (SIL Open Font License 1.1)
- 그림·곡·효과음은 모두 이 게임을 위해 코드로 새로 만들었습니다.
