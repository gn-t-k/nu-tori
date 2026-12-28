#if DEBUG
    import Foundation
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: MealScreen.Sample.allCases) { sample in
        let card = sample.card
        NavigationStack {
            MealScreen(
                card: card,
                now: DeviceClock.live.now,
                capture: { _ in },
                actions: sample.holdsPhotos ? .noop : .noopWithoutPhotos,
                performEdit: { _ in },
                returnToTimeline: {},
                openPaywall: {},
                rejectedLines: sample.rejectedLines(in: card),
                confirmsDeletion: sample.confirmsDeletion,
                confirmsLastDishDeletion: sample.confirmsLastDishDeletion,
                addingDish: sample.addingDish,
                sentText: nil
            )
        }
    }

    extension MealScreen {
        fileprivate enum Sample: CaseIterable {
            case notSent
            case awaitingPhotosOnAnotherDevice
            case estimating
            case retrying
            case estimated
            case estimatedWithoutFoodComposition
            case estimatedBeforeDishesArrive
            case noDishes
            case deferredToNextDay
            case awaitingSubscription
            case failed
            case failedRetryable
            case retriedTooOften
            case failedWithAddedDish
            case confirmingDeletion
            case confirmingLastDishDeletion
            case addingDish
            case rejectedDishName

            var card: MealCard {
                switch self {
                case .notSent:
                    MealCard(meal: lunch(photoCount: 1), status: nil, recordedOnThisDevice: true)
                case .awaitingPhotosOnAnotherDevice:
                    MealCard(
                        meal: lunch(photoCount: 1), status: .awaitingPhotos,
                        recordedOnThisDevice: false)
                case .estimating:
                    MealCard(
                        meal: lunch(photoCount: 1), status: .estimating,
                        recordedOnThisDevice: true)
                case .retrying:
                    MealCard(
                        meal: lunch(photoCount: 1), status: .retrying, recordedOnThisDevice: true)
                case .estimated:
                    .sampleEstimated(lunch(photoCount: 2))
                case .estimatedWithoutFoodComposition:
                    .sampleBlackCoffee(lunch(photoCount: 1))
                case .estimatedBeforeDishesArrive:
                    MealCard(
                        meal: lunch(photoCount: 1), status: .estimated,
                        recordedOnThisDevice: true)
                case .noDishes:
                    MealCard(
                        meal: lunch(photoCount: 1), status: .noDishes, recordedOnThisDevice: true)
                case .deferredToNextDay:
                    MealCard(
                        meal: lunch(photoCount: 3), status: .deferredToNextDay,
                        recordedOnThisDevice: true)
                case .awaitingSubscription:
                    MealCard(
                        meal: lunch(photoCount: 1), status: .awaitingSubscription,
                        recordedOnThisDevice: true)
                case .failed:
                    MealCard(
                        meal: lunch(photoCount: 1), status: .failed, recordedOnThisDevice: true)
                case .failedRetryable, .retriedTooOften:
                    MealCard(
                        meal: lunch(photoCount: 1),
                        status: .failedRetryable(
                            notBefore: self == .retriedTooOften
                                ? Date(timeIntervalSinceNow: 600) : nil),
                        recordedOnThisDevice: true)
                case .failedWithAddedDish:
                    addedMisoSoup(to: lunch(photoCount: 1))
                case .confirmingDeletion, .addingDish, .rejectedDishName:
                    .sampleEstimated(lunch(photoCount: 1))
                case .confirmingLastDishDeletion:
                    .sampleBlackCoffee(lunch(photoCount: 1))
                }
            }

            var confirmsDeletion: Bool { self == .confirmingDeletion }

            var confirmsLastDishDeletion: Bool { self == .confirmingLastDishDeletion }

            var addingDish: Bool { self == .addingDish }

            func rejectedLines(in card: MealCard) -> [RejectedLine] {
                guard self == .rejectedDishName, let dish = card.contents.dishes.first?.dish else {
                    return []
                }
                return [
                    .meal(
                        RejectedMealLine(
                            meal: card.meal,
                            subject: .dishName(
                                RejectedMealLine.DishPlace(
                                    id: dish.id, name: dish.name,
                                    positionInMeal: dish.positionInMeal),
                                attempted: "カツ丼")))
                ]
            }

            var holdsPhotos: Bool {
                switch self {
                case .awaitingPhotosOnAnotherDevice: false
                case .notSent, .estimating, .retrying, .estimated,
                    .estimatedWithoutFoodComposition,
                    .estimatedBeforeDishesArrive, .noDishes, .deferredToNextDay,
                    .awaitingSubscription,
                    .failed, .failedRetryable, .retriedTooOften,
                    .failedWithAddedDish, .confirmingDeletion, .confirmingLastDishDeletion,
                    .addingDish, .rejectedDishName:
                    true
                }
            }

            private func addedMisoSoup(to meal: Meal) -> MealCard {
                let dish = Dish(
                    id: UUID(), mealId: meal.id, name: "味噌汁", quantity: nil, positionInMeal: 0,
                    version: 1)
                return MealCard(
                    meal: meal, status: .failed, recordedOnThisDevice: true, dishes: [dish],
                    ingredients: [], dishEstimationStatuses: [dish.id: .estimating],
                    unsentDishWrites: [:])
            }

            private func lunch(photoCount: Int) -> Meal {
                .sample(on: .sampleToday, at: 12, 10, photoCount: photoCount)
            }
        }
    }
#endif
