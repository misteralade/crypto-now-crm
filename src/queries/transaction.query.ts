import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMatchRoute } from '@tanstack/react-router'
import { toast } from 'react-toastify'
import { useSelector } from "react-redux";
import { ROUTES } from "../util/constants.util.ts";
import { transactionServiceApi } from '../api/transaction.api'
import { store  } from '../store'
import { QUERY_KEYS } from './querries.keys'
import type {RootState} from '../store';
import type { TimelineFilter } from '../types/global.types';
import type { UpdateTransactionStatusRequestType } from '../schemas/transaction.schema';
import type {
  AxiosServerError,
  AdminRetryPendingPayoutsResponse,
  AdminRetryDepositConfirmationResponse,
  AdminForceTriggerPayoutResponse,
  SearchTransactionsResponse,
  UsersWithTopTransactionVolume,
  WeeklyTransactionVolumeTrend,
} from '../types/response.payload.types'

type UseTransactionQueryOptions = {
  adminStatsTimeline?: TimelineFilter;
  sessionId?: string;
}

export const useTransactionQuery = (options?: UseTransactionQueryOptions) => {
  const queryClient = useQueryClient()
  const matchRoute = useMatchRoute()
  const searchTransaction = useSelector((state: RootState) => state.transactionManagement.search.transactions);
  const dashboardTimelineFilter = useSelector(
    (state: RootState) => state.dashboard.timelineFilter,
  );
  const reduxTransactionSessionId = useSelector(
    (state: RootState) => state.transactionManagement.details.transactionSessionId,
  );
  const activeSessionId = options?.sessionId || reduxTransactionSessionId;
  const adminStatsTimeline = options?.adminStatsTimeline ?? 'all';

  const { data: transactionVolume, isLoading: loadingTransactionVolume } = useQuery({
      queryKey: [
        QUERY_KEYS.TRANSACTION.GET_WEEKLY_TRANSACTION_VOLUME,
        dashboardTimelineFilter,
      ],
      queryFn: async () => {
        const timeline = dashboardTimelineFilter
        if (!timeline) return null

        const { data, success } =
          await transactionServiceApi.getTransactionVolume({ timeline })

        if (success) {
          return data
        }

        return null
      },
      enabled: !!dashboardTimelineFilter,
    });

  const { data: weeklyTransactionCount, isLoading: loadingWeeklyTransactionCount } = useQuery({
    queryKey: [
      QUERY_KEYS.TRANSACTION.GET_WEEKLY_TRANSACTION_COUNT,
      dashboardTimelineFilter,
    ],
    queryFn: async () => {
      const timeline = dashboardTimelineFilter
      if (!timeline) return null

      const { data, success } =
        await transactionServiceApi.getTransactionCount({ timeline })

      if (success) {
        return data
      }

      return null
    },
    enabled: !!dashboardTimelineFilter,
  });

  const { data: transactionVolumeTrend, isLoading: loadingTransactionVolumeTrend } = useQuery({
    queryKey: [
      QUERY_KEYS.TRANSACTION.GET_TRANSACTION_VOLUME_TREND,
      dashboardTimelineFilter,
    ],
    queryFn: async () => {
      const timeline = dashboardTimelineFilter
      if (!timeline) return [] as Array<WeeklyTransactionVolumeTrend>

      const { data, success } =
        await transactionServiceApi.getTransactionVolumeTrend({ timeline })
      if (success) return data as Array<WeeklyTransactionVolumeTrend>
      return [] as Array<WeeklyTransactionVolumeTrend>
    },
    enabled: !!dashboardTimelineFilter,
  });

  const { data: usersWithTopTransactionVolume, isLoading: loadingUsersWithTopTransactionVolume } = useQuery({
    queryKey: [
      QUERY_KEYS.TRANSACTION.GET_USERS_WITH_TOP_TRANSACTION_VOLUME,
      dashboardTimelineFilter,
    ],
    queryFn: async () => {
      const timeline = dashboardTimelineFilter
      if (!timeline) return [] as Array<UsersWithTopTransactionVolume>

      const { data, success } =
        await transactionServiceApi.getUsersWithTopTransactionVolume({
          timeline,
        })
      if (success) return data as Array<UsersWithTopTransactionVolume>
      return [] as Array<UsersWithTopTransactionVolume>
    },
    enabled: !!dashboardTimelineFilter,
  });

  const { data: transactionTypeByPercentage, isLoading: loadingTransactionTypeByPercentage } = useQuery({
    queryKey: [
      QUERY_KEYS.TRANSACTION.GET_TRANSACTION_TYPE_BY_PERCENTAGE,
      dashboardTimelineFilter,
    ],
    queryFn: async () => {
      const timeline = dashboardTimelineFilter
      if (!timeline) return null

      const { data, success } =
        await transactionServiceApi.getTransactionTypeByPercentage({ timeline })
      if (success) return data
      return null
    },
    enabled: !!dashboardTimelineFilter,
  });

  const { data: adminTransactionStats, isLoading: loadingAdminTransactionStats } = useQuery({
    queryKey: [
      'GET_ADMIN_TRANSACTION_STATS',
      adminStatsTimeline,
    ],
    queryFn: async () => {
      const timeline = adminStatsTimeline.toUpperCase()
      const { data, success } = await transactionServiceApi.getAdminTransactionStats({ timeline })
      if (success) return data
      return null
    },
    enabled: !!(matchRoute({ to: ROUTES.TRANSACTIONS }) || matchRoute({ to: ROUTES.DASHBOARD })),
  })

  // Aliases expected by consumers
  const transactionCount = weeklyTransactionCount
  const loadingTransactionCount = loadingWeeklyTransactionCount

  const { data: searchTransactions, isLoading: loadingSearchTransactions, isFetching: fetchingSearchTransactions, refetch: refetchSearchTransactions } = useQuery({
    queryKey: [QUERY_KEYS.TRANSACTION.SEARCH_TRANSACTIONS, searchTransaction],
    queryFn: async () => {
      const payload = (store.getState() as RootState).transactionManagement.search.transactions
      if (!payload) return null;

      const { data, success } = await transactionServiceApi.searchTransactions(payload);

      if (success) {
        return data;
      }

      return null;
    },
    enabled: !!(matchRoute({ to: ROUTES.TRANSACTIONS }) || matchRoute({ to: ROUTES.USERS_DETAILS })) && !!searchTransaction,
  });

  const { data: transactionDetail, isLoading: loadingTransactionDetails, refetch: refetchTransactionDetail } = useQuery({
      queryKey: [
        QUERY_KEYS.TRANSACTION.GET_TRANSACTION_DETAILS,
        (store.getState() as RootState).transactionManagement.details
          .transactionSessionId,
      ],
      queryFn: async () => {
        const sessionId = (store.getState() as RootState).transactionManagement
          .details.transactionSessionId

        if (!sessionId) return null

        const { data, success } =
          await transactionServiceApi.adminGetTransactionDetails(sessionId)

        if (success) {
          return data as SearchTransactionsResponse | undefined
        }

        return null
      },
      enabled:
        !!matchRoute({ to: ROUTES.TRANSACTIONS }) &&
        !!(store.getState() as RootState).transactionManagement.details
          .transactionSessionId,
    });
  
  const { data: transactionInfo, isLoading: loadingTransactionInfo, refetch: refetchTransactionInfo } = useQuery({
    queryKey: [QUERY_KEYS.TRANSACTION.GET_TRANSACTION_DETAILS_PAGE, activeSessionId],
    queryFn: async () => {
      if (!activeSessionId) return null
      
      const { data, success } = await transactionServiceApi.adminGetTransactionDetails(activeSessionId)
      
      if (success) {
        return data
      }
      
      return null
    },
    enabled: !!activeSessionId,
  })

  const adminUpdateTransactionMutation = useMutation({
    mutationFn: async (override?: { sessionId: string; payload: UpdateTransactionStatusRequestType }) => {
      toast.loading('Updating transaction status...')
      const sessionId = (store.getState() as RootState).transactionManagement
        .details.transactionSessionId
      const updatePayload = (store.getState() as RootState)
        .transactionManagement.details.update

      const transactionSessionId = override?.sessionId || sessionId
      const transactionUpdatePayload = override?.payload || updatePayload
      if (!transactionSessionId || !transactionUpdatePayload) {
        toast.dismiss()
        return null
      }

      const { success, message } =
        await transactionServiceApi.adminUpdateTransactionStatusAndAdminNotes(
          transactionSessionId,
          transactionUpdatePayload,
        )

      return { success, message }
    },
    onSuccess: (response) => {
      toast.dismiss()
      if (!response) {
        toast.error('No transaction update payload was provided')
        return
      }

      const { message } = response
      if (response.success) {
        toast.success(response.message)
        queryClient.invalidateQueries({
          queryKey: [QUERY_KEYS.TRANSACTION.SEARCH_TRANSACTIONS],
        })
        queryClient.invalidateQueries({
          queryKey: [QUERY_KEYS.TRANSACTION.GET_TRANSACTION_DETAILS],
        })
        queryClient.invalidateQueries({
          queryKey: [QUERY_KEYS.TRANSACTION.GET_TRANSACTION_DETAILS_PAGE],
        })
      } else {
        toast.error(message)
      }
    },
    onError: (error: AxiosServerError) => {
      const { response } = error
      toast.dismiss()
      toast.error(response?.data.error.message)
    },
  })

  const adminUploadTransactionReceiptMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      toast.loading('Uploading transaction receipt...')
      const sessionId = (store.getState() as RootState).transactionManagement.details.transactionSessionId
      
      if (!sessionId) {
        toast.dismiss()
        throw new Error('Transaction session ID is required')
      }
      
      const { data } =
        await transactionServiceApi.adminUploadTransactionReceipt(formData, sessionId)
      return { url: data.url, signedUrl: data.signedUrl }
    },
    onError: (error: AxiosServerError) => {
      const { response } = error
      toast.dismiss()
      toast.error(response?.data.error.message || 'Failed to upload transaction reciept.')
    },
    onSuccess: (result: { url: string; signedUrl: string } | undefined) => {
      toast.dismiss()
      toast.success('Successfully uploaded transaction receipt')
      return result
    },
  })

  const adminLockTransactionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      const { success, data } = await transactionServiceApi.adminLockTransaction(sessionId)
      return { success, data }
    },
    onError: (error: AxiosServerError) => {
      // Error handling will be done in the component
      throw error
    },
  })

  const adminRetryPendingPayoutsMutation = useMutation({
    mutationFn: async (params?: { sessionId?: string; forceProceed?: boolean }) => {
      toast.loading('Processing payout retries...')
      const { data, success, message } = await transactionServiceApi.adminRetryPendingPayouts(
        params?.sessionId,
        params?.forceProceed === true,
      )
      return { success, message, data }
    },
    onSuccess: async (
      res: {
        success: boolean
        message: string
        data: AdminRetryPendingPayoutsResponse
      },
      variables,
    ) => {
      toast.dismiss()
      if (res?.success) {
        const warnings = res.data?.warnings || []
        const requiresConfirmation =
          res.data?.requiresConfirmation === true && variables?.forceProceed !== true

        if (requiresConfirmation) {
          const warningMessage = warnings.join('\n')
          toast.warning(warnings[0] || res.message)
          const confirmed = window.confirm(
            `${warningMessage || res.message}\n\nProceed anyway?`,
          )

          if (confirmed) {
            await adminRetryPendingPayoutsMutation.mutateAsync({
              sessionId: variables?.sessionId,
              forceProceed: true,
            })
            return
          }

          return
        }

        if (warnings.length > 0) {
          toast.warning(warnings[0])
        }
        toast.success(res.message)

        queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.TRANSACTION.SEARCH_TRANSACTIONS] })
        queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.TRANSACTION.GET_TRANSACTION_DETAILS] })
        queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.TRANSACTION.GET_TRANSACTION_DETAILS_PAGE] })
        queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.USER.GET_WEEKLY_USER_STATS_SUMMARY] })
      } else {
        toast.error(res?.message || 'Failed to retry payouts')
      }
    },
    onError: (error: AxiosServerError) => {
      toast.dismiss()
      toast.error(error.response?.data.error.message || 'An unexpected error occurred')
    },
  })

  const adminRetryDepositConfirmationMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      toast.loading('Retrying deposit confirmation...')
      const { data, success, message } =
        await transactionServiceApi.adminRetryDepositConfirmation(sessionId)
      return { success, message, data }
    },
    onSuccess: async (
      res: {
        success: boolean
        message: string
        data: AdminRetryDepositConfirmationResponse
      },
    ) => {
      toast.dismiss()
      if (res?.success) {
        toast.success(res.message)
        await queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.TRANSACTION.SEARCH_TRANSACTIONS] })
        await queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.TRANSACTION.GET_TRANSACTION_DETAILS] })
        await queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.TRANSACTION.GET_TRANSACTION_DETAILS_PAGE] })
      } else {
        toast.error(res?.message || 'Failed to retry confirmation')
      }
    },
    onError: (error: AxiosServerError) => {
      toast.dismiss()
      toast.error(error.response?.data.error.message || 'An unexpected error occurred')
    },
  })

  const adminForceTriggerPayoutMutation = useMutation({
    mutationFn: async (params: { sessionId: string; forceProceed?: boolean }) => {
      toast.loading('Triggering payout...')
      const { data, success, message } =
        await transactionServiceApi.adminForceTriggerPayout(
          params.sessionId,
          params.forceProceed === true,
        )
      return { success, message, data }
    },
    onSuccess: async (
      res: {
        success: boolean
        message: string
        data: AdminForceTriggerPayoutResponse
      },
    ) => {
      toast.dismiss()
      if (res?.success) {
        if (res.data?.warning) {
          toast.warning(res.data.warning)
        } else {
          toast.success(res.message)
        }
        await queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.TRANSACTION.SEARCH_TRANSACTIONS] })
        await queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.TRANSACTION.GET_TRANSACTION_DETAILS] })
        await queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.TRANSACTION.GET_TRANSACTION_DETAILS_PAGE] })
      } else {
        toast.error(res?.message || 'Failed to trigger payout')
      }
    },
    onError: (error: AxiosServerError) => {
      toast.dismiss()
      toast.error(error.response?.data.error.message || 'An unexpected error occurred')
    },
  })

  return {
    // 🧩 Values
    transactionVolume,
    loadingTransactionVolume,
    transactionCount,
    loadingTransactionCount,
    transactionTypeByPercentage,
    loadingTransactionTypeByPercentage,
    transactionVolumeTrend,
    loadingTransactionVolumeTrend,
    usersWithTopTransactionVolume,
    loadingUsersWithTopTransactionVolume,
    searchTransactions,
    loadingSearchTransactions,
    fetchingSearchTransactions,
    refetchSearchTransactions,
    transactionDetail,
    loadingTransactionDetails,
    refetchTransactionDetail,
    transactionInfo,
    loadingTransactionInfo,
    refetchTransactionInfo,
    adminTransactionStats,
    loadingAdminTransactionStats,
    
    // Mutation
    adminUpdateTransactionMutation,
    adminUploadTransactionReceiptMutation,
    adminLockTransactionMutation,
    adminRetryPendingPayoutsMutation,
    adminRetryDepositConfirmationMutation,
    adminForceTriggerPayoutMutation,
  }
}
