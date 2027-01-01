import { advanceEstimations } from "../estimation/domain/advance-estimations";
import { computeNextEstimationJobAt } from "../estimation/domain/begin-estimation-attempts";
import type { EstimationProvider } from "../estimation/domain/estimation-provider";
import type { SearchShopItem } from "../estimation/domain/search-shop-item";
import { computeMealPhotoWaitExpiryAt } from "../meal/domain/compute-meal-photo-wait-expiry-at";
import { deleteExpiredUndeclaredMealPhotos } from "../meal/domain/delete-expired-undeclared-meal-photos";
import { deleteLeftoverMealPhotoFiles } from "../meal/domain/delete-leftover-meal-photo-files";
import { expireMealPhotoWaits } from "../meal/domain/expire-meal-photo-waits";
import type { MealPhotoArchive } from "../meal/domain/meal-photo-archive";
import { advanceMealFeedbacks } from "../meal-feedback/domain/advance-meal-feedbacks";
import { findMealsAwaitingFeedback } from "../meal-feedback/domain/find-meals-awaiting-feedback";
import type { MealFeedbackProvider } from "../meal-feedback/domain/meal-feedback-provider";
import { readPersonalNotes } from "../personal-note-reading/domain/read-personal-notes";
import type { ListShopMenu } from "../reply/domain/list-shop-menu";
import { advanceReplies } from "../reply/domain/advance-replies";
import type { ConversationProvider } from "../reply/domain/conversation-provider";
import { computeNextReplyJobAt } from "../reply/domain/begin-reply-attempts";
import type { ReplyWatchers } from "../reply/domain/create-reply-watchers";
import { classifySentTexts } from "../sent-text/domain/classify-sent-texts";
import {
  classifyPhotoMeals,
  findClassifiableGroups,
} from "../photo-conversation/domain/classify-photo-meals";
import { advanceSubscriptionCheck } from "../subscription-status/domain/advance-subscription-check";
import { readSubscriptionCheck } from "../subscription-status/domain/read-subscription-check";
import type { AlarmJob } from "./alarm-job";
import { findEarliest } from "./find-earliest";
import type { RecordChangeWriter } from "./record-change-writer";
import type { RecordKindStores } from "./record-kind-stores";
import type { UsageEvent } from "./usage-event";

export const accountAlarmJobs: readonly AlarmJob<
  RecordKindStores,
  AccountAlarmDeps,
  AccountAlarmReport
>[] = [
  {
    advance: async (stores, deps) => ({
      result: "advanced",
      report: {
        ...emptyReport,
        usageEvents: advanceSubscriptionCheck(deps.writeRecordChanges, stores, new Date()),
      },
    }),
    computeNextAt: (stores, now) => readSubscriptionCheck(stores, now)?.nextAt,
  },
  {
    advance: async (stores, deps) => {
      const classified = await classifySentTexts(deps.writeRecordChanges, stores, {
        provider: deps.conversationProvider,
      });
      deps.replyWatchers.refresh(stores);
      return { result: "advanced", report: { ...emptyReport, ...classified } };
    },
    computeNextAt: (stores) =>
      findEarliest(stores.sentText.findUnclassified().map(({ receivedAt }) => receivedAt)),
  },
  {
    advance: async (stores, deps) => {
      const classified = await classifyPhotoMeals(deps.writeRecordChanges, stores, {
        provider: deps.conversationProvider,
        archive: deps.mealPhotoArchive,
      });
      deps.replyWatchers.refresh(stores);
      return { result: "advanced", report: { ...emptyReport, ...classified } };
    },
    computeNextAt: (stores, now) => (findClassifiableGroups(stores).length > 0 ? now : undefined),
  },
  {
    advance: async (stores, deps) => {
      const { stoppedError, ...advanced } = await advanceEstimations(
        deps.writeRecordChanges,
        stores,
        {
          archive: deps.mealPhotoArchive,
          provider: deps.estimationProvider,
          searchShopItem: deps.searchShopItem,
          armAlarm: deps.armAlarm,
        },
        new Date(),
      );
      return { ...toStoppable(stoppedError), report: { ...emptyReport, ...advanced } };
    },
    computeNextAt: computeNextEstimationJobAt,
  },
  {
    advance: async (stores, deps) => {
      const { stoppedError, attempts, ...replied } = await advanceReplies(
        deps.writeRecordChanges,
        stores,
        {
          provider: deps.conversationProvider,
          listShopMenu: deps.listShopMenu,
          archive: deps.mealPhotoArchive,
          armAlarm: deps.armAlarm,
          watchers: deps.replyWatchers,
        },
        new Date(),
      );
      return {
        ...toStoppable(stoppedError),
        report: { ...emptyReport, ...replied, replyAttempts: attempts },
      };
    },
    computeNextAt: computeNextReplyJobAt,
  },
  {
    advance: async (stores, deps) => ({
      result: "advanced",
      report: {
        ...emptyReport,
        ...(await advanceMealFeedbacks(
          deps.writeRecordChanges,
          stores,
          deps.mealFeedbackProvider,
          new Date(),
        )),
      },
    }),
    computeNextAt: (stores, now) =>
      findMealsAwaitingFeedback(stores, now).length > 0 ? now : undefined,
  },
  {
    advance: async (stores, deps) => ({
      result: "advanced",
      report: {
        ...emptyReport,
        ...(await readPersonalNotes(deps.writeRecordChanges, stores, {
          provider: deps.conversationProvider,
        })),
      },
    }),
    computeNextAt: (stores, now) =>
      stores.personalNoteReading.findRepliedUnread().length > 0 ? now : undefined,
  },
  {
    advance: (stores, deps) =>
      deleteLeftoverMealPhotoFiles(stores.mealPhoto, deps.mealPhotoArchive, new Date()).then(
        () => ({ result: "advanced", report: emptyReport }),
        // 今に張り直さず Cloudflare のアラームのやり直しに任せる。使い切ったら、次の要求のあとに消し直す
        (error: unknown) => ({ result: "left_to_alarm_retry", error, report: emptyReport }),
      ),
    computeNextAt: (stores, now) =>
      stores.mealPhoto.findLeftoverPhotoIds().length > 0 ? now : undefined,
  },
  {
    advance: (stores, deps) =>
      deleteExpiredUndeclaredMealPhotos(stores.mealPhoto, deps.mealPhotoArchive, new Date()).then(
        () => ({ result: "advanced", report: emptyReport }),
        // 消し残しの消し直しと同じく、Cloudflare のアラームのやり直しに任せる
        (error: unknown) => ({ result: "left_to_alarm_retry", error, report: emptyReport }),
      ),
    computeNextAt: (stores) =>
      findEarliest(
        stores.mealPhoto
          .findUndeclaredReceipts()
          .map(({ receivedAt }) => computeMealPhotoWaitExpiryAt(receivedAt)),
      ),
  },
  {
    advance: async (stores, deps) => {
      expireMealPhotoWaits(deps.writeRecordChanges, stores.mealPhoto, new Date());
      return { result: "advanced", report: emptyReport };
    },
    computeNextAt: (stores) =>
      findEarliest(
        stores.mealPhoto
          .findMealsAwaitingPhotos()
          .map(({ receivedAt }) => computeMealPhotoWaitExpiryAt(receivedAt)),
      ),
  },
];

type AccountAlarmDeps = {
  writeRecordChanges: RecordChangeWriter;
  mealPhotoArchive: MealPhotoArchive;
  estimationProvider: EstimationProvider;
  searchShopItem: SearchShopItem;
  conversationProvider: ConversationProvider;
  listShopMenu: ListShopMenu | undefined;
  mealFeedbackProvider: MealFeedbackProvider;
  armAlarm: () => Promise<void>;
  replyWatchers: ReplyWatchers;
};

type AccountAlarmReport = {
  providerErrors: unknown[];
  usageEvents: UsageEvent[];
  classifications: Awaited<ReturnType<typeof classifySentTexts>>["classifications"];
  attempts: Awaited<ReturnType<typeof advanceEstimations>>["attempts"];
  replyAttempts: Awaited<ReturnType<typeof advanceReplies>>["attempts"];
  mealFeedbacks: Awaited<ReturnType<typeof advanceMealFeedbacks>>["mealFeedbacks"];
};

const emptyReport: AccountAlarmReport = {
  providerErrors: [],
  usageEvents: [],
  classifications: [],
  attempts: [],
  replyAttempts: [],
  mealFeedbacks: [],
};

const toStoppable = (stoppedError: unknown) =>
  stoppedError === undefined
    ? ({ result: "advanced" } as const)
    : ({ result: "stopped", error: stoppedError } as const);
