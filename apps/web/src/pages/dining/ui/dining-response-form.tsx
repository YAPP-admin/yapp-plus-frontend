/** 상세의 단일 참석 응답을 저장하며 미제출 선택은 폼 수명에만 유지합니다. */
import { Box, Grid, HStack, VStack, RadioGroup as SeedRadioGroup } from '@seed-design/react';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import {
  attendeesInfiniteQueryKey,
  detail5QueryKey,
  list7QueryKey,
  respondMutation,
  type AfterpartyVoteRequest,
} from '@yapp-plus/api/generated';
import { ActionButton, RadioGroup, Text, Snackbar, useSnackbarAdapter } from '@yapp-plus/ui';
import type { AuthResult } from '@yapp-plus/app-bridge';
import { isAuthenticationError, nativeSessionQueryKey } from '@/features/auth';
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import { createDiningSubmittedEvent } from '../model/dining-analytics';
import { useDiningAccess } from '../model/dining-query';
import {
  responseBody,
  responseChoice,
  responseChoices,
  responseChoiceLabel,
  responseFooter,
  responseForm,
  responseNotice,
  responseNoticeIcon,
  responseSubmit,
  sheetForm,
  sheetBody,
  sheetFooter,
  sheetNotice,
} from './dining-response-form.css';

/** 초기 응답은 마운트할 때만 복사하며 재조회로 초안을 덮어쓰지 않습니다. 저장 후 화면 복귀는 호출자가 결정합니다. */
export function DiningResponseForm({
  diningId,
  deadline,
  initialResponse,
  onSubmitted,
  sheet,
}: {
  diningId: string;
  deadline: string;
  initialResponse?: AfterpartyVoteRequest['response'];
  onSubmitted?: (message: string) => void;

  /** 수정 시트에서는 상세 정보 대신 선택 그룹에 실제 뒤풀이 시작 시각을 표시합니다. */
  sheet?: { startsAt: string };
}) {
  const [response, setResponse] = useState<AfterpartyVoteRequest['response'] | undefined>(
    initialResponse,
  );
  const [deadlineReached, setDeadlineReached] = useState(() => Date.now() >= Date.parse(deadline));
  const snackbar = useSnackbarAdapter();
  const notify = (message: string) =>
    snackbar.create({
      render: () => <Snackbar message={message} actionLabel="확인" onAction={snackbar.dismiss} />,
    });
  const { apiOptions } = useDiningAccess();
  const queryClient = useQueryClient();
  const options = { ...apiOptions, path: { afterpartyId: Number(diningId) } };
  const mutation = useMutation({
    ...respondMutation(apiOptions),
    throwOnError: isAuthenticationError,
    onMutate: () => {
      const auth = queryClient.getQueryData<AuthResult>(nativeSessionQueryKey);

      return {
        userId: auth?.status === 'SIGNED_IN' ? auth.session.userId : undefined,
        isEdit: initialResponse !== undefined,
        deadline,
      };
    },
    onSuccess: (result, { body, path }, context) => {
      const auth = queryClient.getQueryData<AuthResult>(nativeSessionQueryKey);

      if (auth?.status === 'SIGNED_IN' && auth.session.userId === context?.userId) {
        captureAnalyticsEvent(
          queryClient,
          createDiningSubmittedEvent(
            path.afterpartyId,
            body.response,
            context.isEdit,
            context.deadline,
            result.respondedAt,
          ),
        );
      }

      // 저장 결과와 갱신 결과를 묶지 않아 재조회 실패 때 응답을 다시 전송하지 않습니다.
      void queryClient.invalidateQueries({ queryKey: detail5QueryKey(options) });

      // 공통 키로 홈의 OPEN 첫 페이지와 커뮤니티의 무한 목록을 함께 갱신합니다.
      void queryClient.invalidateQueries({ queryKey: list7QueryKey(apiOptions) });
      void queryClient.invalidateQueries({ queryKey: attendeesInfiniteQueryKey(options) });
    },
  });
  const closed =
    deadlineReached || (mutation.error instanceof ApiError && mutation.error.status === 409);
  const blocked = closed || mutation.isPending || mutation.isSuccess;

  return (
    <VStack
      as="form"
      className={sheet ? sheetForm : responseForm}
      aria-label="뒤풀이 참여 여부"
      onSubmit={(event) => {
        event.preventDefault();

        if (!response || blocked) {
          return;
        }

        if (Date.now() >= Date.parse(deadline)) {
          setDeadlineReached(true);
          notify('참석 조사가 마감되었어요.');

          return;
        }
        mutation.mutate(
          { ...options, body: { response } },
          {
            onSuccess: (_data, { body }) => {
              const message = `${body.response === 'ATTENDING' ? '참석' : '불참'}으로 ${initialResponse ? '수정' : '제출'}했어요`;

              if (onSubmitted) {
                onSubmitted(message);
              } else {
                notify(message);
              }
            },
            onError: (error) => {
              if (!isAuthenticationError(error)) {
                notify(
                  error instanceof ApiError && error.status === 409
                    ? '참석 조사가 마감되었어요.'
                    : '저장하지 못했어요. 선택을 확인하고 다시 제출해 주세요.',
                );
              }
            },
          },
        );
      }}
    >
      <DiningResponseFields
        response={response}
        onResponseChange={setResponse}
        initialResponse={initialResponse}
        sheet={sheet}
        blocked={blocked}
        pending={mutation.isPending}
      />
    </VStack>
  );
}

/** 실제 폼과 Storybook에서 동일한 단일 선택·안내·제출 UI를 사용합니다. */
export function DiningResponseFields({
  response,
  onResponseChange,
  initialResponse,
  sheet,
  blocked,
  pending,
}: {
  response?: AfterpartyVoteRequest['response'];
  onResponseChange: (response: AfterpartyVoteRequest['response']) => void;
  initialResponse?: AfterpartyVoteRequest['response'];
  sheet?: { startsAt: string };
  blocked: boolean;
  pending: boolean;
}) {
  return (
    <>
      <Box as="section" className={sheet ? sheetBody : responseBody}>
        <RadioGroup
          label={
            sheet ? (
              <HStack gap="x1_5" align="center">
                <Text textStyle="t4Bold" data-analytics-public>
                  뒤풀이
                </Text>
                <Text textStyle="t3Medium" color="fg.neutralSubtle">
                  {new Intl.DateTimeFormat('ko-KR', {
                    timeZone: 'Asia/Seoul',
                    hour: '2-digit',
                    minute: '2-digit',
                    hourCycle: 'h23',
                  }).format(new Date(sheet.startsAt))}
                </Text>
              </HStack>
            ) : (
              <Text textStyle="t5Bold">뒤풀이 참여 여부</Text>
            )
          }
          name="response"
          value={response ?? ''}
          disabled={blocked}
          onValueChange={(value) => {
            if (value === 'ATTENDING' || value === 'NOT_ATTENDING') {
              onResponseChange(value);
            }
          }}
        >
          <Grid columns="1fr 1fr" gap="x2_5" alignItems="center" className={responseChoices}>
            <SeedRadioGroup.Item className={responseChoice} value="NOT_ATTENDING">
              <SeedRadioGroup.ItemLabel className={responseChoiceLabel}>
                불참
              </SeedRadioGroup.ItemLabel>
              <SeedRadioGroup.ItemHiddenInput required />
            </SeedRadioGroup.Item>
            <SeedRadioGroup.Item className={responseChoice} value="ATTENDING">
              <SeedRadioGroup.ItemLabel className={responseChoiceLabel}>
                참석
              </SeedRadioGroup.ItemLabel>
              <SeedRadioGroup.ItemHiddenInput required />
            </SeedRadioGroup.Item>
          </Grid>
        </RadioGroup>
        {initialResponse ? (
          <HStack align="center" gap="x3" className={sheet ? sheetNotice : responseNotice}>
            <img
              src="/images/settlement/info.svg"
              width={16}
              height={16}
              alt=""
              className={responseNoticeIcon}
            />
            <Text as="p" textStyle="t4Regular">
              <Text as="strong" textStyle="t4Bold">
                신중하게 선택해 주세요
              </Text>{' '}
              당일 변동 시 운영진과 식당이 어려움을 겪을 수 있어요.
            </Text>
          </HStack>
        ) : (
          <Text as="p" textStyle="t4Regular" className={responseNotice}>
            사전 조사 인원을 기준으로 예약해요. 참석 여부가 바뀌면 꼭 수정해 주세요.
          </Text>
        )}
      </Box>
      <Box as="footer" className={sheet ? sheetFooter : responseFooter}>
        <ActionButton
          className={responseSubmit}
          size="large"
          type="submit"
          variant="brandSolid"
          loading={pending}
          disabled={!response || blocked}
        >
          {initialResponse ? '수정' : '제출하기'}
        </ActionButton>
      </Box>
    </>
  );
}
