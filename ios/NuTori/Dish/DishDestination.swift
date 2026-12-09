import NuToriCore
import SwiftUI

struct DishDestination: View {
    let opened: (card: MealCard, offer: MealEditOffer.DishScreenOffer)?
    let screen: (MealCard, MealEditOffer.DishScreenOffer) -> DishScreen

    var body: some View {
        if let opened {
            screen(opened.card, opened.offer)
        } else {
            Color(.systemGroupedBackground)
                .onAppear {
                    dismiss()
                }
        }
    }

    @Environment(\.dismiss) private var dismiss
}
