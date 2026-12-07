// 다음 할 일: 이야기 진행 깃발을 보고 지금 가야 할 곳을 정함.
// 메뉴 아래 줄에 글로, 위 화면 섬 지도에는 깜빡이는 표시(ow 칸)로 보여 줌.
// 순서는 실제 진행 순서와 같아야 함 (설계서 2장, 체크리스트 "길잡이").

const DG = { d1: '측량탑', d2: '기록보관소', d3: '옛 인쇄소', d4: '등대', d5: '기준점 동굴', d6: '잉크샘 요새' };

/** @returns {{text: string, ow: string|null}} */
export function currentGoal(G) {
  const f = G.flags, area = G.room && G.room.area;
  // 지금 그 던전 안이면 던전 안 할 일로
  const inDungeon = (d, outside, ow) => {
    if (area !== d) return { text: outside, ow };
    return { text: G.inv.bigkeys[d] ? `${DG[d]}: 보스 방으로!` : `${DG[d]}: 큰 열쇠 찾기`, ow };
  };
  if (!f.boss_d1) return inDungeon('d1', '서쪽 숲 너머 측량탑 꼭대기로', '1,4');
  if (!f.trial_done) return { text: '탑 꼭대기 상자를 열자', ow: '1,4' };
  if (!f.boss_d2) return inDungeon('d2', '마을 동쪽 늪을 건너 기록보관소로', '6,5');
  if (!f.act1_done) return { text: '기록보관소 밖으로 나가자', ow: '6,5' };
  if (!f.rain_done) return { text: '마을로 돌아가 할멈에게 알리자', ow: '4,6' };
  if (!f.boss_d3) return inDungeon('d3', '서쪽 붉은 절벽 굴 너머 인쇄소로', '0,2');
  if (!f.camp_done) {
    if (!f['visit_ow:2,1']) return { text: '인쇄소 앞 북쪽 길로 측량국 캠프', ow: '2,1' };
    return { text: '캠프 북쪽 큰 천막에 몰래 들어가자', ow: '3,0' };
  }
  if (!f.mira_note_done) return { text: '마을 서쪽 동네, 미라 집으로', ow: '3,6' };
  if (!f.boss_d4) return inDungeon('d4', '늪 동쪽 끝에서 북쪽, 등대곶으로', '7,3');
  if (!f.act2_done) return { text: '등대 꼭대기에서 선생님과 이야기하자', ow: '7,3' };
  if (!f.boss_d5) return inDungeon('d5', '마을 북쪽 산길 → 기준점 동굴로', '4,3');
  if (!f.fake_done) return { text: '산 정상 기준점에 서 보자', ow: '4,2' };
  if (!f.boss_d6) return inDungeon('d6', '칼데라 동쪽 잉크샘 요새로', '5,2');
  if (!f.ending_done) return { text: '잉크를 데려간 바스크를 쫓자!', ow: '5,2' };
  // 엔딩 뒤: 쓰지 않은 전리품이 있으면 대장장이
  const T = [['vine', 'up_rope'], ['scale', 'up_lamp'], ['wood', 'up_eraser'], ['feather', 'up_pen'], ['stone', 'up_sword']];
  if (T.some(([it, up]) => G.inv[it] && !f[up])) return { text: '전리품을 해변 서쪽 대장장이 둔에게', ow: '3,7' };
  return { text: '섬을 자유롭게 둘러보자', ow: null };
}
