/** 상세의 단일 참석 응답을 저장하며 미제출 선택은 폼 수명에만 유지합니다. */
import { Box, Grid, VStack, RadioGroup as SeedRadioGroup } from '@seed-design/react';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import {
  attendeesInfiniteQueryKey,
  detail4QueryKey,
  list5InfiniteQueryKey,
  respondMutation,
  type AfterpartyVoteRequest,
} from '@yapp-plus/api/generated';
import { ActionButton, RadioGroup, Text, Snackbar, useSnackbarAdapter } from '@yapp-plus/ui';
import { isAuthenticationError } from '@/features/auth';
import { useDiningAccess } from '../model/dining-query';
import {
  responseBody,
  responseChoice,
  responseChoices,
  responseChoiceLabel,
  responseFooter,
  responseForm,
  responseNotice,
  responseSubmit,
} from './dining-response-form.css';

/** 응답 저장 성공과 후속 재조회 실패를 구분하고 서버 마감 거절 후에는 재제출하지 않습니다. */
export function DiningResponseForm({ diningId, deadline }: { diningId: string; deadline: string }) {
  const [response, setResponse] = useState<AfterpartyVoteRequest['response']>();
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
    onSuccess: () => {
      // 저장 결과와 갱신 결과를 묶지 않아 재조회 실패 때 응답을 다시 전송하지 않습니다.
      void queryClient.invalidateQueries({ queryKey: detail4QueryKey(options) });
      void queryClient.invalidateQueries({ queryKey: list5InfiniteQueryKey(apiOptions) });
      void queryClient.invalidateQueries({ queryKey: attendeesInfiniteQueryKey(options) });
    },
  });
  const closed =
    deadlineReached || (mutation.error instanceof ApiError && mutation.error.status === 409);
  const blocked = closed || mutation.isPending || mutation.isSuccess;
  return (
    <VStack
      as="form"
      className={responseForm}
      aria-label="회식 참여 여부"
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
            onSuccess: (_data, { body }) =>
              notify(`${body.response === 'ATTENDING' ? '참석' : '불참'}으로 제출했어요`),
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
      <Box as="section" className={responseBody}>
        <RadioGroup
          label={<Text textStyle="t5Bold">회식 참여 여부</Text>}
          name="response"
          value={response ?? ''}
          disabled={blocked}
          onValueChange={(value) => {
            if (value === 'ATTENDING' || value === 'NOT_ATTENDING') {
              setResponse(value);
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
        <Text as="p" textStyle="t4Regular" className={responseNotice}>
          사전 조사 인원을 기준으로 예약해요. 참석 여부가 바뀌면 꼭 수정해 주세요.
        </Text>
      </Box>
      <Box as="footer" className={responseFooter}>
        <ActionButton
          className={responseSubmit}
          size="large"
          type="submit"
          variant="brandSolid"
          loading={mutation.isPending}
          disabled={!response || blocked}
        >
          제출하기
        </ActionButton>
      </Box>
    </VStack>
  );
}
