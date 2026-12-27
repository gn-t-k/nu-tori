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
                loadPhoto: { photoId in UIImage.sampleMealPhoto(for: photoId) },
                onEdit: { _ in },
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
            case subscriptionExpired
            case subscriptionExpiredWhileWriting

            var requiresSubscription: Bool {
                switch self {
                case .subscriptionExpired, .subscriptionExpiredWhileWriting: true
                case .idle, .preparingWeightEntry, .cameraNotPermitted, .writing, .presetInserted,
                    .onlyWhitespace, .nearLimit, .overLimit, .photo, .captioned, .fullOfPhotos:
                    false
                }
            }

            var preparingWeightEntry: Bool {
                switch self {
                case .preparingWeightEntry: true
                case .idle, .cameraNotPermitted, .writing, .presetInserted, .onlyWhitespace,
                    .nearLimit, .overLimit, .photo, .captioned, .fullOfPhotos,
                    .subscriptionExpired, .subscriptionExpiredWhileWriting:
                    false
                }
            }

            var showsCameraNotice: Bool {
                switch self {
                case .cameraNotPermitted: true
                case .idle, .preparingWeightEntry, .writing, .presetInserted, .onlyWhitespace,
                    .nearLimit, .overLimit, .photo, .captioned, .fullOfPhotos,
                    .subscriptionExpired, .subscriptionExpiredWhileWriting:
                    false
                }
            }

            var draft: ComposerDraft {
                ComposerDraft(
                    mealId: UUID(), text: text,
                    photos: (0..<photoCount).map { _ in
                        ComposerDraft.Photo(id: UUID(), exif: .none)
                    })
            }

            private var photoCount: Int {
                switch self {
                case .photo, .captioned: 1
                case .fullOfPhotos: MealDraft.maxPhotosPerMeal
                case .idle, .preparingWeightEntry, .cameraNotPermitted, .writing, .presetInserted,
                    .onlyWhitespace, .nearLimit, .overLimit, .subscriptionExpired,
                    .subscriptionExpiredWhileWriting:
                    0
                }
            }

            private var text: TextDraft {
                switch self {
                case .idle, .preparingWeightEntry, .cameraNotPermitted, .photo, .fullOfPhotos,
                    .subscriptionExpired:
                    TextDraft.empty
                case .writing, .subscriptionExpiredWhileWriting:
                    TextDraft(text: "夜は定食屋で生姜焼き定食。ご飯は半分残して、味噌汁は全部飲んだ")
                case .captioned:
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
