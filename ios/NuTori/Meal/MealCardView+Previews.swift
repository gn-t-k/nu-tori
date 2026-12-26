#if DEBUG
    import NuToriCore
    import SwiftUI
    import UIKit

    #Preview("状態ごと", arguments: MealCardView.Sample.allCases) { sample in
        MealCardView(card: sample.card) { photoId in
            sample.holdsPhotos ? UIImage.sampleMealPhoto(for: photoId) : nil
        }
        .modifier(OwnRecordCard())
        .ownRecordTime(sample.card.sentTimeText)
        .padding()
        .background(Color(.systemGroupedBackground))
    }

    extension MealCardView {
        fileprivate enum Sample: CaseIterable {
            case notSent
            case captioned
            case longCaption
            case awaitingPhotosOnAnotherDevice
            case estimating
            case estimated
            case estimatedBeforeDishesArrive
            case noDishes
            case deferredToNextDay
            case failed
            case pickedFromEarlierDay
            case fetchingOnAnotherDevice

            var card: MealCard {
                switch self {
                case .notSent:
                    MealCard(meal: lunch(photoCount: 1), status: nil, recordedOnThisDevice: true)
                case .captioned:
                    .sampleEstimated(lunch(photoCount: 1).captioned("ご飯は大盛り。味噌汁は半分残した"))
                case .longCaption:
                    .sampleEstimated(
                        lunch(photoCount: 1).captioned(
                            String(repeating: "定食屋の親子丼。鶏は皮なしで、卵は2個。", count: 6)))
                case .awaitingPhotosOnAnotherDevice:
                    MealCard(
                        meal: lunch(photoCount: 1), status: .awaitingPhotos,
                        recordedOnThisDevice: false)
                case .estimating:
                    MealCard(
                        meal: lunch(photoCount: 2), status: .estimating,
                        recordedOnThisDevice: true)
                case .estimated:
                    .sampleEstimated(lunch(photoCount: 1))
                case .estimatedBeforeDishesArrive:
                    MealCard(
                        meal: lunch(photoCount: 1), status: .estimated,
                        recordedOnThisDevice: true)
                case .noDishes:
                    MealCard(
                        meal: lunch(photoCount: 3), status: .noDishes, recordedOnThisDevice: true)
                case .deferredToNextDay:
                    MealCard(
                        meal: lunch(photoCount: 4), status: .deferredToNextDay,
                        recordedOnThisDevice: true)
                case .failed:
                    MealCard(
                        meal: lunch(photoCount: 1), status: .failed, recordedOnThisDevice: true)
                case .pickedFromEarlierDay:
                    MealCard(
                        meal: .samplePicked(
                            eatenOn: CalendarDay.sampleToday.advanced(by: -1), at: 19, 40,
                            sentOn: .sampleToday, photoCount: 2),
                        status: .estimating,
                        recordedOnThisDevice: true)
                case .fetchingOnAnotherDevice:
                    MealCard(
                        meal: lunch(photoCount: 2), status: .estimating,
                        recordedOnThisDevice: false)
                }
            }

            var holdsPhotos: Bool {
                switch self {
                case .awaitingPhotosOnAnotherDevice, .fetchingOnAnotherDevice: false
                case .notSent, .captioned, .longCaption, .estimating, .estimated,
                    .estimatedBeforeDishesArrive, .noDishes,
                    .deferredToNextDay, .failed, .pickedFromEarlierDay:
                    true
                }
            }

            private func lunch(photoCount: Int) -> Meal {
                .sample(on: .sampleToday, at: 12, 10, photoCount: photoCount)
            }
        }
    }
#endif
