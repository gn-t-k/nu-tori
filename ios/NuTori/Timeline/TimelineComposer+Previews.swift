#if DEBUG
    import NuToriCore
    import SwiftUI
    import UIKit

    #Preview("状態ごと", arguments: TimelineComposer.Sample.allCases) { sample in
        VStack {
            Spacer()
            TimelineComposer(
                draft: sample.draft,
                isSending: false,
                requiresSubscription: sample.requiresSubscription,
                preparingWeightEntry: sample.preparingWeightEntry,
                showsCameraNotice: sample.showsCameraNotice,
                showsUsualDishes: true,
                focusRequests: 0,
                addMealMenuRequests: 0,
                row: { draft, _ in sample.row(for: draft) },
                loadPhoto: { photoId in UIImage.sampleMealPhoto(for: photoId) },
                onEdit: { _ in },
                onAttachUsualDish: { _ in },
                onRemoveUsualDish: { _ in },
                onRemovePhoto: { _ in },
                onCapture: {},
                onPickPhotos: {},
                onWeight: {},
                onUsualDishes: {},
                onPresetTapped: { _ in },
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
            case presetInserted
            case onlyWhitespace
            case nearLimit
            case overLimit
            case photo
            case captioned
            case fullOfPhotos
            case suggestingUsualDishes
            case filteringUsualDishes
            case usualDishesAttached
            case usualDishesAndPhoto
            case subscriptionExpired
            case subscriptionExpiredWhileWriting

            var requiresSubscription: Bool {
                switch self {
                case .subscriptionExpired, .subscriptionExpiredWhileWriting: true
                case .idle, .preparingWeightEntry, .cameraNotPermitted, .writing, .presetInserted,
                    .onlyWhitespace, .nearLimit, .overLimit, .photo, .captioned, .fullOfPhotos,
                    .suggestingUsualDishes, .filteringUsualDishes, .usualDishesAttached,
                    .usualDishesAndPhoto:
                    false
                }
            }

            var preparingWeightEntry: Bool {
                switch self {
                case .preparingWeightEntry: true
                case .idle, .cameraNotPermitted, .writing, .presetInserted, .onlyWhitespace,
                    .nearLimit, .overLimit, .photo, .captioned, .fullOfPhotos,
                    .suggestingUsualDishes, .filteringUsualDishes, .usualDishesAttached,
                    .usualDishesAndPhoto,
                    .subscriptionExpired, .subscriptionExpiredWhileWriting:
                    false
                }
            }

            var showsCameraNotice: Bool {
                switch self {
                case .cameraNotPermitted: true
                case .idle, .preparingWeightEntry, .writing, .presetInserted, .onlyWhitespace,
                    .nearLimit, .overLimit, .photo, .captioned, .fullOfPhotos,
                    .suggestingUsualDishes, .filteringUsualDishes, .usualDishesAttached,
                    .usualDishesAndPhoto,
                    .subscriptionExpired, .subscriptionExpiredWhileWriting:
                    false
                }
            }

            func row(for draft: ComposerDraft) -> ComposerRow {
                ComposerRow(
                    for: draft, fieldFocused: fieldFocused, capture: .live,
                    usualDishes: UsualDishCandidate.samples,
                    filter: UsualDishFilter(reading: DishNameReading.hiragana(of:)),
                    requiresSubscription: requiresSubscription)
            }

            var draft: ComposerDraft {
                var draft = ComposerDraft(
                    mealId: UUID(), text: .empty,
                    photos: (0..<photoCount).map { _ in
                        ComposerDraft.Photo(id: UUID(), exif: .none)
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
                case .idle, .preparingWeightEntry, .cameraNotPermitted, .writing, .presetInserted,
                    .onlyWhitespace, .nearLimit, .overLimit, .photo, .captioned, .fullOfPhotos,
                    .subscriptionExpired, .subscriptionExpiredWhileWriting:
                    false
                }
            }

            private var usualDishCount: Int {
                switch self {
                case .usualDishesAttached, .usualDishesAndPhoto: 2
                case .idle, .preparingWeightEntry, .cameraNotPermitted, .writing, .presetInserted,
                    .onlyWhitespace, .nearLimit, .overLimit, .photo, .captioned, .fullOfPhotos,
                    .suggestingUsualDishes, .filteringUsualDishes, .subscriptionExpired,
                    .subscriptionExpiredWhileWriting:
                    0
                }
            }

            private var photoCount: Int {
                switch self {
                case .photo, .captioned, .usualDishesAndPhoto: 1
                case .fullOfPhotos: MealDraft.maxPhotosPerMeal
                case .idle, .preparingWeightEntry, .cameraNotPermitted, .writing, .presetInserted,
                    .onlyWhitespace, .nearLimit, .overLimit, .suggestingUsualDishes,
                    .filteringUsualDishes, .usualDishesAttached, .subscriptionExpired,
                    .subscriptionExpiredWhileWriting:
                    0
                }
            }

            private var text: TextDraft {
                switch self {
                case .idle, .preparingWeightEntry, .cameraNotPermitted, .photo, .fullOfPhotos,
                    .suggestingUsualDishes, .usualDishesAttached, .subscriptionExpired:
                    TextDraft.empty
                case .filteringUsualDishes:
                    TextDraft(text: "よーぐると")
                case .writing, .subscriptionExpiredWhileWriting:
                    TextDraft(text: "夜は定食屋で生姜焼き定食。ご飯は半分残して、味噌汁は全部飲んだ")
                case .captioned, .usualDishesAndPhoto:
                    TextDraft(text: "ご飯は大盛り。味噌汁は半分残した")
                case .presetInserted:
                    TextDraft(text: TextPreset.mealFeedbackSoFar.text)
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
