#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview {
        if case .average(let average) = EatenSheet.Sample.twoWeeks.snapshot.twoWeekSummary {
            NavigationStack {
                TwoWeekNutrientsScreen(nutrients: average.micronutrients)
            }
        }
    }
#endif
