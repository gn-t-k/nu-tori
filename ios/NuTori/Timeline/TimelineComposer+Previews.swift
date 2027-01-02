#if DEBUG
    import NuToriCore
    import SwiftUI
    import UIKit

    #Preview("状態ごと", arguments: TimelineComposer.Sample.allCases) { sample in
        VStack {
            Spacer()
            TimelineComposer(
                draft: sample.draft,
                loadingPhotoCount: sample.loadingPhotoCount,
                canAddPhoto: sample.canAddPhoto,
                canSend: sample.draft.canSend && sample.loadingPhotoCount == 0,
                isSending: false,
                requiresSubscription: sample.requiresSubscription,
                intake: DayIntake.sample(
                    of: .sample(mealCount: 1), againstGuide: true,
                    addingDishCount: sample.usualDishCount),
                intakeOpensDayList: true,
                intakeShowsToday: false,
                intakeShowsDetails: false,
                preparingWeightEntry: sample.preparingWeightEntry,
                isWeightEntryOnScreen: false,
                showsCameraNotice: sample.showsCameraNotice,
                showsUsualDishes: true,
                focusRequests: 0,
                addMealMenuRequests: 0,
                row: { draft, _ in sample.row(for: draft) },
                loadPhoto: { photoId in UIImage.sampleMealPhoto(for: photoId) },
                onIntake: {},
                onEdit: { _ in },
                onAttachUsualDish: { _ in },
                onRemoveDish: { _ in },
                onRemovePhoto: { _ in },
                onCapture: {},
                onPickPhotos: {},
                onWeight: {},
                onUsualDishes: {},
                onFocused: {},
                onSend: {},
                onOpenPaywall: {}
            )
        }
        .background(Color(.systemGroupedBackground))
    }

    extension TimelineComposer {
        fileprivate enum Sample: CaseIterable {
            case idle
            case preparingWeightEntry
            case cameraNotPermitted
            case writing
            case onlyWhitespace
            case nearLimit
            case overLimit
            case photo
            case captioned
            case fullOfPhotos
            case loadingPhotos
            case suggestingUsualDishes
            case filteringUsualDishes
            case usualDishesAttached
            case usualDishesAndPhoto
            case subscriptionExpired
            case subscriptionExpiredWhileWriting

            var requiresSubscription: Bool {
                switch self {
                case .subscriptionExpired, .subscriptionExpiredWhileWriting: true
                case .idle, .preparingWeightEntry, .cameraNotPermitted, .writing,
                    .onlyWhitespace, .nearLimit, .overLimit, .photo, .captioned, .fullOfPhotos,
                    .loadingPhotos,
                    .suggestingUsualDishes, .filteringUsualDishes, .usualDishesAttached,
                    .usualDishesAndPhoto:
                    false
                }
            }

            var preparingWeightEntry: Bool {
                switch self {
                case .preparingWeightEntry: true
                case .idle, .cameraNotPermitted, .writing, .onlyWhitespace,
                    .nearLimit, .overLimit, .photo, .captioned, .fullOfPhotos,
                    .loadingPhotos,
                    .suggestingUsualDishes, .filteringUsualDishes, .usualDishesAttached,
                    .usualDishesAndPhoto,
                    .subscriptionExpired, .subscriptionExpiredWhileWriting:
                    false
                }
            }

            var showsCameraNotice: Bool {
                switch self {
                case .cameraNotPermitted: true
                case .idle, .preparingWeightEntry, .writing, .onlyWhitespace,
                    .nearLimit, .overLimit, .photo, .captioned, .fullOfPhotos,
                    .loadingPhotos,
                    .suggestingUsualDishes, .filteringUsualDishes, .usualDishesAttached,
                    .usualDishesAndPhoto,
                    .subscriptionExpired, .subscriptionExpiredWhileWriting:
                    false
                }
            }

            var loadingPhotoCount: Int {
                switch self {
                case .loadingPhotos: 3
                case .idle, .preparingWeightEntry, .cameraNotPermitted, .writing,
                    .onlyWhitespace, .nearLimit, .overLimit, .photo, .captioned, .fullOfPhotos,
                    .suggestingUsualDishes, .filteringUsualDishes, .usualDishesAttached,
                    .usualDishesAndPhoto, .subscriptionExpired, .subscriptionExpiredWhileWriting:
                    0
                }
            }

            var canAddPhoto: Bool { photoCount + loadingPhotoCount < ComposerDraft.maxPhotos }

            func row(for draft: ComposerDraft) -> ComposerRow {
                ComposerRow(
                    for: draft, fieldFocused: fieldFocused, awaitsPhoto: loadingPhotoCount > 0,
                    usualDishes: UsualDishCandidate.samples,
                    filter: UsualDishFilter(reading: DishNameReading.hiragana(of:)),
                    requiresSubscription: requiresSubscription)
            }

            var draft: ComposerDraft {
                var draft = ComposerDraft(
                    mealId: UUID(), sentTextId: UUID(), text: .empty,
                    photos: (0..<photoCount).map { _ in
                        ComposerDraft.Photo(
                            id: UUID(), exif: .none, entry: .captured, addedAt: .now)
                    })
                for candidate in UsualDishCandidate.samples.prefix(usualDishCount) {
                    draft.attach(candidate)
                }
                draft.text = text
                return draft
            }

            private var fieldFocused: Bool {
                switch self {
                case .suggestingUsualDishes, .filteringUsualDishes, .usualDishesAttached,
                    .usualDishesAndPhoto:
                    true
                case .idle, .preparingWeightEntry, .cameraNotPermitted, .writing,
                    .onlyWhitespace, .nearLimit, .overLimit, .photo, .captioned, .fullOfPhotos,
                    .loadingPhotos,
                    .subscriptionExpired, .subscriptionExpiredWhileWriting:
                    false
                }
            }

            var usualDishCount: Int {
                switch self {
                case .usualDishesAttached, .usualDishesAndPhoto: 2
                case .idle, .preparingWeightEntry, .cameraNotPermitted, .writing,
                    .onlyWhitespace, .nearLimit, .overLimit, .photo, .captioned, .fullOfPhotos,
                    .loadingPhotos,
                    .suggestingUsualDishes, .filteringUsualDishes, .subscriptionExpired,
                    .subscriptionExpiredWhileWriting:
                    0
                }
            }

            private var photoCount: Int {
                switch self {
                case .photo, .captioned, .loadingPhotos, .usualDishesAndPhoto: 1
                case .fullOfPhotos: ComposerDraft.maxPhotos
                case .idle, .preparingWeightEntry, .cameraNotPermitted, .writing,
                    .onlyWhitespace, .nearLimit, .overLimit, .suggestingUsualDishes,
                    .filteringUsualDishes, .usualDishesAttached, .subscriptionExpired,
                    .subscriptionExpiredWhileWriting:
                    0
                }
            }

            private var text: TextDraft {
                switch self {
                case .idle, .preparingWeightEntry, .cameraNotPermitted, .photo, .fullOfPhotos,
                    .loadingPhotos, .suggestingUsualDishes, .usualDishesAttached,
                    .subscriptionExpired:
                    TextDraft.empty
                case .filteringUsualDishes:
                    TextDraft(text: "よーぐると")
                case .writing, .subscriptionExpiredWhileWriting:
                    TextDraft(text: "夜は定食屋で生姜焼き定食。ご飯は半分残して、味噌汁は全部飲んだ")
                case .captioned, .usualDishesAndPhoto:
                    TextDraft(text: "ご飯は大盛り。味噌汁は半分残した")
                case .onlyWhitespace:
                    TextDraft(text: "  ")
                case .nearLimit:
                    TextDraft(text: String(repeating: "昼はサラダチキンとおにぎり2個。", count: 30))
                case .overLimit:
                    TextDraft(text: String(repeating: "昼はサラダチキンとおにぎり2個。", count: 34))
                }
            }
        }
    }
#endif
