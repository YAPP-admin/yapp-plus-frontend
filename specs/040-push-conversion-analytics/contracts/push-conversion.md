# 푸시 유형별 도달과 24시간 전환

[YAP-161](https://linear.app/yappplus/issue/YAP-161) · [운영 프로젝트](https://us.posthog.com/project/796826/dashboard/2467972) · [이벤트 계약](events.md)

PostHog SQL 편집기에서 각 쿼리를 따로 실행한다. `{filters}`에 최근 30일~현재, 이벤트 속성 `environment=production`, 테스트 계정 제외를 설정한다. 종료 시점은 현재로 유지한다. 과거 특정 기간을 분석하려면 마지막 열기 이후 24시간까지 원본을 읽고 최종 집계에서 열기 기간을 제한한다.

## 유형별 열기와 실제 도달

기간 내 이벤트 건수다. 미분류에는 유형이 없는 구버전 앱과 일반 알림이 섞일 수 있다. 정산 알림의 알림함 도달은 `alerts_views`에만 포함한다. 처리 식별자를 수집하지 않으므로 열기와 도달을 일대일로 연결하지 않는다. 기간 경계를 걸치는 도달도 있어 두 건수의 비율을 전환율로 쓰지 않는다.

```sql
SELECT
  coalesce(nullIf(toString(properties.notification_type), ''), '미분류') AS source_type,
  properties.settlement_kind AS settlement_kind, properties.reminder_kind AS reminder_kind,
  countIf(event = 'notification_opened') AS opens,
  countIf(event = 'notification_destination_viewed' AND properties.destination = 'notice_detail') AS notice_views,
  countIf(event = 'notification_destination_viewed' AND properties.destination = 'alerts') AS alerts_views
FROM events
WHERE {filters} AND properties.channel = 'push'
  AND event IN ('notification_opened', 'notification_destination_viewed')
GROUP BY source_type, settlement_kind, reminder_kind
ORDER BY opens DESC
LIMIT 100
```

## 같은 회원과 대상의 마지막 열기

분모는 관찰 기간 24시간을 채운 열기 건수다. 분자는 해당 열기 직후 같은 회원·대상에서 다음 사건이 24시간 이내의 행동인 건수다. 공지는 확인 버튼 클릭, 정산은 송금 완료 표시 성공을 사용한다. 다른 경로로 화면을 찾아간 행동도 포함한다.

- 공지와 정산의 ID 공간은 구분한다. 정산 요청과 미송금은 한 순서로 정렬한 뒤 집계할 때만 나눈다. 대상 문자열은 그대로 비교한다.
- 다음 사건이 새 열기라면 앞선 열기는 전환되지 않는다. 최근 24시간의 열기와 새 정산 종류도 정렬에 포함해 이전 열기에 잘못 귀속되지 않게 한다. 행동이 반복돼도 첫 건만 센다.
- 같은 시각에는 행동을 열기보다 먼저 정렬해 직후 조건을 지킨다. 열기끼리 시각이 같으면 PostHog 이벤트 UUID 순으로 결정하며 실제 탭 순서는 알 수 없다.

```sql
WITH raw AS (
  SELECT timestamp AS ts, toString(uuid) AS tie, person_id AS who, event AS action,
    toString(properties.notification_type) AS source_type,
    toString(properties.settlement_kind) AS subtype,
    toString(properties.notice_id) AS notice, toString(properties.settlement_id) AS settlement
  FROM events
  WHERE {filters} AND timestamp <= now()
    AND ((event = 'notification_opened' AND properties.channel = 'push')
      OR event IN ('notice_read_confirmed', 'settlement_marked_paid'))
), targets AS (
  SELECT ts, tie, who, action = 'notification_opened' AS is_open,
    if(is_open, source_type, if(action = 'notice_read_confirmed', 'POST', 'SETTLEMENT')) AS family,
    if(family = 'POST', notice, settlement) AS target,
    if(family = 'POST', 'POST', subtype) AS kind
  FROM raw
), ordered AS (
  SELECT ts, is_open, family, kind,
    leadInFrame(is_open, 1, 1) OVER w AS next_open,
    leadInFrame(ts, 1, ts) OVER w AS next_ts
  FROM targets
  WHERE family IN ('POST', 'SETTLEMENT') AND target IS NOT NULL AND target != ''
  WINDOW w AS (PARTITION BY who, family, target ORDER BY ts, is_open, tie
    ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING)
)
SELECT kind, count() AS opens,
  countIf(next_open = 0 AND next_ts > ts AND next_ts <= ts + INTERVAL 24 HOUR) AS converted,
  round(100.0 * converted / opens, 1) AS conversion_percent
FROM ordered
WHERE is_open AND ts <= now() - INTERVAL 24 HOUR
  AND (family = 'POST' OR kind IN ('CREATED', 'REMINDER'))
GROUP BY kind
ORDER BY kind
LIMIT 100
```

## 검증 결과

2026-12-15 KST에 PostHog MCP로 두 쿼리를 실행했다. 배포 전 최근 30일 운영 푸시 열기 60건 모두 유형과 대상 ID가 없었다. 공지 확인 15건과 송금 완료 표시 10건에는 각각 대상 ID가 있었다. 신규 도달 이벤트와 정산·세션 구분 속성은 아직 운영 이벤트 목록에 없다. **전환 쿼리는 결과 행이 없어 운영 전환율을 산출할 수 없었다.** 배포 후 실기기 수신과 운영 이벤트를 확인하고 24시간이 지난 열기로 재검증한다.

### 예시 데이터로 재현

두 번째 쿼리의 첫 부분인 `WITH raw AS (...)`만 아래로 교체하고 `, targets AS`부터 그대로 실행한다. 각 행은 현재로부터 지난 초, 가상 회원, 사건, 대상 순서다. 운영 이벤트를 생성하지 않는다.

```sql
WITH raw AS (
  SELECT now() - toIntervalSecond(r.1) AS ts, toString(r) AS tie, r.2 AS who,
    multiIf(r.3 = 'read', 'notice_read_confirmed', r.3 = 'paid', 'settlement_marked_paid',
      'notification_opened') AS action,
    if(r.3 = 'POST', 'POST', 'SETTLEMENT') AS source_type,
    r.3 AS subtype, r.4 AS notice, r.4 AS settlement
  FROM (SELECT arrayJoin([
    (180000, 1, 'CREATED', 'a'), (170000, 1, 'REMINDER', 'a'),
    (160000, 1, 'paid', 'a'), (150000, 1, 'paid', 'a'),
    (180000, 2, 'CREATED', 'a'), (160000, 2, 'paid', 'b'),
    (180000, 3, 'POST', 'c'), (93600, 3, 'read', 'c'),
    (180000, 4, 'POST', 'c'), (93599, 4, 'read', 'c'),
    (90000, 5, 'CREATED', 'd'), (80000, 5, 'REMINDER', 'd'), (70000, 5, 'paid', 'd'),
    (180000, 6, 'CREATED', 'e'), (170000, 6, 'paid', 'e'),
    (180000, 7, 'POST', ''), (170000, 7, 'read', ''),
    (180000, 8, 'POST', 'f'), (170000, 8, 'paid', 'f'),
    (180000, 9, 'POST', 'g'), (180000, 9, 'read', 'g'),
    (180000, 10, 'REMINDER', 'h'), (170000, 11, 'paid', 'h')
  ]) AS r)
)
```

| 유형     | 열기 | 전환 | 예시 전환율 |
| -------- | ---: | ---: | ----------: |
| CREATED  |    4 |    1 |         25% |
| REMINDER |    2 |    1 |         50% |
| POST     |    4 |    1 |         25% |

PostHog 실행 결과가 위 기대값과 일치했다. 회원 1의 반복 송금은 미송금에 한 번만 귀속됐다. 회원 3은 정확히 24시간으로 포함됐고 회원 4는 1초 초과로 제외됐다. 회원 5의 최신 열기는 관찰 중이므로 이전 요청에도 전환을 주지 않았다. 회원 6은 요청 전환에 포함됐다. 대상 불일치·누락, 다른 종류, 동시각 행동, 다른 회원은 전환에서 제외됐다.
