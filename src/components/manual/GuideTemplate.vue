<template>
  <section class="guide">
    <h2>템플릿 만들기</h2>
    <p class="guide-lead">지도 화면에서 다섯 단계면 끝나요. 고른 설정은 브라우저에 저장돼 다음에 들어와도 그대로예요.</p>

    <ol class="guide-steps">
      <li>
        <strong>위치 찾기</strong>
        왼쪽 위 <strong>장소 검색</strong>에 주소나 장소 이름을 넣고 '검색하기'를 누르거나, 지도를 끌어서 원하는 곳으로 옮겨요.
      </li>
      <li>
        <strong>중심 지점 클릭</strong>
        지도를 <strong>왼쪽 클릭</strong>하면 그 지점이 이미지의 중심이 되고, <span class="pink">분홍색 사각형</span>으로 캡처될 범위가 표시돼요.
        지도 아래에 그 지점의 주소가 나와요. 오른쪽 클릭하면 사각형이 지워져요.
        PC 화면에서는 지도 오른쪽 아래에 <strong>이 범위 공공자료</strong> 칸이 열려요. 같은 범위의 수치지도 도엽번호와 지적도·건물 파일, 토지이음 바로가기를 모아 뒀어요(구글 지도를 고르면 숨겨요).
      </li>
      <li>
        <strong>반경 고르기</strong>
        1km · 2km · 5km · 10km 중에서 골라요. 반경이 넓을수록 한 화면에 넓은 땅이 담기는 대신 세밀함은 줄어요
        (카카오 기준 1km는 1픽셀에 약 0.5m, 10km는 약 4m).
      </li>
      <li>
        <strong>지도 종류 · 출력 회사 고르기</strong>
        지도 종류는 <strong>일반</strong>(도로·기호 지도), <strong>위성</strong>(사진만), <strong>하이브리드</strong>(사진 + 지명) 중에서,
        출력 회사는 <strong>네이버 · 카카오 · 구글</strong> 중에서 골라요. 회사마다 위성 사진을 찍은 시기와 지명 표기가 달라요.
      </li>
      <li>
        <strong>템플릿 제작</strong>
        오른쪽 아래 초록색 <strong>템플릿 제작</strong> 버튼을 누르면 새 탭이 열리고 지도가 점점 커지며 그려져요.
        다 그려질 때까지 몇 초에서 수십 초가 걸려요. 다 그려지면 그 화면을 활용하시면 돼요. 브라우저 기능으로 화면을 담는 방법은 <strong>캡처·저장</strong> 탭에 정리해 두었어요.
      </li>
    </ol>

    <p class="guide-note">
      도시소식을 켜 둔 동안에는 지도를 클릭해도 캡처 범위가 바뀌지 않아요. 템플릿을 만들 땐 도시소식을 꺼 주세요.
    </p>
  </section>
</template>

<script>
export default {
  name: 'GuideTemplate'
}
</script>

<style scoped>
.pink {
  color: #d81b9c;
  font-weight: 700;
}
</style>
