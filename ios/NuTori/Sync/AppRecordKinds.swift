import NuToriCore
import SwiftData

nonisolated enum AppRecordKinds {
    static var registry: RecordKindRegistry<ModelContext> {
        RecordKindRegistry(ports: Ports())
    }

    nonisolated struct Ports: RecordCachePorts {
        func accountSettings(in context: ModelContext) -> AccountSettingsSyncKind.Cache {
            SwiftDataSingleRecordCache<CachedAccountSettings>(context: context)
        }

        func aiUtterance(in context: ModelContext) -> AiUtteranceSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedAiUtterance>(context: context)
        }

        func amountQuestion(in context: ModelContext) -> AmountQuestionSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedAmountQuestion>(context: context)
        }

        func dailyGuide(in context: ModelContext) -> DailyGuideSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedDailyGuide>(context: context)
        }

        func dish(in context: ModelContext) -> DishSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedDish>(context: context)
        }

        func dishEstimationStatus(in context: ModelContext) -> DishEstimationStatusSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedDishEstimationStatus>(context: context)
        }

        func expenditureEstimate(in context: ModelContext) -> ExpenditureEstimateSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedExpenditureEstimate>(context: context)
        }

        func goal(in context: ModelContext) -> GoalSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedGoal>(context: context)
        }

        func ingredient(in context: ModelContext) -> IngredientSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedIngredient>(context: context)
        }

        func meal(in context: ModelContext) -> MealSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedMeal>(context: context)
        }

        func mealEstimationStatus(in context: ModelContext) -> MealEstimationStatusSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedMealEstimationStatus>(context: context)
        }

        func mealFeedback(in context: ModelContext) -> MealFeedbackSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedMealFeedback>(context: context)
        }

        func missingMealQuestion(in context: ModelContext) -> MissingMealQuestionSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedMissingMealQuestion>(context: context)
        }

        func notice(in context: ModelContext) -> NoticeSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedNotice>(context: context)
        }

        func personalNote(in context: ModelContext) -> PersonalNoteSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedPersonalNote>(context: context)
        }

        func personalNoteReading(in context: ModelContext) -> PersonalNoteReadingSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedPersonalNoteReading>(context: context)
        }

        func sentText(in context: ModelContext) -> SentTextSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedSentText>(context: context)
        }

        func sentTextStatus(in context: ModelContext) -> SentTextStatusSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedSentTextStatus>(context: context)
        }

        func subscriptionStatus(in context: ModelContext) -> SubscriptionStatusSyncing.Cache {
            SwiftDataSingleRecordCache<CachedSubscriptionStatus>(context: context)
        }

        func usualDishes(in context: ModelContext) -> UsualDishesSyncing.Cache {
            SwiftDataSingleRecordCache<CachedUsualDishes>(context: context)
        }

        func usualMealTimes(in context: ModelContext) -> UsualMealTimesSyncing.Cache {
            SwiftDataSingleRecordCache<CachedUsualMealTimes>(context: context)
        }

        func usualWeighingTime(in context: ModelContext) -> UsualWeighingTimeSyncing.Cache {
            SwiftDataSingleRecordCache<CachedUsualWeighingTime>(context: context)
        }

        func weeklyReview(in context: ModelContext) -> WeeklyReviewSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedWeeklyReview>(context: context)
        }

        func weightRecord(in context: ModelContext) -> WeightRecordSyncing.Cache {
            SwiftDataKeyedRecordCache<CachedWeightRecord>(context: context)
        }

        func weightTrend(in context: ModelContext) -> WeightTrendSyncing.Cache {
            SwiftDataWeightTrendCache(context: context)
        }
    }
}
