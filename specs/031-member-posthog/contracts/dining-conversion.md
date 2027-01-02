# 뒤풀이 배너와 경로별 최초 제출률

[YAP-157](https://linear.app/yappplus/issue/YAP-157) · [이벤트 계약](events.md) · [집계 기준](../data-model.md)

PostHog SQL 편집기에서 `{filters}`에 최근 30일과 테스트 계정 제외를 설정한다. 운영 이벤트만 사용하며 모든 단계는 조회 기간 안에 있어야 한다. 같은 회원·뒤풀이 조합은 각 지표에서 한 번만 센다.

- `banner_click`은 노출 후 클릭, `banner_submit`은 노출 → 클릭 → 홈 상세 → 최초 제출 순서를 만족한 비율이다. 분모는 전체 노출 조합이다.
- `unanswered_click`과 `unanswered_submit`은 노출과 클릭 모두 미응답으로 확인된 이벤트만 사용한다. 분모는 미응답 노출 조합이다.
- `home_banner`와 `community_list`의 분모는 해당 경로에서 응답 가능한 미응답 상세를 본 조합이다. 두 경로를 모두 봤어도 최초 제출 직전 30분 이내의 마지막 상세 한 곳에만 귀속한다.
- 출처가 없거나 응답할 수 없거나 이미 응답한 상세도 마지막 시각 판정에 포함한다. 마지막 시각에 서로 다른 경로가 겹치면 귀속하지 않는다. 분모가 없으면 비율은 NULL이다.

```sql
WITH input_rows AS (
  SELECT person_id AS member, toString(properties.dining_id) AS dining, timestamp AS ts,
    event AS action, toString(properties.has_responded) = 'false' AS unanswered,
    if(toString(properties.can_respond) = 'true' AND unanswered,
       coalesce(toString(properties.source), ''), '') AS route,
    toString(properties.is_edit) = 'false' AS initial
  FROM events
  WHERE {filters} AND properties.environment = 'production'
    AND person_id IS NOT NULL AND properties.dining_id IS NOT NULL AND dining != ''
    AND event IN ('dining_banner_viewed', 'dining_banner_clicked', 'dining_viewed', 'dining_rsvp_submitted')
),
grouped AS (
  SELECT member, dining,
    minIf(ts, action = 'dining_banner_viewed') AS seen,
    minIf(ts, action = 'dining_banner_viewed' AND unanswered) AS pending_seen,
    groupArrayIf(ts, action = 'dining_banner_clicked') AS taps,
    groupArrayIf(ts, action = 'dining_banner_clicked' AND unanswered) AS pending_taps,
    groupArrayIf((ts, route), action = 'dining_viewed') AS views,
    minIf(ts, action = 'dining_rsvp_submitted' AND initial) AS submitted
  FROM input_rows GROUP BY member, dining
), attributed AS (
  SELECT *,
    arrayMax(arrayMap(d -> d.1, arrayFilter(d -> d.1 < submitted, views))) AS last_view,
    arrayDistinct(arrayMap(d -> d.2, arrayFilter(d -> d.1 = last_view, views))) AS routes,
    if(length(routes) = 1 AND submitted <= last_view + INTERVAL 30 MINUTE, routes[1], '') AS credit
  FROM grouped
), totals AS (
  SELECT arrayJoin([
    ('banner_click', countIf(seen > 0), countIf(seen > 0 AND arrayExists(t -> t > seen, taps))),
    ('banner_submit', countIf(seen > 0), countIf(seen > 0 AND credit = 'home_banner'
      AND arrayExists(t -> t > seen AND t < last_view, taps))),
    ('unanswered_click', countIf(pending_seen > 0), countIf(pending_seen > 0
      AND arrayExists(t -> t > pending_seen, pending_taps))),
    ('unanswered_submit', countIf(pending_seen > 0), countIf(pending_seen > 0 AND credit = 'home_banner'
      AND arrayExists(t -> t > pending_seen AND t < last_view, pending_taps))),
    ('home_banner', countIf(arrayExists(d -> d.2 = 'home_banner', views)), countIf(credit = 'home_banner')),
    ('community_list', countIf(arrayExists(d -> d.2 = 'community_list', views)), countIf(credit = 'community_list'))
  ]) AS m
  FROM attributed
)
SELECT m.1 AS metric, m.2 AS denominator, m.3 AS converted, round(100.0 * m.3 / nullIf(m.2, 0), 1) AS percent
FROM totals
```

## 합성 입력 검증

위 쿼리의 첫 줄부터 `grouped AS` 직전까지를 아래 코드로 교체한다. 각 행은 (가상 회원, 뒤풀이, 경과 초, 행동)이다.
V·C는 미응답 배너 노출·클릭, V?·C?는 응답 여부 미상이다. H·L은 홈·목록의 유효 상세, X·B·A는 각각 출처 미상·응답 불가·기응답 상세다. S는 최초 제출, E는 수정이다.

```sql
WITH input_rows AS (
  SELECT r.1 AS member, r.2 AS dining, toDateTime('2026-12-01 00:00:00') + toIntervalSecond(r.3) AS ts,
    multiIf(r.4 IN ('V','V?'), 'dining_banner_viewed', r.4 IN ('C','C?'), 'dining_banner_clicked',
      r.4 IN ('S','E'), 'dining_rsvp_submitted', 'dining_viewed') AS action,
    r.4 IN ('V','C') AS unanswered, r.4 = 'S' AS initial,
    multiIf(r.4 = 'H', 'home_banner', r.4 = 'L', 'community_list', '') AS route
  FROM (SELECT arrayJoin([
    (1,1,1,'V'), (1,1,2,'C'), (1,1,3,'H'), (1,1,1803,'S'), (1,1,1804,'E'), (1,1,1805,'H'), (1,1,1806,'S'),
    (2,1,1,'V?'), (2,1,2,'C?'), (2,1,3,'H'), (2,1,4,'S'),
    (3,1,1,'V'), (3,1,2,'C'), (3,1,3,'H'), (3,1,4,'L'), (3,1,5,'L'), (3,1,6,'S'),
    (4,1,1,'L'), (4,1,2,'X'), (4,1,3,'S'), (5,1,1,'L'), (5,1,1802,'S'),
    (6,1,1,'H'), (6,1,2,'E'), (6,2,3,'S'), (7,1,4,'S'), (8,1,1,'C'), (8,1,2,'V'),
    (9,1,1,'H'), (9,1,2,'B'), (9,1,3,'S'), (10,1,1,'L'), (10,1,2,'A'), (10,1,3,'S')
  ]) AS r)
),
```

| 지표              | 분모 | 전환 | 비율(%) |
| ----------------- | ---: | ---: | ------: |
| banner_click      |    4 |    3 |    75.0 |
| banner_submit     |    4 |    2 |    50.0 |
| unanswered_click  |    3 |    2 |    66.7 |
| unanswered_submit |    3 |    1 |    33.3 |
| home_banner       |    5 |    2 |    40.0 |
| community_list    |    4 |    1 |    25.0 |

회원 1은 정확히 30분이고 중복 제출을 무시한다. 회원 3은 목록에만 귀속하며 4·9·10은 이전 경로에 귀속하지 않는다. 회원 5는 30분 초과다. 6·7은 다른 뒤풀이 또는 다른 회원의 제출이고 8은 노출 전 클릭이다.
원래 쿼리의 `{filters}`를 `0`으로 바꿔 실행하면 여섯 행 모두 분모·전환은 0, 비율은 NULL이어야 한다.
