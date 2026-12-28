public import Foundation

public struct MealCard: Hashable, Sendable {
    public let meal: Meal
    public let status: MealEstimationStatus?
    public let recordedOnThisDevice: Bool
    public let contents: MealContents

    public init(
        meal: Meal,
        status: MealEstimationStatus?,
        recordedOnThisDevice: Bool,
        dishes: [Dish],
        ingredients: [Ingredient],
        dishEstimationStatuses: [UUID: DishEstimationStatus],
        unsentDishWrites: [UUID: UnsentDishWrite]
    ) {
        let status = status ?? meal.estimationStatusBeforeArrival
        self.meal = meal
        self.status = status
        self.recordedOnThisDevice = recordedOnThisDevice
        contents = MealContents(
            mealId: meal.id, dishes: dishes, ingredients: ingredients,
            dishEstimationStatuses: dishEstimationStatuses, unsentDishWrites: unsentDishWrites,
            mealState: MealCardState(status: status, recordedOnThisDevice: recordedOnThisDevice))
    }

    public init(meal: Meal, status: MealEstimationStatus?, recordedOnThisDevice: Bool) {
        self.init(
            meal: meal, status: status, recordedOnThisDevice: recordedOnThisDevice, dishes: [],
            ingredients: [], dishEstimationStatuses: [:], unsentDishWrites: [:])
    }

    public var state: MealCardState {
        MealCardState(status: status, recordedOnThisDevice: recordedOnThisDevice)
    }

    public var nutrition: MealNutrition {
        MealNutrition(state: state, contents: contents)
    }

    public var namePlace: NamePlace {
        switch state {
        case .notSent, .awaitingPhotos, .estimating, .retrying, .deferredToNextDay,
            .awaitingSubscription:
            return NamePlace(dishNames: nil, statusLine: state.statusLine)
        case .estimated, .noDishes, .failed, .failedRetryable:
            guard let names = contents.name else {
                return NamePlace(dishNames: nil, statusLine: state.statusLine)
            }
            return NamePlace(dishNames: names, statusLine: nil)
        }
    }

    public var dishListNote: DishListNote? {
        switch state {
        case .notSent, .awaitingPhotos, .estimated: nil
        case .estimating: .estimating
        case .retrying: .retrying
        case .deferredToNextDay: .deferredToNextDay
        case .awaitingSubscription: .awaitingSubscription
        case .noDishes: contents.dishes.isEmpty ? .noDishes : nil
        case .failed: contents.dishes.isEmpty ? .failed : nil
        case .failedRetryable(let notBefore):
            contents.dishes.isEmpty ? .failedRetryable(notBefore: notBefore) : nil
        }
    }

    public struct NamePlace: Hashable, Sendable {
        public let dishNames: String?
        public let statusLine: String?
    }

    public enum DishListNote: Hashable, Sendable {
        case estimating
        case retrying
        case deferredToNextDay
        case awaitingSubscription
        case noDishes
        case failed
        case failedRetryable(notBefore: Date?)

        public var title: String {
            switch self {
            case .estimating: "推定しています…"
            case .retrying: "推定し直しています…"
            case .deferredToNextDay: "今日はもう推定できません"
            case .awaitingSubscription: "サブスクリプションを待っている"
            case .noDishes: "写真に料理が見つかりませんでした"
            case .failed, .failedRetryable: "料理を推定できませんでした"
            }
        }

        public var detail: String? {
            switch self {
            case .estimating, .retrying, .failed, .failedRetryable: nil
            case .deferredToNextDay: "明日、この写真を推定します。"
            case .awaitingSubscription:
                "サブスクリプション切れのあいだに届いたので、まだ推定していません。サブスクリプションを始めると、その日の回数の範囲で推定します。"
            case .noDishes: "写っていないか、見分けられませんでした。"
            }
        }

        public var addDishHint: String? {
            switch self {
            case .estimating, .retrying, .deferredToNextDay, .awaitingSubscription: nil
            case .noDishes, .failed, .failedRetryable: "料理の名前を入れると、量と材料を推定します。"
            }
        }
    }

    public var eatenTime: EatenTime {
        let clock = meal.eatenClockTime
        return meal.day == meal.cardDay ? .clock(clock) : .dayAndClock(meal.day, clock)
    }

    public var sentTime: ClockTime {
        ClockTime(containing: meal.sentAt, in: meal.sentTimeZone)
    }

    public var photos: Photos {
        Photos(photoIds: meal.photoIds)
    }

    public enum EatenTime: Hashable, Sendable {
        case clock(ClockTime)
        case dayAndClock(CalendarDay, ClockTime)
    }

    public enum Photos: Hashable, Sendable {
        case none
        case single(UUID)
        case pair(UUID, UUID, remaining: Int)

        public init(photoIds: [UUID]) {
            switch photoIds.count {
            case 0: self = .none
            case 1: self = .single(photoIds[0])
            // swiftlint:disable:next no_default_in_switch - 写真の数は数で、2枚より多い数をまとめる
            default: self = .pair(photoIds[0], photoIds[1], remaining: photoIds.count - 2)
            }
        }
    }
}

extension MealNutrition {
    fileprivate init(state: MealCardState, contents: MealContents) {
        switch state {
        case .notSent, .awaitingPhotos, .estimating, .retrying, .deferredToNextDay,
            .awaitingSubscription:
            self = .pending
        case .estimated:
            self = contents.dishes.isEmpty ? .pending : .estimated(contents.totals)
        case .noDishes, .failed, .failedRetryable:
            self = contents.dishes.isEmpty ? .noFood : .estimated(contents.totals)
        }
    }
}
