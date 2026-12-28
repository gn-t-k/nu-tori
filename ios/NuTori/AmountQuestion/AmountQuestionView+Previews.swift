#if DEBUG
    import Foundation
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: AmountQuestionView.Sample.allCases) { sample in
        AmountQuestionView(item: sample.item, answer: { _ in }, forget: { _ in })
            .modifier(OwnRecordCard())
            .padding()
            .background(Color(.systemGroupedBackground))
    }

    extension AmountQuestionView {
        fileprivate enum Sample: CaseIterable {
            case asked
            case answered
            case answeredWithEstimate
            case answeredWhileEstimating
            case remembered

            var item: AmountQuestionItem {
                switch self {
                case .asked:
                    AmountQuestionItem(
                        question: Self.question(answer: nil), amount: .asked(Self.rice(200)),
                        rememberedNote: nil)
                case .answered:
                    AmountQuestionItem(
                        question: Self.question(answer: 300),
                        amount: .answered(Self.rice(300), offersChange: true), rememberedNote: nil)
                case .answeredWithEstimate:
                    AmountQuestionItem(
                        question: Self.question(answer: 200),
                        amount: .answered(Self.rice(200), offersChange: true), rememberedNote: nil)
                case .answeredWhileEstimating:
                    AmountQuestionItem(
                        question: Self.question(answer: 300),
                        amount: .answered(Self.rice(300), offersChange: false),
                        rememberedNote: nil)
                case .remembered:
                    AmountQuestionItem(
                        question: Self.question(answer: 300),
                        amount: .answered(Self.rice(300), offersChange: true),
                        rememberedNote: PersonalNote(
                            id: UUID(), body: "ご飯は 300 g", addedAt: .distantPast))
                }
            }

            private static func question(answer grams: Double?) -> AmountQuestion {
                AmountQuestion(
                    mealId: UUID(), ingredientId: UUID(), subject: "ご飯", estimatedGrams: 200,
                    choices: [
                        .init(label: "軽め", grams: 150), .init(label: "ふつう", grams: 200),
                        .init(label: "大盛り", grams: 300),
                    ],
                    answer: grams.map { .init(grams: $0, rememberedNoteId: nil) })
            }

            private static func rice(_ grams: Double) -> Ingredient {
                Ingredient(
                    id: UUID(), dishId: UUID(), name: "ご飯", quantity: grams,
                    quantitySource: grams == 200 ? .estimated : .corrected, unit: "g",
                    edibleGramsPerUnit: 1, positionInDish: 0,
                    nutrientSource: .foodComposition(foodNumber: "01088"),
                    nutrients: [.energyKcal: 156], addedByUser: false)
            }
        }
    }
#endif
