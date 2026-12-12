#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: TimelineComposer.Sample.allCases) { sample in
        VStack {
            Spacer()
            TimelineComposer(
                requiresSubscription: sample.requiresSubscription,
                preparingWeightEntry: sample.preparingWeightEntry,
                showsCameraNotice: sample.showsCameraNotice,
                offersUsualDishes: !sample.requiresSubscription,
                initialDraft: sample.draft,
                onCapture: {},
                onPickPhotos: {},
                onWeight: {},
                onUsualDishes: {},
                onPresetTapped: { _ in },
                onSendText: { _ in },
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
            case subscriptionExpired
            case subscriptionExpiredWhileWriting

            var requiresSubscription: Bool {
                switch self {
                case .subscriptionExpired, .subscriptionExpiredWhileWriting: true
                case .idle, .preparingWeightEntry, .cameraNotPermitted, .writing, .presetInserted,
                    .onlyWhitespace, .nearLimit, .overLimit:
                    false
                }
            }

            var preparingWeightEntry: Bool {
                switch self {
                case .preparingWeightEntry: true
                case .idle, .cameraNotPermitted, .writing, .presetInserted, .onlyWhitespace,
                    .nearLimit, .overLimit, .subscriptionExpired, .subscriptionExpiredWhileWriting:
                    false
                }
            }

            var showsCameraNotice: Bool {
                switch self {
                case .cameraNotPermitted: true
                case .idle, .preparingWeightEntry, .writing, .presetInserted, .onlyWhitespace,
                    .nearLimit, .overLimit, .subscriptionExpired, .subscriptionExpiredWhileWriting:
                    false
                }
            }

            var draft: TextDraft {
                switch self {
                case .idle, .preparingWeightEntry, .cameraNotPermitted, .subscriptionExpired:
                    TextDraft.empty
                case .writing, .subscriptionExpiredWhileWriting:
                    TextDraft(text: "夜は定食屋で生姜焼き定食。ご飯は半分残して、味噌汁は全部飲んだ")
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
